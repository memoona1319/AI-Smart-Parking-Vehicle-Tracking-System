import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/firebase';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { AlertPriority, AlertType } from '../types';
import { logAdminAction } from './userService';

export async function createAlertRecord(params: {
  userId: string;
  title: string;
  message: string;
  alertType: AlertType;
  priority: AlertPriority;
  relatedBookingId?: string;
  relatedVehicleId?: string;
  relatedLocationId?: string;
}): Promise<string> {
  const path = 'alerts';
  try {
    const ref = doc(collection(db, 'alerts'));
    await setDoc(ref, {
      alertId: ref.id,
      userId: params.userId,
      title: params.title.trim().slice(0, 140),
      message: params.message.trim().slice(0, 500),
      alertType: params.alertType,
      priority: params.priority,
      relatedBookingId: (params.relatedBookingId || '').slice(0, 128),
      relatedVehicleId: (params.relatedVehicleId || '').slice(0, 128),
      relatedLocationId: (params.relatedLocationId || '').slice(0, 128),
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createAdminAlertAnnouncement(params: {
  userId: string;
  title: string;
  message: string;
  alertType: AlertType;
  priority: AlertPriority;
}): Promise<string> {
  const path = 'alerts';
  try {
    const ref = doc(collection(db, 'alerts'));
    await setDoc(ref, {
      alertId: ref.id,
      userId: params.userId,
      title: params.title.trim().slice(0, 140),
      message: params.message.trim().slice(0, 500),
      alertType: params.alertType,
      priority: params.priority,
      relatedBookingId: '',
      relatedVehicleId: '',
      relatedLocationId: '',
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'SEND_SYSTEM_ALERT',
      targetType: 'alerts',
      targetId: ref.id,
      details: `Sent [${params.priority}] ${params.alertType} to ${params.userId}: ${params.title}`,
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markAlertRead(alertId: string, isRead = true): Promise<void> {
  const path = `alerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'alerts', alertId), {
      isRead,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markAllAlertsRead(alertIds: string[]): Promise<void> {
  if (alertIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    alertIds.slice(0, 400).forEach((id) => {
      batch.update(doc(db, 'alerts', id), {
        isRead: true,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'alerts');
  }
}

export async function deleteAlertRecord(alertId: string): Promise<void> {
  const path = `alerts/${alertId}`;
  try {
    await deleteDoc(doc(db, 'alerts', alertId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearReadAlerts(alertIds: string[]): Promise<void> {
  if (alertIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    alertIds.slice(0, 400).forEach((id) => {
      batch.delete(doc(db, 'alerts', id));
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'alerts');
  }
}
