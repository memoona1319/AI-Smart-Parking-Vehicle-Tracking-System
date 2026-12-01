import { doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../firebase/firebase';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { PaymentRecord, PaymentStatus } from '../types';
import { createAlertRecord } from './alertService';
import { logAdminAction } from './userService';

export async function adminUpdatePaymentStatus(
  paymentId: string,
  status: PaymentStatus
): Promise<void> {
  const path = `payments/${paymentId}`;
  try {
    const payRef = doc(db, 'payments', paymentId);
    const snap = await getDoc(payRef);
    await updateDoc(payRef, {
      status,
      updatedAt: serverTimestamp(),
    });

    if (snap.exists() && status === 'Paid') {
      const payment = snap.data() as Omit<PaymentRecord, 'id'>;
      await createAlertRecord({
        userId: payment.userId,
        title: `Payment Success: ${payment.paymentReference}`,
        message: `Your simulated payment of $${Number(payment.amount || 0).toFixed(2)} for booking ${payment.bookingCode} has been confirmed as Paid.`,
        alertType: 'Payment Success',
        priority: 'Low',
        relatedBookingId: payment.bookingId,
      }).catch(() => undefined);
    }

    await logAdminAction({
      action: 'UPDATE_PAYMENT_STATUS',
      targetType: 'payments',
      targetId: paymentId,
      details: `Updated payment ${paymentId} status to ${status}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
