import { FormEvent, useState } from 'react';
import { Clock, Database, MapPin, Pencil, Plus, Power, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TrackingMap } from '../components/TrackingMap';
import { useAuth } from '../context/AuthContext';
import {
  createParkingLocation,
  deleteParkingLocation,
  seedDemoFacilityData,
  toggleParkingLocationStatus,
  updateParkingLocation,
} from '../services/parkingService';
import { LocationStatus, ParkingLocation, ParkingSlot, VehicleType } from '../types';
import { ALL_VEHICLE_TYPES, getLocationOperatingWindow, getLocationSupportedVehicleTypes } from '../utils/availability';
import { formatCurrency, parseFirestoreErrorMessage } from '../utils/formatters';

interface ParkingLocationsPageProps {
  locations: ParkingLocation[];
  slots: ParkingSlot[];
}

export function ParkingLocationsPage({ locations, slots }: ParkingLocationsPageProps) {
  const { isAdmin } = useAuth();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [editing, setEditing] = useState<ParkingLocation | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Islamabad');
  const [latitude, setLatitude] = useState('33.6844');
  const [longitude, setLongitude] = useState('73.0479');
  const [hourlyRate, setHourlyRate] = useState('4.00');
  const [totalCapacity, setTotalCapacity] = useState('100');
  const [openingTime, setOpeningTime] = useState('06:00');
  const [closingTime, setClosingTime] = useState('23:00');
  const [supportedVehicleTypes, setSupportedVehicleTypes] =
    useState<VehicleType[]>(ALL_VEHICLE_TYPES);
  const [status, setStatus] = useState<LocationStatus>('open');
  const [busy, setBusy] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ParkingLocation | null>(null);

  const hasDemoLocations = locations.some((l) => l.id.startsWith('demo-loc-'));

  const filteredLocations = locations.filter((loc) => {
    if (statusFilter !== 'ALL' && loc.status !== statusFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.address.toLowerCase().includes(q) ||
        (loc.city || '').toLowerCase().includes(q) ||
        loc.code.toLowerCase().includes(q)
      );
    }
    return true;
  });

  function startEdit(loc: ParkingLocation) {
    const win = getLocationOperatingWindow(loc);
    setEditing(loc);
    setCode(loc.code);
    setName(loc.name);
    setAddress(loc.address);
    setCity(loc.city || 'Islamabad');
    setLatitude(String(loc.latitude));
    setLongitude(String(loc.longitude));
    setHourlyRate(String(loc.hourlyRate));
    setTotalCapacity(String(loc.totalCapacity));
    setOpeningTime(win.openingTime);
    setClosingTime(win.closingTime);
    setSupportedVehicleTypes(getLocationSupportedVehicleTypes(loc));
    setStatus(loc.status);
    setError(null);
    setSuccess(null);
  }

  function resetForm() {
    setEditing(null);
    setCode('');
    setName('');
    setAddress('');
    setCity('Islamabad');
    setLatitude('33.6844');
    setLongitude('73.0479');
    setHourlyRate('4.00');
    setTotalCapacity('100');
    setOpeningTime('06:00');
    setClosingTime('23:00');
    setSupportedVehicleTypes(ALL_VEHICLE_TYPES);
    setStatus('open');
  }

  function toggleVehicleType(vType: VehicleType) {
    setSupportedVehicleTypes((prev) => {
      if (prev.includes(vType)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== vType);
      }
      return [...prev, vType];
    });
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const payload = {
        code,
        name,
        address,
        city,
        latitude: Number(latitude),
        longitude: Number(longitude),
        hourlyRate: Number(hourlyRate),
        totalCapacity: Number(totalCapacity),
        openingTime,
        closingTime,
        supportedVehicleTypes,
        status,
      };
      if (editing) {
        await updateParkingLocation(editing.id, payload);
        setSuccess(`Updated parking location "${name}".`);
      } else {
        await createParkingLocation(payload);
        setSuccess(`Added parking location "${name}".`);
      }
      resetForm();
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleStatus(loc: ParkingLocation) {
    const nextStatus: LocationStatus = loc.status === 'open' ? 'closed' : 'open';
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await toggleParkingLocationStatus(loc.id, loc.name, nextStatus);
      setSuccess(`Set "${loc.name}" status to ${nextStatus}.`);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSeedDemo() {
    setSeeding(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await seedDemoFacilityData();
      const total =
        res.locationsCreated +
        res.slotsCreated +
        res.vehiclesCreated +
        res.bookingsCreated +
        res.paymentsCreated;
      if (total === 0) {
        setSuccess('DEMO DATA locations, slots, vehicles, and bookings already exist in Firestore.');
      } else {
        setSuccess(
          `Seeded ${res.locationsCreated} locations, ${res.slotsCreated} slots, ${res.vehiclesCreated} vehicles, and ${res.bookingsCreated} bookings (DEMO DATA).`
        );
      }
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await deleteParkingLocation(deleteTarget.id);
      setSuccess(`Deleted parking location "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <TrackingMap locations={filteredLocations} slots={slots} heightClass="h-80" />

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
          {success}
        </div>
      )}

      {isAdmin && !hasDemoLocations && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="text-xs text-emerald-950">
            <p className="font-bold">Demonstration Facilities (DEMO DATA)</p>
            <p className="mt-0.5 text-emerald-800">
              Need instant sample locations for SmartPark Main Campus, City Center, and Mall Parking
              with Car, Bike, EV, and Other slots?
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedDemo}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B132B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Database className="h-3.5 w-3.5 text-emerald-400" />
            {seeding ? 'Seeding DEMO DATA...' : 'Seed Demo Data'}
          </button>
        </div>
      )}

      {isAdmin && (
        <form onSubmit={handleSave} className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              {editing ? `Edit Facility: ${editing.name}` : 'Add Parking Location'}
            </h2>
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Location Code</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={24}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="SMC-01"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Facility Name</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="SmartPark Main Campus"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Address</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={200}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="100 University Blvd"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">City</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Islamabad"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Latitude</label>
              <input
                type="number"
                step="0.0001"
                min="-90"
                max="90"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Longitude</label>
              <input
                type="number"
                step="0.0001"
                min="-180"
                max="180"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Hourly Rate ($)</label>
              <input
                type="number"
                step="0.25"
                min="0"
                max="500"
                required
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Capacity</label>
                <input
                  type="number"
                  min="1"
                  max="10000"
                  required
                  value={totalCapacity}
                  onChange={(e) => setTotalCapacity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as LocationStatus)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                >
                  <option value="open">open</option>
                  <option value="maintenance">maintenance</option>
                  <option value="closed">closed</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Opening Time</label>
              <input
                type="time"
                required
                value={openingTime}
                onChange={(e) => setOpeningTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Closing Time</label>
              <input
                type="time"
                required
                value={closingTime}
                onChange={(e) => setClosingTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Supported Vehicle Types
              </label>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {ALL_VEHICLE_TYPES.map((vt) => (
                  <label
                    key={vt}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={supportedVehicleTypes.includes(vt)}
                      onChange={() => toggleVehicleType(vt)}
                    />
                    {vt}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B132B] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            {busy ? 'Saving...' : editing ? 'Update Location' : 'Add Parking Location'}
          </button>
        </form>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by facility name, code, address, or city..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
        >
          <option value="ALL">All Facility Statuses</option>
          <option value="open">Open</option>
          <option value="maintenance">Maintenance</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {/* Location Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredLocations.length === 0 ? (
          <div className="col-span-full rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            No parking locations match your search or filter.
          </div>
        ) : (
          filteredLocations.map((loc) => {
            const locSlots = slots.filter((s) => s.locationId === loc.id);
            const openSlots = locSlots.filter((s) => s.status !== 'Maintenance').length;
            const win = getLocationOperatingWindow(loc);
            const supported = getLocationSupportedVehicleTypes(loc);
            return (
              <div key={loc.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-bold text-emerald-700">
                      {loc.code}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">{loc.name}</h3>
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                      loc.status === 'open'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {loc.status}
                  </span>
                </div>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>
                    {loc.address}
                    {loc.city ? ` · ${loc.city}` : ''}
                  </span>
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Clock className="h-3 w-3 shrink-0 text-slate-400" />
                  <span>
                    {win.is24Hours ? 'Open 24 Hours' : `${win.openingTime} – ${win.closingTime}`}
                    {' · '}
                    {supported.join(', ')}
                  </span>
                </p>
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-center">
                  <div>
                    <p className="text-[10px] text-slate-500">Rate</p>
                    <p className="text-xs font-bold text-slate-900 tabular-nums">
                      {formatCurrency(loc.hourlyRate)}/hr
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Bookable Bays</p>
                    <p className="text-xs font-bold text-emerald-700 tabular-nums">
                      {openSlots}/{locSlots.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Deck Cap</p>
                    <p className="text-xs font-bold text-slate-900 tabular-nums">
                      {loc.totalCapacity}
                    </p>
                  </div>
                </div>

                {isAdmin && (
                  <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleStatus(loc)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Power className="h-3 w-3" />
                      {loc.status === 'open' ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(loc)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(loc)}
                      className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Parking Location"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Existing slots linked to this location should be reassigned or removed.`}
        confirmLabel="Delete Location"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        busy={busy}
      />
    </div>
  );
}
