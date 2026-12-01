import { FormEvent, useEffect, useState } from 'react';
import { Navigation, Radio } from 'lucide-react';
import { TrackingMap } from '../components/TrackingMap';
import { useAuth } from '../context/AuthContext';
import { createTrackingPing } from '../services/firestoreService';
import {
  ParkingLocation,
  ParkingSlot,
  TrackingRecord,
  TrackingStatus,
  Vehicle,
} from '../types';
import { formatTimestamp, parseFirestoreErrorMessage } from '../utils/formatters';

interface VehicleTrackingPageProps {
  locations: ParkingLocation[];
  slots: ParkingSlot[];
  vehicles: Vehicle[];
  trackingRecords: TrackingRecord[];
}

export function VehicleTrackingPage({
  locations,
  slots,
  vehicles,
  trackingRecords,
}: VehicleTrackingPageProps) {
  const { appUser, emailVerified } = useAuth();
  const selectableVehicles = vehicles.filter((v) => v.userId === appUser?.uid);

  const [vehicleId, setVehicleId] = useState(selectableVehicles[0]?.id || '');
  const [locationId, setLocationId] = useState(locations[0]?.id || '');
  const [parkingStatus, setParkingStatus] = useState<TrackingStatus>('Arriving');
  const [speedKmh, setSpeedKmh] = useState('28');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (selectableVehicles.length === 0) {
      if (vehicleId) setVehicleId('');
      return;
    }
    if (!selectableVehicles.some((v) => v.id === vehicleId)) {
      setVehicleId(selectableVehicles[0].id);
    }
  }, [selectableVehicles, vehicleId]);

  useEffect(() => {
    if (locations.length === 0) {
      if (locationId) setLocationId('');
      return;
    }
    if (!locations.some((l) => l.id === locationId)) {
      setLocationId(locations[0].id);
    }
  }, [locations, locationId]);

  const chosenVehicle =
    selectableVehicles.find((v) => v.id === vehicleId) || selectableVehicles[0];
  const chosenLoc = locations.find((l) => l.id === locationId) || locations[0];

  async function handleSimulatePing(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (!appUser || !emailVerified) {
      setError('Verify your email to record simulated GPS telemetry.');
      return;
    }
    if (!chosenVehicle) {
      setError('Register a vehicle first to emit simulated GPS pings.');
      return;
    }

    const baseLat = chosenLoc?.latitude ?? 33.6844;
    const baseLng = chosenLoc?.longitude ?? 73.0479;
    const offsetLat = parkingStatus === 'Parked' ? 0 : (Math.random() - 0.5) * 0.004;
    const offsetLng = parkingStatus === 'Parked' ? 0 : (Math.random() - 0.5) * 0.004;

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const entryTime =
      parkingStatus === 'Parked' || parkingStatus === 'Arriving' ? nowTime : 'N/A';
    const exitTime = parkingStatus === 'Exited' ? nowTime : '';

    setBusy(true);
    try {
      await createTrackingPing({
        userId: appUser.uid,
        vehicle: chosenVehicle,
        locationName: chosenLoc?.name || 'Main Campus Deck',
        latitude: baseLat + offsetLat,
        longitude: baseLng + offsetLng,
        speedKmh: parkingStatus === 'Parked' ? 0 : Number(speedKmh) || 0,
        entryTime,
        exitTime,
        parkingStatus,
        sourceLabel: 'Simulated GPS Telemetry (Demo Mode)',
      });
      setFeedback(
        `Simulated ${parkingStatus} ping saved for ${chosenVehicle.registrationNumber}.`
      );
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B132B] text-emerald-400">
            <Radio className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Simulated Vehicle Tracking &amp; Gate Telemetry
            </h2>
            <p className="text-xs text-slate-500">
              Uses simulated GPS coordinates stored in Firestore &middot; Architected for real IoT
              GPS / ANPR hardware feeds
            </p>
          </div>
        </div>
      </div>

      <TrackingMap
        locations={locations}
        slots={slots}
        trackingRecords={trackingRecords}
        heightClass="h-96"
      />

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

      {!emailVerified && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          Verify your email address (or sign in with Google) to save simulated GPS telemetry pings
          to Firestore.
        </div>
      )}

      {/* Simulator Control Panel */}
      <form onSubmit={handleSimulatePing} className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">Simulate Vehicle GPS / Gate Event</h3>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700">My Vehicle</label>
            <select
              value={chosenVehicle?.id || ''}
              onChange={(e) => setVehicleId(e.target.value)}
              disabled={selectableVehicles.length === 0}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {selectableVehicles.length === 0 ? (
                <option value="">Register a vehicle first</option>
              ) : (
                selectableVehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.registrationNumber} ({v.vehicleType})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Target Facility</label>
            <select
              value={chosenLoc?.id || ''}
              onChange={(e) => setLocationId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Parking Status</label>
            <select
              value={parkingStatus}
              onChange={(e) => setParkingStatus(e.target.value as TrackingStatus)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="In Transit">In Transit</option>
              <option value="Arriving">Arriving</option>
              <option value="Parked">Parked</option>
              <option value="Exited">Exited</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Speed (km/h)</label>
            <input
              type="number"
              min="0"
              max="200"
              value={parkingStatus === 'Parked' ? '0' : speedKmh}
              disabled={parkingStatus === 'Parked'}
              onChange={(e) => setSpeedKmh(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums disabled:bg-slate-100"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={busy || !chosenVehicle || !emailVerified}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B132B] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Navigation className="h-3.5 w-3.5 text-emerald-400" />
              {busy ? 'Sending...' : 'Log Telemetry Ping'}
            </button>
          </div>
        </div>
      </form>

      {/* Telemetry Log Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900">
          Vehicle Tracking Log ({trackingRecords.length})
        </h3>
        {trackingRecords.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            No tracking telemetry logged yet. Use the simulator above to emit a GPS ping.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4 font-semibold">Plate</th>
                  <th className="py-2 pr-4 font-semibold">Location</th>
                  <th className="py-2 pr-4 font-semibold">Coordinates</th>
                  <th className="py-2 pr-4 font-semibold">Status &amp; Speed</th>
                  <th className="py-2 pr-4 font-semibold">Entry / Exit</th>
                  <th className="py-2 font-semibold">Recorded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trackingRecords.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-2.5 pr-4 font-mono font-bold text-slate-900">
                      {rec.registrationNumber}
                    </td>
                    <td className="py-2.5 pr-4">{rec.locationName}</td>
                    <td className="py-2.5 pr-4 font-mono text-[11px] tabular-nums text-slate-600">
                      {Number(rec.latitude || 0).toFixed(4)}, {Number(rec.longitude || 0).toFixed(4)}
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums">
                      <span className="font-semibold text-slate-800">{rec.parkingStatus}</span>{' '}
                      &middot; {rec.speedKmh} km/h
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums text-slate-600">
                      In: {rec.entryTime || '-'} &middot; Out: {rec.exitTime || '-'}
                    </td>
                    <td className="py-2.5 text-slate-500">{formatTimestamp(rec.recordedAt)}</td>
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
