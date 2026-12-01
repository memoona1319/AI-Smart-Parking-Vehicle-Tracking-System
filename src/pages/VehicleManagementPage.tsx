import { FormEvent, useState } from 'react';
import { Car, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import {
  createVehicle,
  deleteVehicle,
  updateVehicle,
} from '../services/vehicleService';
import { Vehicle, VehicleType } from '../types';
import { parseFirestoreErrorMessage } from '../utils/formatters';
import { isValidPlate, normalizePlate } from '../utils/validators';

export function VehicleManagementPage({ vehicles }: { vehicles: Vehicle[] }) {
  const { appUser, isAdmin, emailVerified } = useAuth();

  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('Car');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Vehicle | null>(null);

  const filteredVehicles = vehicles.filter((v) => {
    if (typeFilter !== 'ALL' && v.vehicleType !== typeFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      v.registrationNumber.toLowerCase().includes(q) ||
      v.vehicleModel.toLowerCase().includes(q) ||
      v.vehicleColor.toLowerCase().includes(q) ||
      v.vehicleType.toLowerCase().includes(q)
    );
  });

  function startEdit(v: Vehicle) {
    setEditing(v);
    setRegistrationNumber(v.registrationNumber);
    setVehicleType(v.vehicleType);
    setVehicleModel(v.vehicleModel);
    setVehicleColor(v.vehicleColor);
    setError(null);
    setSuccess(null);
  }

  function resetForm() {
    setEditing(null);
    setRegistrationNumber('');
    setVehicleType('Car');
    setVehicleModel('');
    setVehicleColor('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!appUser || !emailVerified) {
      setError('Verify your email first to register or update vehicles.');
      return;
    }

    const plate = normalizePlate(registrationNumber);
    if (!editing && !isValidPlate(plate)) {
      setError('License plate must be 2–24 alphanumeric characters or hyphens (e.g. ABC-402).');
      return;
    }
    if (!vehicleModel.trim() || !vehicleColor.trim()) {
      setError('Vehicle model and color are required.');
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        await updateVehicle(editing.id, {
          vehicleType,
          vehicleModel,
          vehicleColor,
          registrationNumber: plate,
          isAdmin,
        });
        setSuccess(`Vehicle ${editing.registrationNumber} updated.`);
      } else {
        await createVehicle({
          userId: appUser.uid,
          ownerName: appUser.fullName,
          registrationNumber: plate,
          vehicleType,
          vehicleModel,
          vehicleColor,
        });
        setSuccess(`Vehicle ${plate} registered successfully.`);
      }
      resetForm();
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
    setSuccess(null);
    try {
      await deleteVehicle(deleteTarget.id);
      setSuccess(`Vehicle ${deleteTarget.registrationNumber} removed.`);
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

      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-sm font-bold text-slate-900">
            {editing
              ? `Update Vehicle (${editing.registrationNumber})`
              : 'Register a New Vehicle'}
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
            <label className="block text-xs font-semibold text-slate-700">
              Registration / Plate
            </label>
            <input
              type="text"
              required
              disabled={Boolean(editing && !isAdmin)}
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value.toUpperCase())}
              placeholder="LEA-2045"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs disabled:bg-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Vehicle Type</label>
            <select
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value as VehicleType)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            >
              <option value="Car">Car</option>
              <option value="Bike">Bike</option>
              <option value="Electric Vehicle">Electric Vehicle</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Model</label>
            <input
              type="text"
              required
              value={vehicleModel}
              onChange={(e) => setVehicleModel(e.target.value)}
              placeholder="Toyota Corolla / Tesla Model 3"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Color</label>
            <input
              type="text"
              required
              value={vehicleColor}
              onChange={(e) => setVehicleColor(e.target.value)}
              placeholder="Midnight Blue"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy || !emailVerified}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B132B] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
        >
          <Plus className="h-3.5 w-3.5" />
          {busy ? 'Saving...' : editing ? 'Save Changes' : 'Register Vehicle'}
        </button>
      </form>

      {/* Vehicles Table with Search */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">
            {isAdmin ? 'All Registered Fleet Vehicles' : 'My Registered Vehicles'} (
            {filteredVehicles.length})
          </h3>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
            >
              <option value="ALL">All Types</option>
              <option value="Car">Car</option>
              <option value="Bike">Bike</option>
              <option value="Electric Vehicle">Electric Vehicle</option>
              <option value="Other">Other</option>
            </select>
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search plate, model, or color..."
                className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
        {filteredVehicles.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No vehicles match your search. Register your car, bike, or electric vehicle above.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-semibold">Plate</th>
                  <th className="py-2 pr-4 font-semibold">Type</th>
                  <th className="py-2 pr-4 font-semibold">Model</th>
                  <th className="py-2 pr-4 font-semibold">Color</th>
                  {isAdmin && <th className="py-2 pr-4 font-semibold">Owner</th>}
                  <th className="py-2 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVehicles.map((v) => (
                  <tr key={v.id}>
                    <td className="py-2.5 pr-4 font-mono font-bold text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        <Car className="h-3.5 w-3.5 text-emerald-600" />
                        {v.registrationNumber}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4">{v.vehicleType}</td>
                    <td className="py-2.5 pr-4">{v.vehicleModel}</td>
                    <td className="py-2.5 pr-4">{v.vehicleColor}</td>
                    {isAdmin && <td className="py-2.5 pr-4 text-slate-600">{v.ownerName}</td>}
                    <td className="py-2.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(v)}
                          className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                          aria-label="Edit vehicle"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(v)}
                          className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                          aria-label="Delete vehicle"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Vehicle"
        message={`Remove vehicle "${deleteTarget?.registrationNumber}" (${deleteTarget?.vehicleModel}) from your account?`}
        confirmLabel="Remove Vehicle"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        busy={busy}
      />
    </div>
  );
}
