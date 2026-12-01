import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase/firebase';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { Booking, ParkingHistoryRecord, PaymentStatus } from '../types';
import { computeExitTime } from '../utils/formatters';
import { logAdminAction } from './userService';

export async function recordParkingHistoryIfMissing(
  booking: Booking,
  paymentStatus: PaymentStatus = 'Paid',
  parkingStatus: 'Completed' | 'Cancelled' = 'Completed'
): Promise<boolean> {
  const historyRef = doc(db, 'parkingHistory', booking.id);
  try {
    const snap = await getDoc(historyRef);
    if (snap.exists()) return false;

    await setDoc(historyRef, {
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
      exitTime: computeExitTime(booking.arrivalTime, booking.durationHours),
      durationHours: Number(booking.durationHours),
      totalAmount: Number(booking.totalAmount),
      paymentStatus,
      parkingStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `parkingHistory/${booking.id}`);
  }
}

export async function adminDeleteParkingHistory(historyId: string): Promise<void> {
  const path = `parkingHistory/${historyId}`;
  try {
    await deleteDoc(doc(db, 'parkingHistory', historyId));
    await logAdminAction({
      action: 'DELETE_PARKING_HISTORY',
      targetType: 'parkingHistory',
      targetId: historyId,
      details: `Removed parking history entry ${historyId}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function downloadParkingHistoryReceipt(record: ParkingHistoryRecord): void {
  const lines = [
    '========================================',
    '        SMARTPARK AI — RECEIPT          ',
    '  Smart Parking, Easy Tracking, Future  ',
    '========================================',
    `History ID     : ${record.historyId}`,
    `Booking Code   : ${record.bookingCode}`,
    `Driver         : ${record.ownerName}`,
    `Vehicle        : ${record.vehiclePlate} (${record.vehicleType})`,
    `Location       : ${record.locationName}`,
    `Slot Number    : ${record.slotNumber}`,
    `Parking Date   : ${record.parkingDate}`,
    `Entry Time     : ${record.entryTime}`,
    `Exit Time      : ${record.exitTime}`,
    `Duration       : ${record.durationHours} hour(s)`,
    `Parking Status : ${record.parkingStatus}`,
    `Payment Status : ${record.paymentStatus}`,
    `Total Amount   : $${Number(record.totalAmount || 0).toFixed(2)}`,
    '----------------------------------------',
    'Simulated academic payment receipt.',
    '========================================',
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SmartPark_Receipt_${record.bookingCode}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
