import { Bell, CalendarCheck, Car, Clock, CreditCard, Navigation, ParkingSquare, Ticket } from 'lucide-react';
import { AiAssistantPanel } from '../components/AiAssistantPanel';
import { SlotBadge } from '../components/SlotBadge';
import { useAuth } from '../context/AuthContext';
import {
  AlertItem,
  AppPageId,
  Booking,
  NotificationItem,
  ParkingHistoryRecord,
  ParkingLocation,
  ParkingSlot,
  PaymentRecord,
  TrackingRecord,
  Vehicle,
} from '../types';
import { formatCurrency, formatTimestamp } from '../utils/formatters';

interface UserDashboardPageProps {
  locations: ParkingLocation[];
  slots: ParkingSlot[];
  vehicles: Vehicle[];
  bookings: Booking[];
  parkingHistory: ParkingHistoryRecord[];
  payments: PaymentRecord[];
  trackingRecords: TrackingRecord[];
  notifications: NotificationItem[];
  alerts: AlertItem[];
  onNavigate: (page: AppPageId, preselectSlotId?: string) => void;
}

export function UserDashboardPage({
  locations,
  slots,
  vehicles,
  bookings,
  parkingHistory,
  payments,
  trackingRecords,
  notifications,
  alerts,
  onNavigate,
}: UserDashboardPageProps) {
  const { appUser } = useAuth();

  const myUid = appUser?.uid || '';
  const myVehicles = vehicles.filter((v) => v.userId === myUid);
  const myBookings = bookings.filter((b) => b.userId === myUid);
  const myHistory = parkingHistory.filter((h) => h.userId === myUid);
  const myPayments = payments.filter((p) => p.userId === myUid);
  const myTracking = trackingRecords.filter((t) => t.userId === myUid);
  const totalPaid = myPayments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const availableSlots = slots.filter((s) => s.status === 'Available').length;
  const bookedSlots = slots.filter((s) => s.status !== 'Available').length;
  const activeSessions = myBookings.filter(
    (b) => b.status === 'Confirmed' || b.status === 'Active' || b.status === 'Pending'
  );
  const pastHistoryCount =
    myHistory.length > 0
      ? myHistory.length
      : myBookings.filter((b) => b.status === 'Completed' || b.status === 'Cancelled').length;
  const recentAlerts = alerts.length > 0 ? alerts : notifications;

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Action */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#0B132B] p-6 text-white">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            Driver Control Panel
          </p>
          <h2 className="mt-1 font-display text-xl font-bold">
            Welcome back, {appUser?.fullName || 'Driver'}
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Monitor live bays, manage your registered vehicles, and book with zero double-booking
            conflicts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('book-parking')}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-bold text-[#0B132B] hover:bg-emerald-400"
          >
            <Ticket className="h-4 w-4" />
            Quick Book Slot
          </button>
          <button
            type="button"
            onClick={() => onNavigate('vehicle-management')}
            className="rounded-lg border border-slate-600 px-4 py-2.5 text-xs font-semibold text-white hover:border-slate-400"
          >
            Manage Vehicles
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Available Parking Slots</span>
            <ParkingSquare className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {availableSlots}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {bookedSlots} booked or occupied across {locations.length} decks
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>My Registered Vehicles</span>
            <Car className="h-4 w-4 text-[#0B132B]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {myVehicles.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Ready for instant reservation</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Active Parking Sessions</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {activeSessions.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Confirmed or currently parked</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total My Bookings</span>
            <CalendarCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {myBookings.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {pastHistoryCount} completed sessions logged
          </p>
        </div>
      </div>

      {/* Payment & Vehicle Tracking Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onNavigate('payment-management')}
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-emerald-500"
        >
          <div>
            <p className="text-xs font-semibold text-slate-500">My Payment History</p>
            <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">
              {formatCurrency(totalPaid)} Paid &middot; {myPayments.length} receipts
            </p>
          </div>
          <CreditCard className="h-5 w-5 text-emerald-600" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('vehicle-tracking')}
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-emerald-500"
        >
          <div>
            <p className="text-xs font-semibold text-slate-500">My Vehicle Tracking Records</p>
            <p className="mt-1 font-display text-lg font-bold text-slate-900 tabular-nums">
              {myTracking.length} simulated GPS logs
            </p>
          </div>
          <Navigation className="h-5 w-5 text-[#0B132B]" />
        </button>
      </div>

      {/* Recent Bookings + Notifications */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">Recent Bookings</h3>
            <button
              type="button"
              onClick={() => onNavigate('my-bookings')}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              View All Bookings
            </button>
          </div>
          {myBookings.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No bookings yet. Register a vehicle and click Quick Book Slot to make your first
              reservation.
            </div>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {myBookings.slice(0, 5).map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      <span className="font-mono">{b.bookingCode}</span> &middot; Slot {b.slotNumber}{' '}
                      ({b.locationName})
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {b.vehiclePlate} &middot; {b.bookingDate} at {b.arrivalTime} ({b.durationHours}{' '}
                      hrs)
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {b.status}
                    </span>
                    <p className="mt-1 text-xs font-bold text-slate-900 tabular-nums">
                      {formatCurrency(b.totalAmount)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900">Recent Alerts</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('user-profile')}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              All Alerts
            </button>
          </div>

          {recentAlerts.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No alerts yet. Booking and cancellation confirmations appear here automatically.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {recentAlerts.slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  className={`rounded-lg border p-3 text-xs ${
                    n.isRead
                      ? 'border-slate-200 bg-white'
                      : 'border-emerald-200 bg-emerald-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{n.title}</span>
                    <span className="text-[10px] text-slate-500">
                      {formatTimestamp(n.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Quick-Book Slots Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Quick-Select Available Slots</h3>
            <p className="text-xs text-slate-500">Click any open bay to jump straight to booking</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('slot-management')}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            All Slots
          </button>
        </div>

        {slots.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No parking slots available yet. Ask an administrator to add or seed parking decks.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {slots.slice(0, 10).map((slot) => (
              <button
                key={slot.id}
                type="button"
                disabled={slot.status === 'Maintenance'}
                onClick={() => onNavigate('book-parking', slot.id)}
                className={`rounded-lg border p-3 text-left transition ${
                  slot.status !== 'Maintenance'
                    ? 'border-slate-200 bg-white hover:border-emerald-500'
                    : 'cursor-not-allowed border-slate-100 bg-slate-50 opacity-70'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-xs font-bold text-slate-900">
                    {slot.slotNumber}
                  </span>
                  <SlotBadge status={slot.status} />
                </div>
                <p className="mt-1.5 truncate text-[11px] text-slate-600">{slot.locationName}</p>
                <p className="mt-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums">
                  {formatCurrency(slot.pricePerHour)}/hr &middot; {slot.vehicleType}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Gemini AI Recommendation & Assistant */}
      <AiAssistantPanel
        locations={locations}
        slots={slots}
        userSummary={`Driver ${appUser?.fullName || ''}, ${myVehicles.length} vehicles registered, ${activeSessions.length} active bookings.`}
      />
    </div>
  );
}
