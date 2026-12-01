import { FormEvent, useEffect, useState } from 'react';
import { Database, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SlotBadge } from '../components/SlotBadge';
import { useAuth } from '../context/AuthContext';
import {
  createParkingSlot,
  deleteParkingSlot,
  seedDemoFacilityData,
  updateParkingSlot,
} from '../services/firestoreService';
import {
  AppPageId,
  ParkingLocation,
  ParkingSlot,
  SlotStatus,
  VehicleType,
} from '../types';
import { formatCurrency, parseFirestoreErrorMessage } from '../utils/formatters';

interface SlotManagementPageProps {
  locations: ParkingLocation[];
  slots: ParkingSlot[];
  onNavigate: (page: AppPageId, preselectSlotId?: string) => void;
}

export function SlotManagementPage({
  locations,
  slots,
  onNavigate,
}: SlotManagementPageProps) {
  const { isAdmin } = useAuth();

  const [searchTerm, setSearchTerm] = useState('');
  const [filterLocation, setFilterLocation] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterVehicleType, setFilterVehicleType] = useState('ALL');

  const [editing, setEditing] = useState<ParkingSlot | null>(null);
  const [locationId, setLocationId] = useState(locations[0]?.id || '');
  const [slotNumber, setSlotNumber] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('Car');
  const [pricePerHour, setPricePerHour] = useState('4.00');
  const [floorLevel, setFloorLevel] = useState('Level 1');
  const [section, setSection] = useState('');
  const [status, setStatus] = useState<SlotStatus>('Available');

  const [busy, setBusy] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ParkingSlot | null>(null);

  const hasDemoSlots = slots.some((s) => s.id.startsWith('demo-slot-'));

  useEffect(() => {
    if (!editing && (!locationId || !locations.some((l) => l.id === locationId)) && locations[0]) {
      setLocationId(locations[0].id);
      setPricePerHour(String(locations[0].hourlyRate));
    }
  }, [locations, locationId, editing]);

  const filteredSlots = slots.filter((s) => {
    if (filterLocation !== 'ALL' && s.locationId !== filterLocation) return false;
    if (filterStatus !== 'ALL' && s.status !== filterStatus) return false;
    if (filterVehicleType !== 'ALL' && s.vehicleType !== filterVehicleType) return false;
    if (
      searchTerm.trim() &&
      !s.slotNumber.toLowerCase().includes(searchTerm.toLowerCase()) &&
      !s.locationName.toLowerCase().includes(searchTerm.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  function startEdit(slot: ParkingSlot) {
    setEditing(slot);
    setLocationId(slot.locationId);
    setSlotNumber(slot.slotNumber);
    setVehicleType(slot.vehicleType);
    setPricePerHour(String(slot.pricePerHour));
    setFloorLevel(slot.floorLevel);
    setSection(slot.section || '');
    setStatus(slot.status);
    setError(null);
    setSuccess(null);
  }

  function resetForm() {
    setEditing(null);
    setLocationId(locations[0]?.id || '');
    setSlotNumber('');
    setVehicleType('Car');
    setPricePerHour(locations[0] ? String(locations[0].hourlyRate) : '4.00');
    setFloorLevel('Level 1');
    setSection('');
    setStatus('Available');
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const chosenLoc = locations.find((l) => l.id === (locationId || locations[0]?.id));
    if (!chosenLoc) {
      setError('Please add a Parking Location first before creating slots.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        locationId: chosenLoc.id,
        locationName: chosenLoc.name,
        slotNumber,
        vehicleType,
        pricePerHour: Number(pricePerHour),
        floorLevel,
        section,
        status,
      };
      if (editing) {
        await updateParkingSlot(editing.id, payload);
        setSuccess(`Updated slot "${slotNumber}" in ${chosenLoc.name}.`);
      } else {
        await createParkingSlot(payload);
        setSuccess(`Added slot "${slotNumber}" to ${chosenLoc.name}.`);
      }
      resetForm();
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
      if (res.locationsCreated === 0 && res.slotsCreated === 0) {
        setSuccess('DEMO DATA locations and slots are already loaded in Firestore.');
      } else {
        setSuccess(
          `Seeded ${res.locationsCreated} DEMO DATA locations and ${res.slotsCreated} slots.`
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
      await deleteParkingSlot(deleteTarget.id);
      setSuccess(`Deleted slot "${deleteTarget.slotNumber}".`);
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
      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
          {success}
        </div>
      )}

      {isAdmin && (locations.length === 0 || !hasDemoSlots) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="text-xs text-emerald-950">
            <p className="font-bold">
              {locations.length === 0
                ? 'No Parking Locations Found'
                : 'Seed Demonstration Parking Slots (DEMO DATA)'}
            </p>
            <p className="mt-0.5 text-emerald-800">
              {locations.length === 0
                ? 'Add a parking location first or seed DEMO DATA locations & slots for instant testing.'
                : 'Seed clearly labeled DEMO DATA slots across Main Campus, City Center, and Mall Parking.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {locations.length === 0 && (
              <button
                type="button"
                onClick={() => onNavigate('parking-locations')}
                className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                Add Location First
              </button>
            )}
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
        </div>
      )}

      {isAdmin && (
        <form onSubmit={handleSave} className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              {editing ? `Edit Parking Slot: ${editing.slotNumber}` : 'Add New Parking Slot'}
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

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Location</label>
              <select
                value={locationId || locations[0]?.id || ''}
                onChange={(e) => setLocationId(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              >
                {locations.length === 0 ? (
                  <option value="">Add a location first</option>
                ) : (
                  locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Slot Number</label>
              <input
                type="text"
                required
                value={slotNumber}
                onChange={(e) => setSlotNumber(e.target.value.toUpperCase())}
                placeholder="A-104"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Vehicle Type</label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              >
                <option value="Car">Car</option>
                <option value="Bike">Bike</option>
                <option value="Electric Vehicle">Electric Vehicle</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Price / Hr ($)</label>
              <input
                type="number"
                step="0.25"
                min="0"
                required
                value={pricePerHour}
                onChange={(e) => setPricePerHour(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Floor</label>
                <input
                  type="text"
                  required
                  value={floorLevel}
                  onChange={(e) => setFloorLevel(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as SlotStatus)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                >
                  <option value="Available">Available</option>
                  <option value="Occupied">Occupied</option>
                  <option value="Reserved">Reserved</option>
                  <option value="Maintenance">Maintenance</option>
                </select>
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
            <div className="w-full sm:w-64">
              <label className="block text-xs font-semibold text-slate-700">
                Section / Zone (Optional)
              </label>
              <input
                type="text"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="e.g. North Wing / EV Bay"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy || locations.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B132B] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              {busy ? 'Saving...' : editing ? 'Update Slot' : 'Add Parking Slot'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search slot or location..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <select
            value={filterLocation}
            onChange={(e) => setFilterLocation(e.target.value)}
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
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Available">Available</option>
            <option value="Reserved">Reserved</option>
            <option value="Occupied">Occupied</option>
            <option value="Maintenance">Maintenance</option>
          </select>

          <select
            value={filterVehicleType}
            onChange={(e) => setFilterVehicleType(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">All Vehicle Types</option>
            <option value="Car">Car</option>
            <option value="Bike">Bike</option>
            <option value="Electric Vehicle">Electric Vehicle</option>
            <option value="Other">Other</option>
          </select>
        </div>
      </div>

      {/* Color-coded Slot Grid */}
      {filteredSlots.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
          No parking slots match your current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredSlots.map((slot) => (
            <div key={slot.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-base font-bold text-slate-900">
                  {slot.slotNumber}
                </span>
                <SlotBadge status={slot.status} />
              </div>

              <p className="mt-2 text-xs font-semibold text-slate-800">{slot.locationName}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {slot.floorLevel} &middot; {slot.vehicleType}
                {slot.section ? ` · ${slot.section}` : ''}
              </p>
              <p className="mt-2 font-display text-sm font-bold text-emerald-700 tabular-nums">
                {formatCurrency(slot.pricePerHour)}/hr
              </p>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                {slot.status !== 'Maintenance' ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('book-parking', slot.id)}
                    className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Book Slot
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">Under Maintenance</span>
                )}

                {isAdmin && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(slot)}
                      className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                      aria-label="Edit slot"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(slot)}
                      className="rounded-md border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      aria-label="Delete slot"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Parking Slot"
        message={`Delete slot "${deleteTarget?.slotNumber}" from ${deleteTarget?.locationName}?`}
        confirmLabel="Delete Slot"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        busy={busy}
      />
    </div>
  );
}
