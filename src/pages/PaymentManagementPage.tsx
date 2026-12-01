import { useState } from 'react';
import { CreditCard } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { adminUpdatePaymentStatus } from '../services/firestoreService';
import { PaymentRecord, PaymentStatus } from '../types';
import { formatCurrency, formatTimestamp, parseFirestoreErrorMessage } from '../utils/formatters';

export function PaymentManagementPage({ payments }: { payments: PaymentRecord[] }) {
  const { isAdmin } = useAuth();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = payments.filter((p) => statusFilter === 'ALL' || p.status === statusFilter);
  const paidTotal = payments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  async function handleStatusChange(paymentId: string, nextStatus: PaymentStatus) {
    setBusyId(paymentId);
    setError(null);
    try {
      await adminUpdatePaymentStatus(paymentId, nextStatus);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B132B] text-emerald-400">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Simulated Parking Payments &amp; Receipts
            </h2>
            <p className="text-xs text-slate-500">
              Academic simulation mode &middot; Paid Total:{' '}
              <span className="font-bold text-emerald-700 tabular-nums">
                {formatCurrency(paidTotal)}
              </span>
            </p>
          </div>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
        >
          <option value="ALL">All Payment Statuses</option>
          <option value="Paid">Paid</option>
          <option value="Pending">Pending</option>
          <option value="Refunded">Refunded</option>
          <option value="Failed">Failed</option>
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">No payment records found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-semibold">Reference</th>
                  <th className="py-2 pr-4 font-semibold">Booking ID</th>
                  {isAdmin && <th className="py-2 pr-4 font-semibold">Driver</th>}
                  <th className="py-2 pr-4 font-semibold">Method</th>
                  <th className="py-2 pr-4 font-semibold">Amount</th>
                  <th className="py-2 pr-4 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-4 font-mono font-bold text-slate-900">
                      {p.paymentReference}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-700">{p.bookingCode}</td>
                    {isAdmin && <td className="py-2.5 pr-4 text-slate-700">{p.ownerName}</td>}
                    <td className="py-2.5 pr-4 text-slate-600">{p.paymentMethod}</td>
                    <td className="py-2.5 pr-4 font-bold tabular-nums">
                      {formatCurrency(p.amount)}
                    </td>
                    <td className="py-2.5 pr-4">
                      {isAdmin ? (
                        <select
                          disabled={busyId === p.id}
                          value={p.status}
                          onChange={(e) =>
                            handleStatusChange(p.id, e.target.value as PaymentStatus)
                          }
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Paid">Paid</option>
                          <option value="Failed">Failed</option>
                          <option value="Refunded">Refunded</option>
                        </select>
                      ) : (
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold">
                          {p.status}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-slate-500">{formatTimestamp(p.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
