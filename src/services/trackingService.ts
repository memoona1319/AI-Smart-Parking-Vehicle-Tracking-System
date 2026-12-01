import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase/firebase';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { TrackingStatus, Vehicle } from '../types';

export async function createTrackingPing(params: {
  userId: string;
  vehicle: Vehicle;
  locationName: string;
  latitude: number;
  longitude: number;
  speedKmh: number;
  entryTime: string;
  exitTime: string;
  parkingStatus: TrackingStatus;
  sourceLabel?: string;
}): Promise<string> {
  const path = 'trackingRecords';
  try {
    const ref = doc(collection(db, 'trackingRecords'));
    await setDoc(ref, {
      userId: params.userId,
      vehicleId: params.vehicle.id,
      registrationNumber: params.vehicle.registrationNumber,
      vehicleType: params.vehicle.vehicleType,
      locationName: params.locationName.trim().slice(0, 140),
      latitude: Number(params.latitude.toFixed(6)),
      longitude: Number(params.longitude.toFixed(6)),
      speedKmh: Math.max(0, Math.min(400, Number(params.speedKmh))),
      entryTime: params.entryTime.slice(0, 40),
      exitTime: params.exitTime.slice(0, 40),
      parkingStatus: params.parkingStatus,
      isSimulated: true,
      sourceLabel: (params.sourceLabel || 'Simulated GPS Telemetry').slice(0, 80),
      recordedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
