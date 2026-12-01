import { useState } from 'react';
import { Receipt, Search, XCircle } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import {
  adminUpdateBookingStatus,
  cancelBookingAtomic,
} from '../services/firestoreService';
import { Booking, BookingStatus, PaymentRecord } from '../types';
import { formatCurrency, parseFirestoreErrorMessage } from '../utils/formatters';

interface MyBookingsPageProps {
  bookings: Booking[];
  payments: PaymentRecord[];
}

export function MyBookingsPage({ bookings, payments }: MyBookingsPageProps) {
  const { isAdmin } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [receiptBooking, setReceiptBooking] = useState<Booking | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = bookings.filter((b) => {
    if (statusFilter === 'UPCOMING') {
      if (b.status !== 'Confirmed' && b.status !== 'Pending') return false;
    } else if (statusFilter !== 'ALL' && b.status !== statusFilter) {
      return false;
    }
    if (dateFilter && b.bookingDate !== dateFilter) return false;
    if (
      searchTerm.trim() &&
      !b.bookingCode.toLowerCase().includes(searchTerm.toLowerCase()) &&
      !b.vehiclePlate.toLowerCase().includes(searchTerm.toLowerCase()) &&
      !b.locationName.toLowerCase().includes(searchTerm.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setBusy(true);
    setError(null);
    try {
      const linkedPayment = payments.find((p) => p.bookingId === cancelTarget.id);
      await cancelBookingAtomic({ booking: cancelTarget, payment: linkedPayment });
      setCancelTarget(null);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleAdminStatusChange(booking: Booking, nextStatus: BookingStatus) {
    setBusy(true);
    setError(null);
    try {
      const linkedPayment = payments.find((p) => p.bookingId === booking.id);
      await adminUpdateBookingStatus(booking, nextStatus, linkedPayment?.status);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const linkedReceiptPayment = receiptBooking
    ? payments.find((p) => p.bookingId === receiptBooking.id)
    : undefined;

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Search, Quick Tabs & Date Filter */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-60 flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by booking ID, plate, or location..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by booking date"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="UPCOMING">Upcoming (Pending / Confirmed)</option>
            <option value="Pending">Pending</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Active">Active</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'ALL', label: 'All' },
            { id: 'UPCOMING', label: 'Upcoming' },
            { id: 'Active', label: 'Active' },
            { id: 'Completed', label: 'Completed' },
            { id: 'Cancelled', label: 'Cancelled' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                statusFilter === tab.id
                  ? 'bg-[#0B132B] text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
            >
              Clear Date
            </button>
          )}
        </div>
      </div>

      {/* Bookings Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-bold text-slate-900">
          {isAdmin ? 'All Facility Bookings' : 'My Parking Bookings'} ({filtered.length})
        </h2>

        {filtered.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No bookings match your search or filter.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-semibold">Booking ID</th>
                  {isAdmin && <th className="py-2 pr-4 font-semibold">Driver</th>}
                  <th className="py-2 pr-4 font-semibold">Vehicle</th>
                  <th className="py-2 pr-4 font-semibold">Location &amp; Slot</th>
                  <th className="py-2 pr-4 font-semibold">Schedule</th>
                  <th className="py-2 pr-4 font-semibold">Fee</th>
                  <th className="py-2 pr-4 font-semibold">Status</th>
                  <th className="py-2 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 pr-4 font-mono font-bold text-slate-900">
                      {b.bookingCode}
                    </td>
                    {isAdmin && <td className="py-3 pr-4 text-slate-700">{b.ownerName}</td>}
                    <td className="py-3 pr-4">
                      <span className="font-mono font-semibold text-slate-800">
                        {b.vehiclePlate}
                      </span>
                      <span className="block text-[11px] text-slate-500">{b.vehicleType}</span>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="font-semibold text-slate-800">{b.locationName}</span>
                      <span className="block text-[11px] text-slate-500">Slot {b.slotNumber}</span>
                    </td>
                    <td className="py-3 pr-4 tabular-nums">
                      <span>{b.bookingDate}</span>
                      <span className="block text-[11px] text-slate-500">
                        {b.arrivalTime}
                        {b.endTime ? `–${b.endTime}` : ''} &middot; {b.durationHours} hrs
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-bold text-slate-900 tabular-nums">
                      {formatCurrency(b.totalAmount)}
                      {b.paymentStatus && (
                        <span className="block text-[10px] font-medium text-slate-500">
                          {b.paymentStatus}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      {isAdmin ? (
                        <select
                          disabled={busy}
                          value={b.status}
                          onChange={(e) =>
                            handleAdminStatusChange(b, e.target.value as BookingStatus)
                          }
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Confirmed">Confirmed</option>
                          <option value="Active">Active</option>
                          <option value="Completed">Completed</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      ) : (
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {b.status}
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setReceiptBooking(b)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Receipt className="h-3 w-3" /> Receipt
                        </button>
                        {(b.status === 'Confirmed' || b.status === 'Pending') && (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(b)}
                            className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                          >
                            <XCircle className="h-3 w-3" /> Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Receipt Modal */}
      {receiptBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-display text-base font-bold text-slate-900">
              Booking &amp; Simulated Payment Receipt
            </h3>
            <div className="mt-4 space-y-2 border-t border-b border-slate-100 py-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Booking ID</span>
                <span className="font-mono font-bold text-slate-900">
                  {receiptBooking.bookingCode}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Location &amp; Slot</span>
                <span className="font-semibold">
                  {receiptBooking.locationName} ({receiptBooking.slotNumber})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Vehicle</span>
                <span className="font-mono">{receiptBooking.vehiclePlate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Arrival &amp; Duration</span>
                <span className="tabular-nums">
                  {receiptBooking.bookingDate} {receiptBooking.arrivalTime}
                  {receiptBooking.endTime ? `–${receiptBooking.endTime}` : ''} (
                  {receiptBooking.durationHours} hrs)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Ref</span>
                <span className="font-mono">
                  {linkedReceiptPayment?.paymentReference || 'Pending'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Status</span>
                <span className="font-semibold">
                  {linkedReceiptPayment?.status || receiptBooking.paymentStatus || 'Simulated'}
                </span>
              </div>
              <div className="flex justify-between pt-1 text-sm font-bold text-slate-900">
                <span>Total Amount</span>
                <span className="tabular-nums">{formatCurrency(receiptBooking.totalAmount)}</span>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Print Receipt
              </button>
              <button
                type="button"
                onClick={() => setReceiptBooking(null)}
                className="rounded-lg bg-[#0B132B] px-4 py-2 text-xs font-semibold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Parking Booking"
        message={`Cancel reservation ${cancelTarget?.bookingCode} for slot ${cancelTarget?.slotNumber}? The slot will be released immediately and any Paid simulated charge will be marked Refunded.`}
        confirmLabel="Cancel Reservation"
        onCancel={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        busy={busy}
      />
    </div>
  );
}
