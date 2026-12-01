import {
  collection,
  doc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db } from '../firebase/firebase';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import {
  AppUser,
  Booking,
  BookingStatus,
  ParkingLocation,
  ParkingSlot,
  PaymentRecord,
  PaymentStatus,
  SlotStatus,
  Vehicle,
} from '../types';
import {
  getLocationOperatingWindow,
  isLocationSupportingVehicle,
  isSlotCompatibleWithVehicle,
} from '../utils/availability';
import { computeExitTime, getTodayLocalDate } from '../utils/formatters';
import { getSlotTimeBucketIndices, isValidTimeString, timeToMinutes } from '../utils/validators';
import { logAdminAction } from './userService';

function randomAlphaNum(length: number): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function getBucketDocIdsForBooking(
  slotId: string,
  bookingDate: string,
  arrivalTime: string,
  durationHours: number
): string[] {
  const startMinutes = timeToMinutes(arrivalTime);
  const durationMinutes = Math.max(30, Math.round(Number(durationHours || 1) * 60));
  const endMinutes = Math.min(2880, startMinutes + durationMinutes);
  const indices = getSlotTimeBucketIndices(startMinutes, endMinutes);
  return indices.map((idx) => `${slotId}_${bookingDate}_${idx}`);
}

export async function createBookingAtomic(params: {
  user: AppUser;
  vehicle: Vehicle;
  location: ParkingLocation;
  slot: ParkingSlot;
  bookingDate: string;
  arrivalTime: string;
  durationHours: number;
  paymentMethod: string;
  payNow: boolean;
}): Promise<{
  bookingId: string;
  bookingCode: string;
  paymentReference: string;
  endTime: string;
  totalAmount: number;
  paymentStatus: PaymentStatus;
}> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.bookingDate)) {
    throw new Error('Please choose a valid booking date.');
  }
  const today = getTodayLocalDate();
  if (params.bookingDate < today) {
    throw new Error('Booking date cannot be in the past.');
  }
  if (!isValidTimeString(params.arrivalTime)) {
    throw new Error('Please enter a valid arrival time (HH:MM).');
  }

  const startMinutes = timeToMinutes(params.arrivalTime);
  if (params.bookingDate === today) {
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    if (startMinutes < nowMinutes) {
      throw new Error('Arrival time cannot be in the past for today.');
    }
  }

  if (
    !Number.isFinite(params.durationHours) ||
    params.durationHours < 0.5 ||
    params.durationHours > 24
  ) {
    throw new Error('Booking duration must be between 0.5 and 24 hours.');
  }

  const durationMinutes = Math.round(params.durationHours * 60);
  const endMinutes = startMinutes + durationMinutes;
  if (endMinutes > 1440) {
    throw new Error('Reservations must finish by 24:00 on the selected booking date.');
  }

  const bucketIndices = getSlotTimeBucketIndices(startMinutes, endMinutes);
  if (bucketIndices.length === 0) {
    throw new Error('Booking duration must cover a valid time interval.');
  }

  try {
    // Check existing active slotLocks (handles both legacy and current locks)
    const lockQuery = query(
      collection(db, 'slotLocks'),
      where('status', '==', 'Active'),
      where('slotId', '==', params.slot.id),
      where('bookingDate', '==', params.bookingDate)
    );
    const lockSnaps = await getDocs(lockQuery);
    for (const lockDoc of lockSnaps.docs) {
      const lockData = lockDoc.data() as { startMinutes: number; endMinutes: number };
      if (startMinutes < lockData.endMinutes && endMinutes > lockData.startMinutes) {
        throw new Error(
          `Double-booking prevented: Slot ${params.slot.slotNumber} already has an overlapping reservation on ${params.bookingDate}.`
        );
      }
    }

    const endTime = computeExitTime(params.arrivalTime, params.durationHours);
    const bookingCode = `SP-${randomAlphaNum(6)}`;
    const paymentReference = `SIMPAY-${randomAlphaNum(6)}`;
    const paymentStatus: PaymentStatus = params.payNow ? 'Paid' : 'Pending';

    const bookingRef = doc(collection(db, 'bookings'));
    const lockRef = doc(collection(db, 'slotLocks'));
    const paymentRef = doc(collection(db, 'payments'));
    const notifRef = doc(collection(db, 'notifications'));
    const paymentConfirmNotifRef = doc(collection(db, 'notifications'));
    const bookingAlertRef = doc(collection(db, 'alerts'));
    const paymentAlertRef = doc(collection(db, 'alerts'));

    const locationRef = doc(db, 'parkingLocations', params.location.id);
    const slotRef = doc(db, 'parkingSlots', params.slot.id);
    const vehicleRef = doc(db, 'vehicles', params.vehicle.id);
    const bucketRefs = bucketIndices.map((idx) =>
      doc(db, 'slotTimeBuckets', `${params.slot.id}_${params.bookingDate}_${idx}`)
    );

    let computedTotal = Number((params.durationHours * params.slot.pricePerHour).toFixed(2));

    await runTransaction(db, async (tx) => {
      // 1. Perform all transactional reads before any writes
      const [locationSnap, slotSnap, vehicleSnap, ...bucketSnaps] = await Promise.all([
        tx.get(locationRef),
        tx.get(slotRef),
        tx.get(vehicleRef),
        ...bucketRefs.map((bRef) => tx.get(bRef)),
      ]);

      if (!locationSnap.exists()) {
        throw new Error('Selected parking location no longer exists.');
      }
      const latestLocation = {
        id: locationSnap.id,
        ...(locationSnap.data() as Omit<ParkingLocation, 'id'>),
      };
      if (latestLocation.status !== 'open') {
        throw new Error(
          `${latestLocation.name} is currently ${latestLocation.status} and unavailable for booking.`
        );
      }

      const { openingTime, closingTime, openMinutes, closeMinutes, is24Hours } =
        getLocationOperatingWindow(latestLocation);
      if (!is24Hours && (startMinutes < openMinutes || endMinutes > closeMinutes)) {
        throw new Error(
          `Booking window must fit within ${latestLocation.name} operating hours (${openingTime} – ${closingTime}).`
        );
      }

      if (!slotSnap.exists()) {
        throw new Error('Selected parking slot no longer exists.');
      }
      const latestSlot = {
        id: slotSnap.id,
        ...(slotSnap.data() as Omit<ParkingSlot, 'id'>),
      };
      if (latestSlot.locationId !== latestLocation.id) {
        throw new Error('Selected slot does not belong to the chosen parking location.');
      }
      if (latestSlot.status === 'Maintenance') {
        throw new Error(`Slot ${latestSlot.slotNumber} is currently under Maintenance.`);
      }
      if (latestSlot.status === 'Occupied' && params.bookingDate === today) {
        const now = new Date();
        const nowMins = now.getHours() * 60 + now.getMinutes();
        if (startMinutes <= nowMins + 60 && endMinutes >= nowMins) {
          throw new Error(
            `Slot ${latestSlot.slotNumber} is currently Occupied. Choose a later time or another bay.`
          );
        }
      }

      if (!vehicleSnap.exists()) {
        throw new Error('Selected vehicle no longer exists. Please register your vehicle first.');
      }
      const latestVehicle = vehicleSnap.data() as Omit<Vehicle, 'id'>;
      if (latestVehicle.userId !== params.user.uid) {
        throw new Error('You can only create bookings for vehicles registered to your account.');
      }

      if (!isLocationSupportingVehicle(latestLocation, latestVehicle.vehicleType)) {
        throw new Error(
          `${latestLocation.name} does not accept ${latestVehicle.vehicleType} vehicles.`
        );
      }
      if (!isSlotCompatibleWithVehicle(latestSlot, latestVehicle.vehicleType)) {
        throw new Error(
          `Slot ${latestSlot.slotNumber} (${latestSlot.vehicleType}) is incompatible with your ${latestVehicle.vehicleType}.`
        );
      }

      // Concurrency-safe overlap check on deterministic 15-minute buckets
      for (const bSnap of bucketSnaps) {
        if (bSnap.exists()) {
          const bData = bSnap.data() as { status?: string };
          if (bData.status === 'Active') {
            throw new Error(
              `Double-booking prevented: Slot ${latestSlot.slotNumber} was just reserved for an overlapping window on ${params.bookingDate}.`
            );
          }
        }
      }

      computedTotal = Number((params.durationHours * latestSlot.pricePerHour).toFixed(2));

      // 2. Execute atomic writes
      bucketRefs.forEach((bRef, idx) => {
        tx.set(bRef, {
          slotId: latestSlot.id,
          bookingId: bookingRef.id,
          userId: params.user.uid,
          bookingDate: params.bookingDate,
          bucketIndex: bucketIndices[idx],
          status: 'Active',
          createdAt: serverTimestamp(),
        });
      });

      tx.set(bookingRef, {
        bookingCode,
        userId: params.user.uid,
        ownerName: params.user.fullName,
        vehicleId: vehicleSnap.id,
        vehiclePlate: latestVehicle.registrationNumber,
        vehicleType: latestVehicle.vehicleType,
        locationId: latestLocation.id,
        locationName: latestLocation.name,
        slotId: latestSlot.id,
        slotNumber: latestSlot.slotNumber,
        bookingDate: params.bookingDate,
        arrivalTime: params.arrivalTime,
        endTime,
        durationHours: Number(params.durationHours),
        hourlyRate: Number(latestSlot.pricePerHour),
        totalAmount: computedTotal,
        status: 'Confirmed' as BookingStatus,
        paymentStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(lockRef, {
        slotId: latestSlot.id,
        bookingId: bookingRef.id,
        userId: params.user.uid,
        bookingDate: params.bookingDate,
        startMinutes,
        endMinutes,
        status: 'Active',
        createdAt: serverTimestamp(),
      });

      tx.set(paymentRef, {
        paymentReference,
        bookingId: bookingRef.id,
        bookingCode,
        userId: params.user.uid,
        ownerName: params.user.fullName,
        amount: computedTotal,
        paymentMethod: `${params.paymentMethod} (Simulated)`.slice(0, 60),
        status: paymentStatus,
        isSimulated: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(notifRef, {
        userId: params.user.uid,
        title: `Booking Confirmed: ${bookingCode}`,
        message: `Slot ${latestSlot.slotNumber} at ${latestLocation.name} is reserved for ${latestVehicle.registrationNumber} on ${params.bookingDate} (${params.arrivalTime}–${endTime}).`,
        category: 'booking',
        isRead: false,
        createdAt: serverTimestamp(),
      });

      tx.set(bookingAlertRef, {
        alertId: bookingAlertRef.id,
        userId: params.user.uid,
        title: `Booking Confirmed: ${bookingCode}`,
        message: `Slot ${latestSlot.slotNumber} at ${latestLocation.name} is reserved for ${latestVehicle.registrationNumber} on ${params.bookingDate} (${params.arrivalTime}–${endTime}).`,
        alertType: 'Booking Confirmation',
        priority: 'Medium',
        relatedBookingId: bookingRef.id,
        relatedVehicleId: vehicleSnap.id,
        relatedLocationId: latestLocation.id,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (params.payNow) {
        tx.set(paymentConfirmNotifRef, {
          userId: params.user.uid,
          title: `Payment Recorded: ${paymentReference}`,
          message: `Simulated payment of $${computedTotal.toFixed(2)} for booking ${bookingCode} was marked Paid.`,
          category: 'payment',
          isRead: false,
          createdAt: serverTimestamp(),
        });

        tx.set(paymentAlertRef, {
          alertId: paymentAlertRef.id,
          userId: params.user.uid,
          title: `Payment Success: ${paymentReference}`,
          message: `Simulated payment of $${computedTotal.toFixed(2)} for booking ${bookingCode} is marked Paid.`,
          alertType: 'Payment Success',
          priority: 'Low',
          relatedBookingId: bookingRef.id,
          relatedVehicleId: vehicleSnap.id,
          relatedLocationId: latestLocation.id,
          isRead: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    return {
      bookingId: bookingRef.id,
      bookingCode,
      paymentReference,
      endTime,
      totalAmount: computedTotal,
      paymentStatus,
    };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Double-booking') ||
        err.message.includes('currently') ||
        err.message.includes('duration') ||
        err.message.includes('past') ||
        err.message.includes('operating hours') ||
        err.message.includes('incompatible') ||
        err.message.includes('does not') ||
        err.message.includes('own') ||
        err.message.includes('only create') ||
        err.message.includes('no longer exists'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'bookings');
  }
}

export async function cancelBookingAtomic(params: {
  booking: Booking;
  payment?: PaymentRecord;
}): Promise<void> {
  try {
    const locksSnap = await getDocs(
      query(
        collection(db, 'slotLocks'),
        where('status', '==', 'Active'),
        where('bookingId', '==', params.booking.id)
      )
    );

    const bucketIds = getBucketDocIdsForBooking(
      params.booking.slotId,
      params.booking.bookingDate,
      params.booking.arrivalTime,
      params.booking.durationHours
    );
    const bucketRefs = bucketIds.map((id) => doc(db, 'slotTimeBuckets', id));

    const bookingRef = doc(db, 'bookings', params.booking.id);
    const slotRef = doc(db, 'parkingSlots', params.booking.slotId);
    const notifRef = doc(collection(db, 'notifications'));
    const cancelAlertRef = doc(collection(db, 'alerts'));

    await runTransaction(db, async (tx) => {
      const [slotSnap, ...bucketSnaps] = await Promise.all([
        tx.get(slotRef),
        ...bucketRefs.map((bRef) => tx.get(bRef)),
      ]);

      tx.update(bookingRef, {
        status: 'Cancelled' as BookingStatus,
        ...(params.payment && params.payment.status === 'Paid'
          ? { paymentStatus: 'Refunded' as PaymentStatus }
          : {}),
        updatedAt: serverTimestamp(),
      });

      if (slotSnap.exists() && slotSnap.data().status === 'Reserved') {
        tx.update(slotRef, {
          status: 'Available' as SlotStatus,
          updatedAt: serverTimestamp(),
        });
      }

      locksSnap.forEach((l) => {
        tx.update(l.ref, { status: 'Released' });
      });

      bucketSnaps.forEach((bSnap, idx) => {
        if (bSnap.exists()) {
          const bData = bSnap.data() as { bookingId?: string; status?: string };
          if (bData.bookingId === params.booking.id && bData.status === 'Active') {
            tx.update(bucketRefs[idx], { status: 'Released' });
          }
        }
      });

      if (params.payment && params.payment.status === 'Paid') {
        tx.update(doc(db, 'payments', params.payment.id), {
          status: 'Refunded' as PaymentStatus,
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(notifRef, {
        userId: params.booking.userId,
        title: `Booking Cancelled: ${params.booking.bookingCode}`,
        message: `Reservation for slot ${params.booking.slotNumber} (${params.booking.locationName}) was cancelled and the time window was released.`,
        category: 'cancellation',
        isRead: false,
        createdAt: serverTimestamp(),
      });

      tx.set(cancelAlertRef, {
        alertId: cancelAlertRef.id,
        userId: params.booking.userId,
        title: `Booking Cancelled: ${params.booking.bookingCode}`,
        message: `Reservation for slot ${params.booking.slotNumber} at ${params.booking.locationName} was cancelled and released.`,
        alertType: 'Booking Cancellation',
        priority: 'High',
        relatedBookingId: params.booking.id,
        relatedVehicleId: params.booking.vehicleId,
        relatedLocationId: params.booking.locationId,
        isRead: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `bookings/${params.booking.id}`);
  }
}

export async function adminUpdateBookingStatus(
  booking: Booking,
  nextStatus: BookingStatus,
  linkedPaymentStatus?: PaymentStatus
): Promise<void> {
  try {
    const releasing = nextStatus === 'Completed' || nextStatus === 'Cancelled';
    const locksSnap = releasing
      ? await getDocs(
          query(
            collection(db, 'slotLocks'),
            where('status', '==', 'Active'),
            where('bookingId', '==', booking.id)
          )
        )
      : null;

    const bucketIds = releasing
      ? getBucketDocIdsForBooking(
          booking.slotId,
          booking.bookingDate,
          booking.arrivalTime,
          booking.durationHours
        )
      : [];
    const bucketRefs = bucketIds.map((id) => doc(db, 'slotTimeBuckets', id));

    let resolvedPaymentStatus: PaymentStatus = linkedPaymentStatus || 'Paid';
    if (nextStatus === 'Completed' && !linkedPaymentStatus) {
      const paySnap = await getDocs(
        query(collection(db, 'payments'), where('bookingId', '==', booking.id))
      );
      if (!paySnap.empty) {
        resolvedPaymentStatus = (paySnap.docs[0].data() as PaymentRecord).status;
      }
    }

    const bookingRef = doc(db, 'bookings', booking.id);
    const slotRef = doc(db, 'parkingSlots', booking.slotId);
    const historyRef = doc(db, 'parkingHistory', booking.id);
    const statusAlertRef = doc(collection(db, 'alerts'));

    await runTransaction(db, async (tx) => {
      const [slotSnap, historySnap, ...bucketSnaps] = await Promise.all([
        tx.get(slotRef),
        nextStatus === 'Completed' ? tx.get(historyRef) : Promise.resolve(null),
        ...bucketRefs.map((bRef) => tx.get(bRef)),
      ]);

      tx.update(bookingRef, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      if (slotSnap.exists()) {
        const currentSlotStatus = slotSnap.data().status as SlotStatus;
        if (nextStatus === 'Active') {
          tx.update(slotRef, {
            status: 'Occupied' as SlotStatus,
            updatedAt: serverTimestamp(),
          });
        } else if (
          (nextStatus === 'Completed' || nextStatus === 'Cancelled') &&
          (currentSlotStatus === 'Occupied' || currentSlotStatus === 'Reserved')
        ) {
          tx.update(slotRef, {
            status: 'Available' as SlotStatus,
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (locksSnap) {
        locksSnap.forEach((l) => {
          tx.update(l.ref, { status: 'Released' });
        });
      }

      bucketSnaps.forEach((bSnap, idx) => {
        if (bSnap.exists()) {
          const bData = bSnap.data() as { bookingId?: string; status?: string };
          if (bData.bookingId === booking.id && bData.status === 'Active') {
            tx.update(bucketRefs[idx], { status: 'Released' });
          }
        }
      });

      // Automatically and atomically record deduplicated parkingHistory on completion
      if (nextStatus === 'Completed' && historySnap && !historySnap.exists()) {
        tx.set(historyRef, {
          historyId: booking.id,
          userId: booking.userId,
          ownerName: booking.ownerName,
          bookingId: booking.id,
          bookingCode: booking.bookingCode,
          vehicleId: booking.vehicleId,
          vehiclePlate: booking.vehiclePlate,
          vehicleType: booking.vehicleType,
          locationId: booking.locationId,
          locationName: booking.locationName,
          slotId: booking.slotId,
          slotNumber: booking.slotNumber,
          parkingDate: booking.bookingDate,
          entryTime: booking.arrivalTime,
          exitTime: booking.endTime || computeExitTime(booking.arrivalTime, booking.durationHours),
          durationHours: Number(booking.durationHours),
          totalAmount: Number(booking.totalAmount),
          paymentStatus: resolvedPaymentStatus,
          parkingStatus: 'Completed',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (nextStatus === 'Completed' || nextStatus === 'Active' || nextStatus === 'Cancelled') {
        tx.set(statusAlertRef, {
          alertId: statusAlertRef.id,
          userId: booking.userId,
          title:
            nextStatus === 'Completed'
              ? `Session Completed: ${booking.bookingCode}`
              : nextStatus === 'Active'
              ? `Vehicle Checked In: ${booking.bookingCode}`
              : `Booking Cancelled: ${booking.bookingCode}`,
          message:
            nextStatus === 'Completed'
              ? `Parking session for ${booking.vehiclePlate} at ${booking.locationName} (${booking.slotNumber}) is complete and logged in your Parking History.`
              : nextStatus === 'Active'
              ? `Slot ${booking.slotNumber} at ${booking.locationName} is now Active for ${booking.vehiclePlate}.`
              : `Booking ${booking.bookingCode} for slot ${booking.slotNumber} was cancelled by administration.`,
          alertType:
            nextStatus === 'Cancelled' ? 'Booking Cancellation' : 'Booking Confirmation',
          priority: nextStatus === 'Cancelled' ? 'High' : 'Medium',
          relatedBookingId: booking.id,
          relatedVehicleId: booking.vehicleId,
          relatedLocationId: booking.locationId,
          isRead: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    await logAdminAction({
      action: 'UPDATE_BOOKING_STATUS',
      targetType: 'bookings',
      targetId: booking.id,
      details: `Set booking ${booking.bookingCode} status to ${nextStatus}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `bookings/${booking.id}`);
  }
}
