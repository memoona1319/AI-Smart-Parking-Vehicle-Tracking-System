import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase/firebase';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import {
  BookingStatus,
  LocationStatus,
  ParkingSlot,
  SlotStatus,
  VehicleType,
} from '../types';
import { ALL_VEHICLE_TYPES } from '../utils/availability';
import { normalizePlate } from '../utils/validators';
import { logAdminAction } from './userService';

function getOffsetDateKey(daysOffset: number): string {
  const d = new Date(Date.now() + daysOffset * 86400000);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export async function createParkingLocation(params: {
  code: string;
  name: string;
  address: string;
  city?: string;
  latitude: number;
  longitude: number;
  hourlyRate: number;
  totalCapacity: number;
  openingTime?: string;
  closingTime?: string;
  supportedVehicleTypes?: VehicleType[];
  status: LocationStatus;
}): Promise<string> {
  const path = 'parkingLocations';
  try {
    const ref = doc(collection(db, 'parkingLocations'));
    const supported =
      params.supportedVehicleTypes && params.supportedVehicleTypes.length > 0
        ? params.supportedVehicleTypes
        : ALL_VEHICLE_TYPES;

    await setDoc(ref, {
      code: normalizePlate(params.code).slice(0, 24),
      name: params.name.trim().slice(0, 120),
      address: params.address.trim().slice(0, 200),
      city: (params.city || 'Islamabad').trim().slice(0, 80) || 'Islamabad',
      latitude: Number(params.latitude),
      longitude: Number(params.longitude),
      hourlyRate: Number(params.hourlyRate),
      totalCapacity: Math.max(1, Math.round(Number(params.totalCapacity))),
      openingTime: (params.openingTime || '06:00').trim().slice(0, 10),
      closingTime: (params.closingTime || '23:00').trim().slice(0, 10),
      supportedVehicleTypes: supported,
      status: params.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'CREATE_PARKING_LOCATION',
      targetType: 'parkingLocations',
      targetId: ref.id,
      details: `Added facility ${params.name.trim()} (${params.code})`,
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateParkingLocation(
  locationId: string,
  params: {
    code: string;
    name: string;
    address: string;
    city?: string;
    latitude: number;
    longitude: number;
    hourlyRate: number;
    totalCapacity: number;
    openingTime?: string;
    closingTime?: string;
    supportedVehicleTypes?: VehicleType[];
    status: LocationStatus;
  }
): Promise<void> {
  const path = `parkingLocations/${locationId}`;
  try {
    const supported =
      params.supportedVehicleTypes && params.supportedVehicleTypes.length > 0
        ? params.supportedVehicleTypes
        : ALL_VEHICLE_TYPES;

    await updateDoc(doc(db, 'parkingLocations', locationId), {
      code: normalizePlate(params.code).slice(0, 24),
      name: params.name.trim().slice(0, 120),
      address: params.address.trim().slice(0, 200),
      city: (params.city || 'Islamabad').trim().slice(0, 80) || 'Islamabad',
      latitude: Number(params.latitude),
      longitude: Number(params.longitude),
      hourlyRate: Number(params.hourlyRate),
      totalCapacity: Math.max(1, Math.round(Number(params.totalCapacity))),
      openingTime: (params.openingTime || '06:00').trim().slice(0, 10),
      closingTime: (params.closingTime || '23:00').trim().slice(0, 10),
      supportedVehicleTypes: supported,
      status: params.status,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'UPDATE_PARKING_LOCATION',
      targetType: 'parkingLocations',
      targetId: locationId,
      details: `Updated facility ${params.name.trim()} (${params.status})`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function toggleParkingLocationStatus(
  locationId: string,
  name: string,
  nextStatus: LocationStatus
): Promise<void> {
  const path = `parkingLocations/${locationId}`;
  try {
    await updateDoc(doc(db, 'parkingLocations', locationId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'TOGGLE_LOCATION_STATUS',
      targetType: 'parkingLocations',
      targetId: locationId,
      details: `Set ${name} status to ${nextStatus}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteParkingLocation(locationId: string): Promise<void> {
  const path = `parkingLocations/${locationId}`;
  try {
    const existingSlots = await getDocs(
      query(collection(db, 'parkingSlots'), where('locationId', '==', locationId))
    );
    if (!existingSlots.empty) {
      throw new Error(
        `Cannot delete this location while ${existingSlots.size} parking slot(s) are still assigned to it. Delete those slots first.`
      );
    }

    await deleteDoc(doc(db, 'parkingLocations', locationId));
    await logAdminAction({
      action: 'DELETE_PARKING_LOCATION',
      targetType: 'parkingLocations',
      targetId: locationId,
      details: `Deleted parking location ${locationId}`,
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('Cannot delete this location')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createParkingSlot(params: {
  locationId: string;
  locationName: string;
  slotNumber: string;
  vehicleType: VehicleType;
  pricePerHour: number;
  floorLevel: string;
  section?: string;
  description?: string;
  status: SlotStatus;
}): Promise<string> {
  const path = 'parkingSlots';
  try {
    const ref = doc(collection(db, 'parkingSlots'));
    await setDoc(ref, {
      locationId: params.locationId,
      locationName: params.locationName.trim().slice(0, 120),
      slotNumber: normalizePlate(params.slotNumber).slice(0, 24),
      vehicleType: params.vehicleType,
      pricePerHour: Number(params.pricePerHour),
      floorLevel: params.floorLevel.trim().slice(0, 30),
      section: (params.section || '').trim().slice(0, 40),
      description: (params.description || '').trim().slice(0, 240),
      status: params.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'CREATE_PARKING_SLOT',
      targetType: 'parkingSlots',
      targetId: ref.id,
      details: `Created slot ${params.slotNumber} at ${params.locationName}`,
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateParkingSlot(
  slotId: string,
  params: {
    locationId: string;
    locationName: string;
    slotNumber: string;
    vehicleType: VehicleType;
    pricePerHour: number;
    floorLevel: string;
    section?: string;
    description?: string;
    status: SlotStatus;
  }
): Promise<void> {
  const path = `parkingSlots/${slotId}`;
  try {
    await updateDoc(doc(db, 'parkingSlots', slotId), {
      locationId: params.locationId,
      locationName: params.locationName.trim().slice(0, 120),
      slotNumber: normalizePlate(params.slotNumber).slice(0, 24),
      vehicleType: params.vehicleType,
      pricePerHour: Number(params.pricePerHour),
      floorLevel: params.floorLevel.trim().slice(0, 30),
      section: (params.section || '').trim().slice(0, 40),
      description: (params.description || '').trim().slice(0, 240),
      status: params.status,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'UPDATE_PARKING_SLOT',
      targetType: 'parkingSlots',
      targetId: slotId,
      details: `Updated slot ${params.slotNumber} (${params.status})`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteParkingSlot(slotId: string): Promise<void> {
  const path = `parkingSlots/${slotId}`;
  try {
    const slotSnap = await getDoc(doc(db, 'parkingSlots', slotId));
    if (slotSnap.exists()) {
      const slot = slotSnap.data() as ParkingSlot;
      if (slot.status === 'Reserved' || slot.status === 'Occupied') {
        throw new Error(
          `Cannot delete slot ${slot.slotNumber} while it is ${slot.status}. Release or complete its reservation first.`
        );
      }
    }

    const activeLocks = await getDocs(
      query(
        collection(db, 'slotLocks'),
        where('status', '==', 'Active'),
        where('slotId', '==', slotId)
      )
    );
    if (!activeLocks.empty) {
      throw new Error(
        'Cannot delete slot: active reservation time locks exist for this bay. Cancel or complete them first.'
      );
    }

    await deleteDoc(doc(db, 'parkingSlots', slotId));
    await logAdminAction({
      action: 'DELETE_PARKING_SLOT',
      targetType: 'parkingSlots',
      targetId: slotId,
      details: `Deleted parking slot ${slotId}`,
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('Cannot delete slot')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function seedDemoFacilityData(): Promise<{
  locationsCreated: number;
  slotsCreated: number;
  vehiclesCreated: number;
  bookingsCreated: number;
  paymentsCreated: number;
}> {
  try {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified) {
      throw new Error('Please sign in with a verified admin account to seed demo data.');
    }

    const rawOwnerName = (
      currentUser.displayName ||
      currentUser.email?.split('@')[0] ||
      'SmartPark Admin'
    ).trim();
    const ownerName =
      rawOwnerName.length >= 2 ? rawOwnerName.slice(0, 120) : 'SmartPark Admin';

    const demoLocations: Array<{
      id: string;
      code: string;
      name: string;
      address: string;
      city: string;
      latitude: number;
      longitude: number;
      hourlyRate: number;
      totalCapacity: number;
      openingTime: string;
      closingTime: string;
      supportedVehicleTypes: VehicleType[];
      status: LocationStatus;
    }> = [
      {
        id: 'demo-loc-main-campus',
        code: 'SMC-01',
        name: 'SmartPark Main Campus (DEMO DATA)',
        address: '100 University Blvd, Engineering Sector',
        city: 'Islamabad',
        latitude: 33.6844,
        longitude: 73.0479,
        hourlyRate: 3.5,
        totalCapacity: 120,
        openingTime: '06:00',
        closingTime: '23:00',
        supportedVehicleTypes: ['Car', 'Bike', 'Electric Vehicle', 'Other'],
        status: 'open',
      },
      {
        id: 'demo-loc-city-center',
        code: 'SCC-02',
        name: 'SmartPark City Center (DEMO DATA)',
        address: '240 Blue Area Concourse, Downtown Plaza',
        city: 'Islamabad',
        latitude: 33.6912,
        longitude: 73.0551,
        hourlyRate: 4.5,
        totalCapacity: 180,
        openingTime: '00:00',
        closingTime: '23:59',
        supportedVehicleTypes: ['Car', 'Bike', 'Electric Vehicle', 'Other'],
        status: 'open',
      },
      {
        id: 'demo-loc-mall-parking',
        code: 'SMP-03',
        name: 'SmartPark Mall Parking (DEMO DATA)',
        address: '45 Grand Arcade Rd, South Commercial Gate',
        city: 'Rawalpindi',
        latitude: 33.6768,
        longitude: 73.0415,
        hourlyRate: 5.0,
        totalCapacity: 90,
        openingTime: '08:00',
        closingTime: '23:30',
        supportedVehicleTypes: ['Car', 'Bike', 'Electric Vehicle', 'Other'],
        status: 'open',
      },
    ];

    const demoSlots: Array<{
      id: string;
      locationId: string;
      locationName: string;
      slotNumber: string;
      vehicleType: VehicleType;
      pricePerHour: number;
      floorLevel: string;
      section: string;
      status: SlotStatus;
    }> = [
      { id: 'demo-slot-mc-a01', locationId: 'demo-loc-main-campus', locationName: 'SmartPark Main Campus (DEMO DATA)', slotNumber: 'A-101', vehicleType: 'Car', pricePerHour: 3.5, floorLevel: 'Level 1', section: 'DEMO North Wing', status: 'Available' },
      { id: 'demo-slot-mc-a02', locationId: 'demo-loc-main-campus', locationName: 'SmartPark Main Campus (DEMO DATA)', slotNumber: 'A-102', vehicleType: 'Car', pricePerHour: 3.5, floorLevel: 'Level 1', section: 'DEMO North Wing', status: 'Reserved' },
      { id: 'demo-slot-mc-b01', locationId: 'demo-loc-main-campus', locationName: 'SmartPark Main Campus (DEMO DATA)', slotNumber: 'B-201', vehicleType: 'Bike', pricePerHour: 1.5, floorLevel: 'Level 2', section: 'DEMO Two-Wheeler', status: 'Available' },
      { id: 'demo-slot-mc-e01', locationId: 'demo-loc-main-campus', locationName: 'SmartPark Main Campus (DEMO DATA)', slotNumber: 'EV-105', vehicleType: 'Electric Vehicle', pricePerHour: 4.5, floorLevel: 'Level 1', section: 'DEMO EV Chargers', status: 'Available' },
      { id: 'demo-slot-mc-o01', locationId: 'demo-loc-main-campus', locationName: 'SmartPark Main Campus (DEMO DATA)', slotNumber: 'OT-106', vehicleType: 'Other', pricePerHour: 4.0, floorLevel: 'Ground', section: 'DEMO Utility Bay', status: 'Available' },

      { id: 'demo-slot-cc-c01', locationId: 'demo-loc-city-center', locationName: 'SmartPark City Center (DEMO DATA)', slotNumber: 'C-101', vehicleType: 'Car', pricePerHour: 4.5, floorLevel: 'Ground', section: 'DEMO Express Bay', status: 'Available' },
      { id: 'demo-slot-cc-c02', locationId: 'demo-loc-city-center', locationName: 'SmartPark City Center (DEMO DATA)', slotNumber: 'C-102', vehicleType: 'Car', pricePerHour: 4.5, floorLevel: 'Level 2', section: 'DEMO Covered Deck', status: 'Occupied' },
      { id: 'demo-slot-cc-b01', locationId: 'demo-loc-city-center', locationName: 'SmartPark City Center (DEMO DATA)', slotNumber: 'M-104', vehicleType: 'Bike', pricePerHour: 2.0, floorLevel: 'Ground', section: 'DEMO Bike Zone', status: 'Available' },
      { id: 'demo-slot-cc-e01', locationId: 'demo-loc-city-center', locationName: 'SmartPark City Center (DEMO DATA)', slotNumber: 'EV-201', vehicleType: 'Electric Vehicle', pricePerHour: 5.5, floorLevel: 'Level 2', section: 'DEMO Fast Charge', status: 'Available' },
      { id: 'demo-slot-cc-o01', locationId: 'demo-loc-city-center', locationName: 'SmartPark City Center (DEMO DATA)', slotNumber: 'OT-202', vehicleType: 'Other', pricePerHour: 5.0, floorLevel: 'Ground', section: 'DEMO Oversize', status: 'Available' },

      { id: 'demo-slot-mp-s01', locationId: 'demo-loc-mall-parking', locationName: 'SmartPark Mall Parking (DEMO DATA)', slotNumber: 'M-101', vehicleType: 'Car', pricePerHour: 5.0, floorLevel: 'Zone A', section: 'DEMO Mall Entry', status: 'Available' },
      { id: 'demo-slot-mp-s02', locationId: 'demo-loc-mall-parking', locationName: 'SmartPark Mall Parking (DEMO DATA)', slotNumber: 'M-102', vehicleType: 'Car', pricePerHour: 5.0, floorLevel: 'Zone A', section: 'DEMO Mall Entry', status: 'Available' },
      { id: 'demo-slot-mp-b01', locationId: 'demo-loc-mall-parking', locationName: 'SmartPark Mall Parking (DEMO DATA)', slotNumber: 'MB-101', vehicleType: 'Bike', pricePerHour: 1.75, floorLevel: 'Zone C', section: 'DEMO South Gate', status: 'Available' },
      { id: 'demo-slot-mp-e01', locationId: 'demo-loc-mall-parking', locationName: 'SmartPark Mall Parking (DEMO DATA)', slotNumber: 'EV-301', vehicleType: 'Electric Vehicle', pricePerHour: 5.5, floorLevel: 'Zone A', section: 'DEMO EV Zone', status: 'Available' },
      { id: 'demo-slot-mp-m01', locationId: 'demo-loc-mall-parking', locationName: 'SmartPark Mall Parking (DEMO DATA)', slotNumber: 'M-109', vehicleType: 'Car', pricePerHour: 5.0, floorLevel: 'Zone B', section: 'DEMO Inspection', status: 'Maintenance' },
    ];

    const demoVehicles: Array<{
      id: string;
      registrationNumber: string;
      vehicleType: VehicleType;
      vehicleModel: string;
      vehicleColor: string;
    }> = [
      { id: 'demo-veh-car-01', registrationNumber: 'LEA-2026', vehicleType: 'Car', vehicleModel: 'Toyota Corolla Altis', vehicleColor: 'Pearl White' },
      { id: 'demo-veh-bike-01', registrationNumber: 'BIK-404', vehicleType: 'Bike', vehicleModel: 'Honda CB-150F', vehicleColor: 'Matte Black' },
      { id: 'demo-veh-ev-01', registrationNumber: 'EVX-901', vehicleType: 'Electric Vehicle', vehicleModel: 'Tesla Model 3', vehicleColor: 'Midnight Blue' },
      { id: 'demo-veh-other-01', registrationNumber: 'VAN-772', vehicleType: 'Other', vehicleModel: 'Ford Transit Connect', vehicleColor: 'Silver' },
    ];

    const dateMinus2 = getOffsetDateKey(-2);
    const dateMinus1 = getOffsetDateKey(-1);
    const dateToday = getOffsetDateKey(0);
    const dateTomorrow = getOffsetDateKey(1);

    const demoBookings: Array<{
      id: string;
      bookingCode: string;
      vehicleId: string;
      vehiclePlate: string;
      vehicleType: VehicleType;
      locationId: string;
      locationName: string;
      slotId: string;
      slotNumber: string;
      bookingDate: string;
      arrivalTime: string;
      endTime: string;
      durationHours: number;
      hourlyRate: number;
      totalAmount: number;
      finalStatus: BookingStatus;
      paymentId: string;
      paymentReference: string;
      paymentMethod: string;
      startMinutes: number;
      endMinutes: number;
    }> = [
      {
        id: 'demo-booking-01',
        bookingCode: 'SP-DEMO01',
        vehicleId: 'demo-veh-other-01',
        vehiclePlate: 'VAN-772',
        vehicleType: 'Other',
        locationId: 'demo-loc-main-campus',
        locationName: 'SmartPark Main Campus (DEMO DATA)',
        slotId: 'demo-slot-mc-o01',
        slotNumber: 'OT-106',
        bookingDate: dateMinus2,
        arrivalTime: '09:00',
        endTime: '12:00',
        durationHours: 3,
        hourlyRate: 4.0,
        totalAmount: 12.0,
        finalStatus: 'Completed',
        paymentId: 'demo-pay-01',
        paymentReference: 'SIMPAY-DM01',
        paymentMethod: 'Credit Card (Simulated)',
        startMinutes: 540,
        endMinutes: 720,
      },
      {
        id: 'demo-booking-02',
        bookingCode: 'SP-DEMO02',
        vehicleId: 'demo-veh-ev-01',
        vehiclePlate: 'EVX-901',
        vehicleType: 'Electric Vehicle',
        locationId: 'demo-loc-city-center',
        locationName: 'SmartPark City Center (DEMO DATA)',
        slotId: 'demo-slot-cc-e01',
        slotNumber: 'EV-201',
        bookingDate: dateMinus1,
        arrivalTime: '14:00',
        endTime: '16:00',
        durationHours: 2,
        hourlyRate: 5.5,
        totalAmount: 11.0,
        finalStatus: 'Completed',
        paymentId: 'demo-pay-02',
        paymentReference: 'SIMPAY-DM02',
        paymentMethod: 'JazzCash (Simulated)',
        startMinutes: 840,
        endMinutes: 960,
      },
      {
        id: 'demo-booking-03',
        bookingCode: 'SP-DEMO03',
        vehicleId: 'demo-veh-bike-01',
        vehiclePlate: 'BIK-404',
        vehicleType: 'Bike',
        locationId: 'demo-loc-mall-parking',
        locationName: 'SmartPark Mall Parking (DEMO DATA)',
        slotId: 'demo-slot-mp-b01',
        slotNumber: 'MB-101',
        bookingDate: dateMinus1,
        arrivalTime: '10:00',
        endTime: '14:00',
        durationHours: 4,
        hourlyRate: 1.75,
        totalAmount: 7.0,
        finalStatus: 'Completed',
        paymentId: 'demo-pay-03',
        paymentReference: 'SIMPAY-DM03',
        paymentMethod: 'Easypaisa (Simulated)',
        startMinutes: 600,
        endMinutes: 840,
      },
      {
        id: 'demo-booking-04',
        bookingCode: 'SP-DEMO04',
        vehicleId: 'demo-veh-car-01',
        vehiclePlate: 'LEA-2026',
        vehicleType: 'Car',
        locationId: 'demo-loc-city-center',
        locationName: 'SmartPark City Center (DEMO DATA)',
        slotId: 'demo-slot-cc-c02',
        slotNumber: 'C-102',
        bookingDate: dateToday,
        arrivalTime: '08:00',
        endTime: '12:00',
        durationHours: 4,
        hourlyRate: 4.5,
        totalAmount: 18.0,
        finalStatus: 'Active',
        paymentId: 'demo-pay-04',
        paymentReference: 'SIMPAY-DM04',
        paymentMethod: 'Credit Card (Simulated)',
        startMinutes: 480,
        endMinutes: 720,
      },
      {
        id: 'demo-booking-05',
        bookingCode: 'SP-DEMO05',
        vehicleId: 'demo-veh-car-01',
        vehiclePlate: 'LEA-2026',
        vehicleType: 'Car',
        locationId: 'demo-loc-main-campus',
        locationName: 'SmartPark Main Campus (DEMO DATA)',
        slotId: 'demo-slot-mc-a02',
        slotNumber: 'A-102',
        bookingDate: dateTomorrow,
        arrivalTime: '10:00',
        endTime: '13:00',
        durationHours: 3,
        hourlyRate: 3.5,
        totalAmount: 10.5,
        finalStatus: 'Confirmed',
        paymentId: 'demo-pay-05',
        paymentReference: 'SIMPAY-DM05',
        paymentMethod: 'Debit Card (Simulated)',
        startMinutes: 600,
        endMinutes: 780,
      },
    ];

    const demoTracking = [
      {
        id: 'demo-track-01',
        vehicleId: 'demo-veh-car-01',
        registrationNumber: 'LEA-2026',
        vehicleType: 'Car' as VehicleType,
        locationName: 'SmartPark City Center (DEMO DATA)',
        latitude: 33.6912,
        longitude: 73.0551,
        speedKmh: 0,
        entryTime: '08:00',
        exitTime: '',
        parkingStatus: 'Parked',
      },
      {
        id: 'demo-track-02',
        vehicleId: 'demo-veh-ev-01',
        registrationNumber: 'EVX-901',
        vehicleType: 'Electric Vehicle' as VehicleType,
        locationName: 'SmartPark Main Campus (DEMO DATA)',
        latitude: 33.6852,
        longitude: 73.0488,
        speedKmh: 34,
        entryTime: '13:45',
        exitTime: '',
        parkingStatus: 'Arriving',
      },
      {
        id: 'demo-track-03',
        vehicleId: 'demo-veh-bike-01',
        registrationNumber: 'BIK-404',
        vehicleType: 'Bike' as VehicleType,
        locationName: 'SmartPark Mall Parking (DEMO DATA)',
        latitude: 33.6768,
        longitude: 73.0415,
        speedKmh: 22,
        entryTime: '10:00',
        exitTime: '14:00',
        parkingStatus: 'Exited',
      },
    ];

    const demoAlerts = [
      {
        id: 'demo-alert-01',
        userId: currentUser.uid,
        title: 'Demo Active Session: SP-DEMO04',
        message: 'Vehicle LEA-2026 is currently checked in at SmartPark City Center (Slot C-102).',
        alertType: 'Booking Confirmation',
        priority: 'Medium',
        relatedBookingId: 'demo-booking-04',
        relatedVehicleId: 'demo-veh-car-01',
        relatedLocationId: 'demo-loc-city-center',
      },
      {
        id: 'demo-alert-02',
        userId: 'ALL',
        title: 'DEMO DATA Workspace Initialized',
        message: 'Sample facilities, bays, bookings, and simulated payments are active for demonstration.',
        alertType: 'System Announcement',
        priority: 'Low',
        relatedBookingId: '',
        relatedVehicleId: '',
        relatedLocationId: 'demo-loc-main-campus',
      },
    ];

    let currentStage = 'parkingLocations';

    // Check existing records in parallel so we never overwrite real/modified records
    const [
      locChecks,
      slotChecks,
      vehChecks,
      bookingChecks,
      payChecks,
      histChecks,
      lockChecks,
      trackChecks,
      alertChecks,
      settingsSnap,
    ] = await Promise.all([
      Promise.all(demoLocations.map((loc) => getDoc(doc(db, 'parkingLocations', loc.id)))),
      Promise.all(demoSlots.map((slot) => getDoc(doc(db, 'parkingSlots', slot.id)))),
      Promise.all(demoVehicles.map((v) => getDoc(doc(db, 'vehicles', v.id)))),
      Promise.all(demoBookings.map((b) => getDoc(doc(db, 'bookings', b.id)))),
      Promise.all(demoBookings.map((b) => getDoc(doc(db, 'payments', b.paymentId)))),
      Promise.all(
        demoBookings
          .filter((b) => b.finalStatus === 'Completed')
          .map((b) => getDoc(doc(db, 'parkingHistory', b.id)))
      ),
      Promise.all(
        demoBookings
          .filter((b) => b.finalStatus === 'Active' || b.finalStatus === 'Confirmed')
          .map((b) => getDoc(doc(db, 'slotLocks', `demo-lock-${b.id}`)))
      ),
      Promise.all(demoTracking.map((t) => getDoc(doc(db, 'trackingRecords', t.id)))),
      Promise.all(demoAlerts.map((a) => getDoc(doc(db, 'alerts', a.id)))),
      getDoc(doc(db, 'systemSettings', 'global')),
    ]);

    // Ensure every demo vehicle reference belongs to currentUser.uid so bookings/tracking rules pass
    const resolvedVehicleIds: Record<string, string> = {};
    const vehicleCreateList: Array<{
      targetId: string;
      veh: (typeof demoVehicles)[number];
    }> = [];

    const fallbackChecks = await Promise.all(
      demoVehicles.map(async (veh, idx) => {
        const snap = vehChecks[idx];
        if (!snap.exists()) {
          resolvedVehicleIds[veh.id] = veh.id;
          return { veh, targetId: veh.id, needsCreate: true };
        }
        const existingOwner = snap.data()?.userId;
        if (existingOwner === currentUser.uid) {
          resolvedVehicleIds[veh.id] = veh.id;
          return { veh, targetId: veh.id, needsCreate: false };
        }
        const scopedId = `${veh.id}-${currentUser.uid.slice(0, 8)}`;
        resolvedVehicleIds[veh.id] = scopedId;
        const scopedSnap = await getDoc(doc(db, 'vehicles', scopedId));
        return { veh, targetId: scopedId, needsCreate: !scopedSnap.exists() };
      })
    );

    fallbackChecks.forEach((entry) => {
      if (entry.needsCreate) {
        vehicleCreateList.push({ targetId: entry.targetId, veh: entry.veh });
      }
    });

    // Batch 1: Parent Locations, Vehicles, and Global Settings
    const batch1 = writeBatch(db);
    let locationsCreated = 0;
    let vehiclesCreated = 0;
    let batch1Writes = 0;

    demoLocations.forEach((loc, idx) => {
      if (!locChecks[idx].exists()) {
        batch1.set(doc(db, 'parkingLocations', loc.id), {
          code: loc.code,
          name: loc.name,
          address: loc.address,
          city: loc.city,
          latitude: loc.latitude,
          longitude: loc.longitude,
          hourlyRate: loc.hourlyRate,
          totalCapacity: loc.totalCapacity,
          openingTime: loc.openingTime,
          closingTime: loc.closingTime,
          supportedVehicleTypes: loc.supportedVehicleTypes,
          status: loc.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        locationsCreated += 1;
        batch1Writes += 1;
      }
    });

    vehicleCreateList.forEach(({ targetId, veh }) => {
      batch1.set(doc(db, 'vehicles', targetId), {
        userId: currentUser.uid,
        ownerName,
        registrationNumber: veh.registrationNumber,
        vehicleType: veh.vehicleType,
        vehicleModel: veh.vehicleModel,
        vehicleColor: veh.vehicleColor,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      vehiclesCreated += 1;
      batch1Writes += 1;
    });

    if (!settingsSnap.exists()) {
      batch1.set(doc(db, 'systemSettings', 'global'), {
        siteName: 'SmartPark AI',
        tagline: 'Smart Parking, Easy Tracking, Better Future.',
        defaultHourlyRate: 4.0,
        trackingMode: 'simulated',
        paymentMode: 'simulated',
        updatedAt: serverTimestamp(),
      });
      batch1Writes += 1;
    }

    try {
      if (batch1Writes > 0) {
        currentStage = 'parkingLocations';
        await batch1.commit();
      }

      // Batch 2: Parking Slots (committed before bookings so parkingSlots exists() rule passes)
      const batch2Slots = writeBatch(db);
      let slotsCreated = 0;

      demoSlots.forEach((slot, idx) => {
        if (!slotChecks[idx].exists()) {
          batch2Slots.set(doc(db, 'parkingSlots', slot.id), {
            locationId: slot.locationId,
            locationName: slot.locationName,
            slotNumber: slot.slotNumber,
            vehicleType: slot.vehicleType,
            pricePerHour: slot.pricePerHour,
            floorLevel: slot.floorLevel,
            section: slot.section,
            description: 'DEMO DATA slot for demonstration',
            status: slot.status,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          slotsCreated += 1;
        }
      });

      if (slotsCreated > 0) {
        currentStage = 'parkingSlots';
        await batch2Slots.commit();
      }

      // Batch 3: Initial Bookings ('Confirmed'), Payments, SlotLocks, Tracking, Alerts
      const batch2 = writeBatch(db);
      let bookingsCreated = 0;
      let paymentsCreated = 0;
      let batch2Writes = 0;

      demoBookings.forEach((b, idx) => {
        const resolvedVehicleId = resolvedVehicleIds[b.vehicleId] || b.vehicleId;
        if (!bookingChecks[idx].exists()) {
          batch2.set(doc(db, 'bookings', b.id), {
            bookingCode: b.bookingCode,
            userId: currentUser.uid,
            ownerName,
            vehicleId: resolvedVehicleId,
            vehiclePlate: b.vehiclePlate,
            vehicleType: b.vehicleType,
            locationId: b.locationId,
            locationName: b.locationName,
            slotId: b.slotId,
            slotNumber: b.slotNumber,
            bookingDate: b.bookingDate,
            arrivalTime: b.arrivalTime,
            endTime: b.endTime,
            durationHours: b.durationHours,
            hourlyRate: b.hourlyRate,
            totalAmount: b.totalAmount,
            status: 'Confirmed' as BookingStatus,
            paymentStatus: 'Paid',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          bookingsCreated += 1;
          batch2Writes += 1;
        }

        if (!payChecks[idx].exists()) {
          batch2.set(doc(db, 'payments', b.paymentId), {
            paymentReference: b.paymentReference,
            bookingId: b.id,
            bookingCode: b.bookingCode,
            userId: currentUser.uid,
            ownerName,
            amount: b.totalAmount,
            paymentMethod: b.paymentMethod,
            status: 'Paid',
            isSimulated: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          paymentsCreated += 1;
          batch2Writes += 1;
        }
      });

      const lockBookings = demoBookings.filter(
        (b) => b.finalStatus === 'Active' || b.finalStatus === 'Confirmed'
      );
      lockBookings.forEach((b, idx) => {
        if (!lockChecks[idx].exists()) {
          batch2.set(doc(db, 'slotLocks', `demo-lock-${b.id}`), {
            slotId: b.slotId,
            bookingId: b.id,
            userId: currentUser.uid,
            bookingDate: b.bookingDate,
            startMinutes: b.startMinutes,
            endMinutes: b.endMinutes,
            status: 'Active',
            createdAt: serverTimestamp(),
          });
          batch2Writes += 1;
        }
      });

      demoTracking.forEach((t, idx) => {
        const resolvedVehicleId = resolvedVehicleIds[t.vehicleId] || t.vehicleId;
        if (!trackChecks[idx].exists()) {
          batch2.set(doc(db, 'trackingRecords', t.id), {
            userId: currentUser.uid,
            vehicleId: resolvedVehicleId,
            registrationNumber: t.registrationNumber,
            vehicleType: t.vehicleType,
            locationName: t.locationName,
            latitude: t.latitude,
            longitude: t.longitude,
            speedKmh: t.speedKmh,
            entryTime: t.entryTime,
            exitTime: t.exitTime,
            parkingStatus: t.parkingStatus,
            isSimulated: true,
            sourceLabel: 'Simulated GPS Telemetry (DEMO DATA)',
            recordedAt: serverTimestamp(),
          });
          batch2Writes += 1;
        }
      });

      demoAlerts.forEach((a, idx) => {
        if (!alertChecks[idx].exists()) {
          batch2.set(doc(db, 'alerts', a.id), {
            alertId: a.id,
            userId: a.userId,
            title: a.title,
            message: a.message,
            alertType: a.alertType,
            priority: a.priority,
            relatedBookingId: a.relatedBookingId,
            relatedVehicleId: resolvedVehicleIds[a.relatedVehicleId] || a.relatedVehicleId,
            relatedLocationId: a.relatedLocationId,
            isRead: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch2Writes += 1;
        }
      });

      if (batch2Writes > 0) {
        currentStage = 'bookings';
        await batch2.commit();
      }

      // Batch 4: Transition demo bookings to Completed/Active, create Parking History, and sync Occupied/Reserved slot statuses
      const batch3 = writeBatch(db);
      let batch3Writes = 0;

      const completedBookings = demoBookings.filter((b) => b.finalStatus === 'Completed');
      completedBookings.forEach((b, idx) => {
        const bookingIndex = demoBookings.findIndex((item) => item.id === b.id);
        const existingStatus = bookingChecks[bookingIndex].exists()
          ? (bookingChecks[bookingIndex].data()?.status as BookingStatus | undefined)
          : undefined;
        if (!bookingChecks[bookingIndex].exists() || existingStatus === 'Confirmed') {
          batch3.update(doc(db, 'bookings', b.id), {
            status: 'Completed' as BookingStatus,
            updatedAt: serverTimestamp(),
          });
          batch3Writes += 1;
        }
        if (!histChecks[idx].exists()) {
          const resolvedVehicleId = resolvedVehicleIds[b.vehicleId] || b.vehicleId;
          batch3.set(doc(db, 'parkingHistory', b.id), {
            historyId: b.id,
            userId: currentUser.uid,
            ownerName,
            bookingId: b.id,
            bookingCode: b.bookingCode,
            vehicleId: resolvedVehicleId,
            vehiclePlate: b.vehiclePlate,
            vehicleType: b.vehicleType,
            locationId: b.locationId,
            locationName: b.locationName,
            slotId: b.slotId,
            slotNumber: b.slotNumber,
            parkingDate: b.bookingDate,
            entryTime: b.arrivalTime,
            exitTime: b.endTime,
            durationHours: b.durationHours,
            totalAmount: b.totalAmount,
            paymentStatus: 'Paid',
            parkingStatus: 'Completed',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch3Writes += 1;
        }
      });

      const activeBookingIdx = demoBookings.findIndex((b) => b.id === 'demo-booking-04');
      const existingActiveStatus =
        activeBookingIdx !== -1 && bookingChecks[activeBookingIdx].exists()
          ? (bookingChecks[activeBookingIdx].data()?.status as BookingStatus | undefined)
          : undefined;
      if (
        activeBookingIdx !== -1 &&
        (!bookingChecks[activeBookingIdx].exists() || existingActiveStatus === 'Confirmed')
      ) {
        batch3.update(doc(db, 'bookings', 'demo-booking-04'), {
          status: 'Active' as BookingStatus,
          updatedAt: serverTimestamp(),
        });
        batch3Writes += 1;
      }

      // If demo slots were seeded earlier as 'Available', ensure Occupied & Reserved bays reflect active demo sessions
      const ccSlotIdx = demoSlots.findIndex((s) => s.id === 'demo-slot-cc-c02');
      if (
        ccSlotIdx !== -1 &&
        slotChecks[ccSlotIdx].exists() &&
        slotChecks[ccSlotIdx].data()?.status === 'Available'
      ) {
        batch3.update(doc(db, 'parkingSlots', 'demo-slot-cc-c02'), {
          status: 'Occupied' as SlotStatus,
          updatedAt: serverTimestamp(),
        });
        batch3Writes += 1;
      }

      const mcReservedIdx = demoSlots.findIndex((s) => s.id === 'demo-slot-mc-a02');
      if (
        mcReservedIdx !== -1 &&
        slotChecks[mcReservedIdx].exists() &&
        slotChecks[mcReservedIdx].data()?.status === 'Available'
      ) {
        batch3.update(doc(db, 'parkingSlots', 'demo-slot-mc-a02'), {
          status: 'Reserved' as SlotStatus,
          updatedAt: serverTimestamp(),
        });
        batch3Writes += 1;
      }

      if (batch3Writes > 0) {
        currentStage = 'parkingHistory';
        await batch3.commit();
      }

      const totalNew =
        locationsCreated + slotsCreated + vehiclesCreated + bookingsCreated + paymentsCreated;
      if (totalNew > 0) {
        await logAdminAction({
          action: 'SEED_DEMO_FACILITIES',
          targetType: 'parkingLocations',
          targetId: 'global',
          details: `Seeded ${locationsCreated} locations, ${slotsCreated} slots, ${vehiclesCreated} vehicles, ${bookingsCreated} bookings, and ${paymentsCreated} simulated payments (DEMO DATA)`,
        });
      }

      return {
        locationsCreated,
        slotsCreated,
        vehiclesCreated,
        bookingsCreated,
        paymentsCreated,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, currentStage);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'parkingLocations');
  }
}
