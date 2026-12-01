import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase/firebase';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { VehicleType } from '../types';
import { normalizePlate } from '../utils/validators';

export async function createVehicle(params: {
  userId: string;
  ownerName: string;
  registrationNumber: string;
  vehicleType: VehicleType;
  vehicleModel: string;
  vehicleColor: string;
}): Promise<string> {
  const plate = normalizePlate(params.registrationNumber);
  const path = 'vehicles';
  try {
    const existingQ = query(
      collection(db, 'vehicles'),
      where('userId', '==', params.userId),
      where('registrationNumber', '==', plate)
    );
    const existingSnap = await getDocs(existingQ);
    if (!existingSnap.empty) {
      throw new Error(`Vehicle with plate ${plate} is already registered on your account.`);
    }

    const ref = doc(collection(db, 'vehicles'));
    await setDoc(ref, {
      userId: params.userId,
      ownerName: params.ownerName.trim().slice(0, 120) || 'Driver',
      registrationNumber: plate,
      vehicleType: params.vehicleType,
      vehicleModel: params.vehicleModel.trim().slice(0, 80),
      vehicleColor: params.vehicleColor.trim().slice(0, 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    if (err instanceof Error && err.message.includes('already registered')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateVehicle(
  vehicleId: string,
  data: {
    vehicleType: VehicleType;
    vehicleModel: string;
    vehicleColor: string;
    registrationNumber?: string;
    isAdmin?: boolean;
  }
): Promise<void> {
  const path = `vehicles/${vehicleId}`;
  try {
    const payload: Record<string, unknown> = {
      vehicleType: data.vehicleType,
      vehicleModel: data.vehicleModel.trim().slice(0, 80),
      vehicleColor: data.vehicleColor.trim().slice(0, 40),
      updatedAt: serverTimestamp(),
    };
    if (data.isAdmin && data.registrationNumber) {
      payload.registrationNumber = normalizePlate(data.registrationNumber);
    }
    await updateDoc(doc(db, 'vehicles', vehicleId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteVehicle(vehicleId: string): Promise<void> {
  const path = `vehicles/${vehicleId}`;
  try {
    await deleteDoc(doc(db, 'vehicles', vehicleId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
