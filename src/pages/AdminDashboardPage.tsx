import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  AreaChart,
  Area,
} from 'recharts';
import {
  CalendarCheck,
  Car,
  Database,
  DollarSign,
  MapPin,
  ParkingSquare,
  Users,
} from 'lucide-react';
import { seedDemoFacilityData } from '../services/firestoreService';
import {
  AdminLog,
  AppUser,
  Booking,
  ParkingHistoryRecord,
  ParkingLocation,
  ParkingSlot,
  PaymentRecord,
  Vehicle,
} from '../types';
import { formatCurrency, formatTimestamp, parseFirestoreErrorMessage, timestampToDateKey } from '../utils/formatters';

interface AdminDashboardPageProps {
  users: AppUser[];
  vehicles: Vehicle[];
  locations: ParkingLocation[];
  slots: ParkingSlot[];
  bookings: Booking[];
  parkingHistory: ParkingHistoryRecord[];
  payments: PaymentRecord[];
  adminLogs: AdminLog[];
  dataLoading?: boolean;
}

export function AdminDashboardPage({
  users,
  vehicles,
  locations,
  slots,
  bookings,
  parkingHistory,
  payments,
  adminLogs,
  dataLoading = false,
}: AdminDashboardPageProps) {
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);
  const [seedError, setSeedError] = useState<string | null>(null);

  const availableSlots = slots.filter((s) => s.status === 'Available').length;
  const occupiedSlots = slots.filter((s) => s.status === 'Occupied').length;
  const reservedSlots = slots.filter((s) => s.status === 'Reserved').length;
  const maintenanceSlots = slots.filter((s) => s.status === 'Maintenance').length;
  const activeBookings = bookings.filter((b) => b.status === 'Active' || b.status === 'Confirmed').length;
  const completedBookingsCount =
    parkingHistory.length > 0
      ? parkingHistory.length
      : bookings.filter((b) => b.status === 'Completed').length;
  const totalRevenue = payments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  // Chart 1: Daily parking bookings
  const bookingsByDayMap = new Map<string, number>();
  bookings.forEach((b) => {
    const key = b.bookingDate || timestampToDateKey(b.createdAt);
    bookingsByDayMap.set(key, (bookingsByDayMap.get(key) || 0) + 1);
  });
  const dailyBookingData = Array.from(bookingsByDayMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-7)
    .map(([date, count]) => ({ date, bookings: count }));

  // Chart 2: Monthly revenue
  const revenueByMonthMap = new Map<string, number>();
  payments
    .filter((p) => p.status === 'Paid')
    .forEach((p) => {
      const month = timestampToDateKey(p.createdAt).slice(0, 7);
      revenueByMonthMap.set(month, (revenueByMonthMap.get(month) || 0) + Number(p.amount || 0));
    });
  const monthlyRevenueData = Array.from(revenueByMonthMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, revenue]) => ({ month, revenue: Number(revenue.toFixed(2)) }));

  // Chart 3: Available vs Occupied vs Reserved vs Maintenance slots
  const slotStatusData = [
    { name: 'Available', value: availableSlots, color: '#10B981' },
    { name: 'Occupied', value: occupiedSlots, color: '#EF4444' },
    { name: 'Reserved', value: reservedSlots, color: '#F59E0B' },
    { name: 'Maintenance', value: maintenanceSlots, color: '#64748B' },
  ].filter((d) => d.value > 0);

  // Chart 4: User registration statistics
  const usersByDateMap = new Map<string, number>();
  users.forEach((u) => {
    const day = timestampToDateKey(u.createdAt);
    usersByDateMap.set(day, (usersByDateMap.get(day) || 0) + 1);
  });
  const userGrowthData = Array.from(usersByDateMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, count]) => ({ date, users: count }));

  // Chart 5: Monthly bookings count
  const bookingsByMonthMap = new Map<string, number>();
  bookings.forEach((b) => {
    const month = (b.bookingDate || timestampToDateKey(b.createdAt)).slice(0, 7);
    bookingsByMonthMap.set(month, (bookingsByMonthMap.get(month) || 0) + 1);
  });
  const monthlyBookingsData = Array.from(bookingsByMonthMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, count]) => ({ month, count }));

  // Chart 6: Vehicle Categories
  const vehicleCategoryMap = new Map<string, number>();
  vehicles.forEach((v) => {
    vehicleCategoryMap.set(v.vehicleType, (vehicleCategoryMap.get(v.vehicleType) || 0) + 1);
  });
  const vehicleCategoryData = Array.from(vehicleCategoryMap.entries()).map(([type, count]) => ({
    type,
    count,
  }));

  const hasDemoLocations = locations.some((l) => l.id.startsWith('demo-loc-'));
  const hasZeroDashboardMetrics =
    locations.length === 0 ||
    !hasDemoLocations ||
    vehicles.length === 0 ||
    bookings.length === 0 ||
    payments.length === 0 ||
    occupiedSlots === 0 ||
    reservedSlots === 0 ||
    completedBookingsCount === 0;

  async function handleSeedData(autoTriggered = false) {
    setSeeding(true);
    setSeedMessage(null);
    setSeedError(null);
    try {
      const res = await seedDemoFacilityData();
      const total =
        res.locationsCreated +
        res.slotsCreated +
        res.vehiclesCreated +
        res.bookingsCreated +
        res.paymentsCreated;
      if (total === 0) {
        if (!autoTriggered) {
          setSeedMessage('All DEMO DATA facilities, vehicles, bookings, and payments are already loaded.');
        }
      } else {
        setSeedMessage(
          `Populated ${res.locationsCreated} locations, ${res.slotsCreated} slots, ${res.vehiclesCreated} vehicles, ${res.bookingsCreated} bookings, and ${res.paymentsCreated} simulated payments.`
        );
      }
    } catch (err) {
      setSeedError(parseFirestoreErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  }

  useEffect(() => {
    if (dataLoading || !hasZeroDashboardMetrics) return;
    try {
      if (sessionStorage.getItem('smartpark_demo_dashboard_autoseed_v2')) return;
      sessionStorage.setItem('smartpark_demo_dashboard_autoseed_v2', '1');
    } catch {
      // Proceed if sessionStorage is unavailable
    }
    void handleSeedData(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataLoading, hasZeroDashboardMetrics]);

  return (
    <div className="space-y-6">
      {/* Seed / Fill Demo Data Banner whenever core dashboard stats are still 0 */}
      {hasZeroDashboardMetrics && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div>
            <h2 className="text-sm font-bold text-emerald-950">
              Populate Complete Admin Dashboard Metrics (DEMO DATA)
            </h2>
            <p className="mt-0.5 text-xs text-emerald-800">
              Fill all remaining zero metrics (occupied &amp; reserved slots, vehicles, bookings,
              completed sessions, simulated revenue, and analytics charts) with realistic Firestore
              demo records.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={() => handleSeedData(false)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B132B] px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Database className="h-4 w-4 text-emerald-400" />
            {seeding ? 'Populating Dashboard...' : 'Fill Demo Dashboard Data'}
          </button>
        </div>
      )}

      {seedMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
          {seedMessage}
        </div>
      )}
      {seedError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {seedError}
        </div>
      )}

      {/* 8 Required KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-4 xl:grid-cols-8">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Users</span>
            <Users className="h-4 w-4 text-[#0B132B]" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-slate-900 tabular-nums">
            {users.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Vehicles</span>
            <Car className="h-4 w-4 text-[#0B132B]" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-slate-900 tabular-nums">
            {vehicles.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Locations</span>
            <MapPin className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-slate-900 tabular-nums">
            {locations.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Total Slots</span>
            <ParkingSquare className="h-4 w-4 text-[#0B132B]" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-slate-900 tabular-nums">
            {slots.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Available</span>
            <ParkingSquare className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-emerald-700 tabular-nums">
            {availableSlots}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Occupied</span>
            <ParkingSquare className="h-4 w-4 text-red-600" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-red-700 tabular-nums">
            {occupiedSlots}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Bookings</span>
            <CalendarCheck className="h-4 w-4 text-[#0B132B]" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-slate-900 tabular-nums">
            {bookings.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>Sim. Revenue</span>
            <DollarSign className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-display text-xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(totalRevenue)}
          </p>
        </div>
      </div>

      {/* Secondary Slot & Session Breakdown Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs">
          <span className="text-slate-500">Reserved Slots</span>
          <p className="mt-0.5 font-display text-lg font-bold text-amber-700 tabular-nums">
            {reservedSlots}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs">
          <span className="text-slate-500">Maintenance Bays</span>
          <p className="mt-0.5 font-display text-lg font-bold text-slate-700 tabular-nums">
            {maintenanceSlots}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs">
          <span className="text-slate-500">Active / Confirmed</span>
          <p className="mt-0.5 font-display text-lg font-bold text-[#0B132B] tabular-nums">
            {activeBookings}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs">
          <span className="text-slate-500">Completed Sessions</span>
          <p className="mt-0.5 font-display text-lg font-bold text-emerald-700 tabular-nums">
            {completedBookingsCount}
          </p>
        </div>
      </div>

      {/* Recharts Analytics Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Daily Parking Bookings */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">Daily Parking Bookings</h3>
          <p className="text-xs text-slate-500">Reservations grouped by booking date</p>
          <div className="mt-4 h-60 w-full min-w-0">
            {dailyBookingData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No bookings recorded yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={240} minWidth={0}>
                <BarChart data={dailyBookingData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="bookings" fill="#0B132B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Monthly Revenue */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">Monthly Simulated Revenue</h3>
          <p className="text-xs text-slate-500">Paid booking transactions by month</p>
          <div className="mt-4 h-60 w-full min-w-0">
            {monthlyRevenueData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No paid transactions recorded yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={240} minWidth={0}>
                <AreaChart data={monthlyRevenueData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#10B981"
                    fill="#10B981"
                    fillOpacity={0.2}
                    dot={{ r: 4, fill: '#10B981' }}
                    activeDot={{ r: 6 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Available vs Occupied Slots */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">Slot Availability Distribution</h3>
          <p className="text-xs text-slate-500">Current distribution across {slots.length} bays</p>
          <div className="mt-4 h-60 w-full min-w-0">
            {slotStatusData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No slots configured yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={240} minWidth={0}>
                <PieChart>
                  <Pie
                    data={slotStatusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {slotStatusData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* User Registration Statistics */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">User Registration Statistics</h3>
          <p className="text-xs text-slate-500">New accounts registered by date</p>
          <div className="mt-4 h-60 w-full min-w-0">
            {userGrowthData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No user registration records yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={240} minWidth={0}>
                <BarChart data={userGrowthData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="users" fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Monthly Bookings */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">Monthly Bookings Volume</h3>
          <p className="text-xs text-slate-500">Total bookings grouped by month</p>
          <div className="mt-4 h-60 w-full min-w-0">
            {monthlyBookingsData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No monthly booking records yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={240} minWidth={0}>
                <BarChart data={monthlyBookingsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0B132B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Vehicle Categories */}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">Registered Vehicle Categories</h3>
          <p className="text-xs text-slate-500">Breakdown by Car, Bike, EV, and Other</p>
          <div className="mt-4 h-60 w-full min-w-0">
            {vehicleCategoryData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No vehicles registered yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={240} minWidth={0}>
                <BarChart data={vehicleCategoryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="type" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Recent Activities */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">Recent System Activities</h3>
        <p className="text-xs text-slate-500">Latest bookings &amp; payment logs across all drivers</p>
        {bookings.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">No activity recorded yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-semibold">Booking ID</th>
                  <th className="py-2 pr-4 font-semibold">Driver</th>
                  <th className="py-2 pr-4 font-semibold">Vehicle</th>
                  <th className="py-2 pr-4 font-semibold">Facility &amp; Slot</th>
                  <th className="py-2 pr-4 font-semibold">Amount</th>
                  <th className="py-2 pr-4 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.slice(0, 8).map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900">
                      {b.bookingCode}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700">{b.ownerName}</td>
                    <td className="py-2.5 pr-4 font-mono text-slate-700">{b.vehiclePlate}</td>
                    <td className="py-2.5 pr-4 text-slate-700">
                      {b.locationName} ({b.slotNumber})
                    </td>
                    <td className="py-2.5 pr-4 font-semibold tabular-nums">
                      {formatCurrency(b.totalAmount)}
                    </td>
                    <td className="py-2.5 pr-4">{b.status}</td>
                    <td className="py-2.5 text-slate-500">{formatTimestamp(b.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Immutable Admin Audit Trail */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">
          Admin Audit Logs ({adminLogs.length})
        </h3>
        <p className="text-xs text-slate-500">
          Immutable administrative action trail stored in Firestore
        </p>
        {adminLogs.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No administrative mutations logged yet.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {adminLogs.slice(0, 6).map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-slate-900">{log.action}</span>{' '}
                  &middot; <span className="text-slate-700">{log.details}</span>
                </div>
                <span className="text-[11px] text-slate-500">
                  {log.adminEmail} &middot; {formatTimestamp(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
