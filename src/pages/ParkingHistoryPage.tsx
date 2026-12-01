import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  Eye,
  History,
  Printer,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import {
  adminDeleteParkingHistory,
  downloadParkingHistoryReceipt,
  recordParkingHistoryIfMissing,
} from '../services/firestoreService';
import {
  Booking,
  ParkingHistoryRecord,
  ParkingLocation,
  PaymentRecord,
  TrackingRecord,
} from '../types';
import {
  formatCurrency,
  formatTimestamp,
  parseFirestoreErrorMessage,
} from '../utils/formatters';

interface ParkingHistoryPageProps {
  parkingHistory: ParkingHistoryRecord[];
  bookings: Booking[];
  payments: PaymentRecord[];
  locations: ParkingLocation[];
  trackingRecords: TrackingRecord[];
}

export function ParkingHistoryPage({
  parkingHistory,
  bookings,
  payments,
  locations,
  trackingRecords,
}: ParkingHistoryPageProps) {
  const { isAdmin } = useAuth();

  const [searchTerm, setSearchTerm] = useState('');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [selectedRecord, setSelectedRecord] = useState<ParkingHistoryRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ParkingHistoryRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const historyBookingIds = new Set(parkingHistory.map((h) => h.bookingId));
  const unsyncedCompletedBookings = bookings.filter(
    (b) => b.status === 'Completed' && !historyBookingIds.has(b.id)
  );

  const filteredHistory = parkingHistory.filter((h) => {
    if (locationFilter !== 'ALL' && h.locationId !== locationFilter) return false;
    if (paymentFilter !== 'ALL' && h.paymentStatus !== paymentFilter) return false;
    if (startDate && h.parkingDate < startDate) return false;
    if (endDate && h.parkingDate > endDate) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        h.bookingCode.toLowerCase().includes(q) ||
        h.vehiclePlate.toLowerCase().includes(q) ||
        h.locationName.toLowerCase().includes(q) ||
        h.slotNumber.toLowerCase().includes(q) ||
        h.ownerName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalCompletedSessions = parkingHistory.filter(
    (h) => h.parkingStatus === 'Completed'
  ).length;
  const totalExpenses = parkingHistory
    .filter((h) => h.paymentStatus === 'Paid')
    .reduce((sum, h) => sum + Number(h.totalAmount || 0), 0);
  const totalHours = parkingHistory.reduce((sum, h) => sum + Number(h.durationHours || 0), 0);

  async function handleSyncCompletedBookings() {
    if (unsyncedCompletedBookings.length === 0) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    let created = 0;
    try {
      for (const b of unsyncedCompletedBookings) {
        const linkedPayment = payments.find((p) => p.bookingId === b.id);
        const inserted = await recordParkingHistoryIfMissing(
          b,
          linkedPayment?.status || 'Paid',
          'Completed'
        );
        if (inserted) created += 1;
      }
      setFeedback(
        created > 0
          ? `Synced ${created} completed session(s) into your Firestore Parking History.`
          : 'All completed bookings are already recorded.'
      );
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    setError(null);
    try {
      await adminDeleteParkingHistory(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
          {feedback}
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Completed Sessions</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {totalCompletedSessions}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Stored in Firestore <code className="font-mono">parkingHistory</code>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Parking Expenses</span>
            <DollarSign className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(totalExpenses)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Paid completed sessions</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Parked Duration</span>
            <Clock className="h-4 w-4 text-[#0B132B]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {totalHours.toFixed(1)} hrs
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Across {parkingHistory.length} records</p>
        </div>
      </div>

      {/* Sync Banner if any legacy completed bookings are not yet in parkingHistory */}
      {unsyncedCompletedBookings.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs text-emerald-900">
            <span className="font-bold">{unsyncedCompletedBookings.length} completed booking(s)</span>{' '}
            were completed before Parking History ledger tracking was enabled.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={handleSyncCompletedBookings}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B132B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {busy ? 'Syncing...' : 'Sync Completed Sessions'}
          </button>
        </div>
      )}

      {/* Search & Multi-Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <History className="h-4 w-4 text-emerald-600" />
            <span>Completed Parking History</span>
          </div>
          {(startDate || endDate || locationFilter !== 'ALL' || paymentFilter !== 'ALL' || searchTerm) && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setLocationFilter('ALL');
                setPaymentFilter('ALL');
                setStartDate('');
                setEndDate('');
              }}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Reset Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search booking code, vehicle plate, or slot..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">All Locations</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">All Payment Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Pending</option>
            <option value="Refunded">Refunded</option>
            <option value="Failed">Failed</option>
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="From date"
              title="From date"
              className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="To date"
              title="To date"
              className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* History Ledger Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">
          Session Ledger ({filteredHistory.length})
        </h3>

        {filteredHistory.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500">
            No completed parking history records match your current filters. Completed bookings
            appear here automatically.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-semibold">Booking Code</th>
                  {isAdmin && <th className="py-2 pr-4 font-semibold">Driver</th>}
                  <th className="py-2 pr-4 font-semibold">Vehicle</th>
                  <th className="py-2 pr-4 font-semibold">Location &amp; Slot</th>
                  <th className="py-2 pr-4 font-semibold">Date &amp; Window</th>
                  <th className="py-2 pr-4 font-semibold">Duration</th>
                  <th className="py-2 pr-4 font-semibold">Amount</th>
                  <th className="py-2 pr-4 font-semibold">Payment</th>
                  <th className="py-2 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2.5 pr-4 font-mono font-bold text-slate-900">
                      {h.bookingCode}
                    </td>
                    {isAdmin && <td className="py-2.5 pr-4 text-slate-700">{h.ownerName}</td>}
                    <td className="py-2.5 pr-4">
                      <span className="font-mono font-semibold text-slate-900">
                        {h.vehiclePlate}
                      </span>
                      <span className="block text-[11px] text-slate-500">{h.vehicleType}</span>
                    </td>
                    <td className="py-2.5 pr-4">
                      <span className="font-semibold text-slate-800">{h.locationName}</span>
                      <span className="block text-[11px] text-slate-500">Slot {h.slotNumber}</span>
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums">
                      <span>{h.parkingDate}</span>
                      <span className="block text-[11px] text-slate-500">
                        {h.entryTime} &rarr; {h.exitTime}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums">{h.durationHours} hrs</td>
                    <td className="py-2.5 pr-4 font-bold text-slate-900 tabular-nums">
                      {formatCurrency(h.totalAmount)}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          h.paymentStatus === 'Paid'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : h.paymentStatus === 'Refunded'
                            ? 'border-amber-200 bg-amber-50 text-amber-700'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {h.paymentStatus}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedRecord(h)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3 w-3" /> Details
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadParkingHistoryReceipt(h)}
                          className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          <Download className="h-3 w-3" /> Receipt
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(h)}
                            className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
                            aria-label="Delete history record"
                          >
                            <Trash2 className="h-3 w-3" />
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

      {/* Recent Telemetry Logs */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">
          Recent Simulated GPS Check-In / Exit Logs ({trackingRecords.length})
        </h3>
        {trackingRecords.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No vehicle telemetry history logged yet.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {trackingRecords.slice(0, 10).map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-slate-900">
                    {t.registrationNumber}
                  </span>{' '}
                  &middot; {t.locationName} ({t.parkingStatus})
                </div>
                <span className="text-slate-500">{formatTimestamp(t.recordedAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Session Details & Receipt Modal */}
      {selectedRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-display text-base font-bold text-slate-900">
              Parking Session Receipt &amp; Summary
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              History ID: <span className="font-mono">{selectedRecord.historyId}</span>
            </p>

            <div className="mt-4 space-y-2 border-t border-b border-slate-100 py-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Booking Code</span>
                <span className="font-mono font-bold text-slate-900">
                  {selectedRecord.bookingCode}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Driver</span>
                <span className="font-semibold text-slate-800">{selectedRecord.ownerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Vehicle</span>
                <span className="font-mono">
                  {selectedRecord.vehiclePlate} ({selectedRecord.vehicleType})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Facility &amp; Slot</span>
                <span className="font-semibold">
                  {selectedRecord.locationName} ({selectedRecord.slotNumber})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date &amp; Time</span>
                <span className="tabular-nums">
                  {selectedRecord.parkingDate} &middot; {selectedRecord.entryTime} &rarr;{' '}
                  {selectedRecord.exitTime}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Duration</span>
                <span className="tabular-nums">{selectedRecord.durationHours} hours</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Parking Status</span>
                <span className="font-semibold">{selectedRecord.parkingStatus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Status</span>
                <span className="font-semibold text-emerald-700">
                  {selectedRecord.paymentStatus}
                </span>
              </div>
              <div className="flex justify-between pt-2 text-sm font-bold text-slate-900">
                <span>Total Paid</span>
                <span className="tabular-nums">{formatCurrency(selectedRecord.totalAmount)}</span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => downloadParkingHistoryReceipt(selectedRecord)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <Download className="h-3.5 w-3.5" /> Download
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="rounded-lg bg-[#0B132B] px-4 py-2 text-xs font-semibold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Parking History Record"
        message={`Delete history entry ${deleteTarget?.bookingCode} (${deleteTarget?.vehiclePlate})? This action cannot be undone.`}
        confirmLabel="Delete Record"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        busy={busy}
      />
    </div>
  );
}
