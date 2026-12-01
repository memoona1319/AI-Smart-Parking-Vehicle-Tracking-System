import { collection, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase/firebase';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { NotificationItem } from '../types';
import { logAdminAction } from './userService';

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createBroadcastNotification(params: {
  userId: string;
  title: string;
  message: string;
  category: NotificationItem['category'];
}): Promise<void> {
  const path = 'notifications';
  try {
    const ref = doc(collection(db, 'notifications'));
    await setDoc(ref, {
      userId: params.userId,
      title: params.title.trim().slice(0, 140),
      message: params.message.trim().slice(0, 500),
      category: params.category,
      isRead: false,
      createdAt: serverTimestamp(),
    });
    await logAdminAction({
      action: 'SEND_NOTIFICATION',
      targetType: 'notifications',
      targetId: ref.id,
      details: `Sent ${params.category} notification to ${params.userId}: ${params.title}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
