import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  Database,
  Loader2,
  MapPin,
  Printer,
  Ticket,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createBookingAtomic, seedDemoFacilityData } from '../services/firestoreService';
import {
  AppPageId,
  Booking,
  ParkingLocation,
  ParkingSlot,
  PaymentStatus,
  SlotReservationLock,
  Vehicle,
} from '../types';
import {
  getLocationOperatingWindow,
  getLocationSupportedVehicleTypes,
  isLocationSupportingVehicle,
  isSlotAvailableForWindow,
  isSlotCompatibleWithVehicle,
  validateBookingRequest,
} from '../utils/availability';
import {
  computeExitTime,
  formatCurrency,
  getNextHalfHourLocalTime,
  getTodayLocalDate,
  parseFirestoreErrorMessage,
} from '../utils/formatters';

interface BookParkingPageProps {
  locations: ParkingLocation[];
  slots: ParkingSlot[];
  vehicles: Vehicle[];
  slotLocks: SlotReservationLock[];
  bookings: Booking[];
  locationsLoading?: boolean;
  slotsLoading?: boolean;
  vehiclesLoading?: boolean;
  slotLocksLoading?: boolean;
  dataError?: string | null;
  preselectedSlotId?: string | null;
  onNavigate: (page: AppPageId) => void;
}

export function BookParkingPage({
  locations,
  slots,
  vehicles,
  slotLocks,
  bookings,
  locationsLoading = false,
  slotsLoading = false,
  vehiclesLoading = false,
  slotLocksLoading = false,
  dataError = null,
  preselectedSlotId,
  onNavigate,
}: BookParkingPageProps) {
  const { firebaseUser, appUser, emailVerified, isAdmin } = useAuth();
  const currentUid = firebaseUser?.uid || appUser?.uid || '';

  const myVehicles = useMemo(
    () => vehicles.filter((v) => v.userId === currentUid),
    [vehicles, currentUid]
  );

  const activeLocations = useMemo(
    () => locations.filter((l) => l.status === 'open'),
    [locations]
  );

  const [locationId, setLocationId] = useState('');
  const [slotId, setSlotId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [bookingDate, setBookingDate] = useState(() => getTodayLocalDate());
  const [arrivalTime, setArrivalTime] = useState(() => getNextHalfHourLocalTime());
  const [durationHours, setDurationHours] = useState(2);
  const [paymentMethod, setPaymentMethod] = useState('Credit / Debit Card');
  const [payNow, setPayNow] = useState(true);

  const [busy, setBusy] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedNote, setSeedNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{
    bookingCode: string;
    paymentReference: string;
    paymentStatus: PaymentStatus;
    totalAmount: number;
    locationName: string;
    slotNumber: string;
    vehiclePlate: string;
    bookingDate: string;
    arrivalTime: string;
    endTime: string;
    durationHours: number;
  } | null>(null);

  const appliedPreselectRef = useRef<string | null>(null);

  // Reset preselect tracker if preselectedSlotId prop changes
  useEffect(() => {
    if (!preselectedSlotId) {
      appliedPreselectRef.current = null;
    }
  }, [preselectedSlotId]);

  // Sync preselected slot (once per preselection) or default active location once Firestore loads
  useEffect(() => {
    if (preselectedSlotId && appliedPreselectRef.current !== preselectedSlotId) {
      const targetSlot = slots.find((s) => s.id === preselectedSlotId);
      if (targetSlot) {
        const targetLoc = activeLocations.find((l) => l.id === targetSlot.locationId);
        if (targetLoc) {
          appliedPreselectRef.current = preselectedSlotId;
          setLocationId(targetLoc.id);
          setSlotId(targetSlot.id);
          const matchingVehicle = myVehicles.find((v) => v.vehicleType === targetSlot.vehicleType);
          if (matchingVehicle) {
            setVehicleId(matchingVehicle.id);
          }
          return;
        }
      }
    }

    if (activeLocations.length === 0) {
      setLocationId('');
      return;
    }

    if (!locationId || !activeLocations.some((l) => l.id === locationId)) {
      setLocationId(activeLocations[0].id);
    }
  }, [preselectedSlotId, activeLocations, slots, myVehicles, locationId]);

  // Sync selected vehicle with user's registered vehicles
  useEffect(() => {
    if (myVehicles.length === 0) {
      setVehicleId('');
      return;
    }
    if (!vehicleId || !myVehicles.some((v) => v.id === vehicleId)) {
      setVehicleId(myVehicles[0].id);
    }
  }, [myVehicles, vehicleId]);

  const chosenLocation = useMemo(
    () => activeLocations.find((l) => l.id === locationId) || null,
    [activeLocations, locationId]
  );

  const chosenVehicle = useMemo(
    () => myVehicles.find((v) => v.id === vehicleId) || null,
    [myVehicles, vehicleId]
  );

  // All slots belonging to chosenLocation
  const slotsInChosenLocation = useMemo(
    () => (chosenLocation ? slots.filter((s) => s.locationId === chosenLocation.id) : []),
    [slots, chosenLocation]
  );

  // Per-location available slot counts for dropdown display
  const locationAvailableCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const loc of activeLocations) {
      const locSlots = slots.filter((s) => s.locationId === loc.id);
      const count = locSlots.filter((s) => {
        if (chosenVehicle && !isSlotCompatibleWithVehicle(s, chosenVehicle.vehicleType)) {
          return false;
        }
        return isSlotAvailableForWindow({
          slot: s,
          bookingDate,
          arrivalTime,
          durationHours,
          slotLocks,
          bookings,
        }).available;
      }).length;
      counts.set(loc.id, count);
    }
    return counts;
  }, [activeLocations, slots, chosenVehicle, bookingDate, arrivalTime, durationHours, slotLocks, bookings]);

  // Evaluate each slot in chosenLocation for current vehicle + date/time window
  const evaluatedLocationSlots = useMemo(() => {
    return slotsInChosenLocation.map((slot) => {
      const vehicleMatch = chosenVehicle
        ? isSlotCompatibleWithVehicle(slot, chosenVehicle.vehicleType)
        : true;
      const windowCheck = isSlotAvailableForWindow({
        slot,
        bookingDate,
        arrivalTime,
        durationHours,
        slotLocks,
        bookings,
      });
      return {
        slot,
        vehicleMatch,
        available: vehicleMatch && windowCheck.available,
        reason: !vehicleMatch
          ? `Requires ${slot.vehicleType}`
          : windowCheck.reason || 'Available',
      };
    });
  }, [slotsInChosenLocation, chosenVehicle, bookingDate, arrivalTime, durationHours, slotLocks, bookings]);

  const availableSlotsInLocation = useMemo(
    () => evaluatedLocationSlots.filter((item) => item.available).map((item) => item.slot),
    [evaluatedLocationSlots]
  );

  // Keep slotId synchronized with available slots when date/time/location/vehicle changes
  useEffect(() => {
    if (availableSlotsInLocation.length === 0) {
      setSlotId('');
      return;
    }
    if (!slotId || !availableSlotsInLocation.some((s) => s.id === slotId)) {
      setSlotId(availableSlotsInLocation[0].id);
    }
  }, [availableSlotsInLocation, slotId]);

  const chosenSlot = useMemo(
    () => availableSlotsInLocation.find((s) => s.id === slotId) || null,
    [availableSlotsInLocation, slotId]
  );

  const endTime = computeExitTime(arrivalTime, durationHours);
  const estimatedFee = chosenSlot
    ? Number((chosenSlot.pricePerHour * Math.max(0.5, durationHours || 0)).toFixed(2))
    : 0;

  const operatingWindow = chosenLocation ? getLocationOperatingWindow(chosenLocation) : null;

  // Live validation feedback
  const validationError = useMemo(() => {
    if (!chosenLocation || !chosenSlot || !chosenVehicle) return null;
    return validateBookingRequest({
      location: chosenLocation,
      slot: chosenSlot,
      vehicle: chosenVehicle,
      bookingDate,
      arrivalTime,
      durationHours,
      slotLocks,
      bookings,
    });
  }, [
    chosenLocation,
    chosenSlot,
    chosenVehicle,
    bookingDate,
    arrivalTime,
    durationHours,
    slotLocks,
    bookings,
  ]);

  const isLoadingCatalog = locationsLoading || slotsLoading;
  const isLoadingUserBookingData = vehiclesLoading || slotLocksLoading;

  async function handleSeedDemoData() {
    setSeeding(true);
    setError(null);
    setSeedNote(null);
    try {
      const res = await seedDemoFacilityData();
      if (res.locationsCreated === 0 && res.slotsCreated === 0) {
        setSeedNote('DEMO DATA locations and slots are already loaded in Firestore.');
      } else {
        setSeedNote(
          `Seeded ${res.locationsCreated} DEMO DATA locations and ${res.slotsCreated} DEMO DATA slots.`
        );
      }
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  }

  async function handleConfirmBooking(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setConfirmation(null);

    if (!appUser || !emailVerified) {
      setError('Verify your email address before creating a parking reservation.');
      return;
    }
    if (!chosenVehicle) {
      setError("You haven't registered any vehicles yet. Please add your vehicle first.");
      return;
    }
    if (!chosenLocation) {
      setError('Please select an active parking location.');
      return;
    }
    if (!chosenSlot) {
      setError(
        'No available slots match your vehicle and selected time window. Try another time or location.'
      );
      return;
    }
    if (validationError) {
      setError(validationError);
      return;
    }

    setBusy(true);
    try {
      const res = await createBookingAtomic({
        user: appUser,
        vehicle: chosenVehicle,
        location: chosenLocation,
        slot: chosenSlot,
        bookingDate,
        arrivalTime,
        durationHours,
        paymentMethod,
        payNow,
      });
      setConfirmation({
        bookingCode: res.bookingCode,
        paymentReference: res.paymentReference,
        paymentStatus: res.paymentStatus,
        totalAmount: res.totalAmount,
        locationName: chosenLocation.name,
        slotNumber: chosenSlot.slotNumber,
        vehiclePlate: chosenVehicle.registrationNumber,
        bookingDate,
        arrivalTime,
        endTime: res.endTime,
        durationHours,
      });
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  // Diagnostic hint when no slots are available in the chosen location
  const emptySlotHint = useMemo(() => {
    if (!chosenLocation) return null;
    if (slotsLoading || slotLocksLoading) return null;
    if (slotsInChosenLocation.length === 0) {
      return `No parking slots are configured in ${chosenLocation.name} yet.`;
    }
    if (chosenVehicle && !isLocationSupportingVehicle(chosenLocation, chosenVehicle.vehicleType)) {
      return `${chosenLocation.name} does not support ${chosenVehicle.vehicleType} vehicles. Please select another location.`;
    }
    const matchingTypeCount = chosenVehicle
      ? slotsInChosenLocation.filter((s) => isSlotCompatibleWithVehicle(s, chosenVehicle.vehicleType))
          .length
      : slotsInChosenLocation.length;
    if (chosenVehicle && matchingTypeCount === 0) {
      return `No ${chosenVehicle.vehicleType} slots exist at ${chosenLocation.name}. Try selecting another parking location or vehicle.`;
    }
    return `All matching ${chosenVehicle ? chosenVehicle.vehicleType + ' ' : ''}slots in ${chosenLocation.name} are booked or under maintenance for ${bookingDate} (${arrivalTime} – ${endTime}). Please try another time or location.`;
  }, [
    chosenLocation,
    slotsLoading,
    slotLocksLoading,
    slotsInChosenLocation,
    chosenVehicle,
    bookingDate,
    arrivalTime,
    endTime,
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {dataError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <div>
            <p className="font-bold">Database Connection Notice</p>
            <p className="mt-0.5">{dataError}</p>
          </div>
        </div>
      )}

      {!emailVerified && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <p className="font-bold">Email Verification Required to Load Vehicles &amp; Book</p>
          <p className="mt-0.5">
            Firestore security rules require a verified email before reading your vehicles or saving
            a reservation. Use the verification bar above (or sign in with Google) and click{' '}
            <span className="font-semibold">Refresh Status</span>.
          </p>
        </div>
      )}

      {emailVerified && !vehiclesLoading && myVehicles.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-2.5">
            <Car className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p className="text-xs font-medium text-amber-950">
              You haven&apos;t registered any vehicles yet. Please add your vehicle first.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('vehicle-management')}
            className="rounded-lg bg-[#0B132B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Register Vehicle
          </button>
        </div>
      )}

      {!locationsLoading && activeLocations.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0B132B]" />
            <div className="text-xs text-slate-700">
              <p className="font-bold text-slate-900">
                {locations.length === 0
                  ? 'No parking locations exist in Firestore yet.'
                  : 'All parking locations are currently closed or under maintenance.'}
              </p>
              <p className="mt-0.5 text-slate-500">
                {isAdmin
                  ? 'Add a parking location or seed DEMO DATA locations & slots so drivers can book immediately.'
                  : 'Please ask an administrator to activate a parking facility or check back soon.'}
              </p>
            </div>
          </div>
          {isAdmin && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('parking-locations')}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Add Location
              </button>
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedDemoData}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B132B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                <Database className="h-3.5 w-3.5 text-emerald-400" />
                {seeding ? 'Seeding DEMO DATA...' : 'Seed Demo Data'}
              </button>
            </div>
          )}
        </div>
      )}

      {seedNote && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
          {seedNote}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {confirmation && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div className="w-full">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-emerald-950">
                  Booking Confirmed ({confirmation.bookingCode})
                </h2>
                <span className="rounded-md border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                  Status: Confirmed &middot; Payment: {confirmation.paymentStatus}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg border border-emerald-200 bg-white p-3 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-[11px] text-slate-500">Location &amp; Slot</span>
                  <p className="font-semibold text-slate-900">
                    {confirmation.locationName} ({confirmation.slotNumber})
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Vehicle &amp; Window</span>
                  <p className="font-semibold text-slate-900 tabular-nums">
                    {confirmation.vehiclePlate} &middot; {confirmation.bookingDate}{' '}
                    {confirmation.arrivalTime}&ndash;{confirmation.endTime}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500">Simulated Receipt</span>
                  <p className="font-mono font-bold text-emerald-700">
                    {confirmation.paymentReference} &middot;{' '}
                    {formatCurrency(confirmation.totalAmount)}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('my-bookings')}
                  className="rounded-lg bg-[#0B132B] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  View My Bookings
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Receipt
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleConfirmBooking} className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B132B] text-emerald-400">
              <Ticket className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Reserve a Parking Slot</h2>
              <p className="text-xs text-slate-500">
                Real-time time-window availability &middot; Concurrency-safe booking &amp; simulated receipt
              </p>
            </div>
          </div>
          {(isLoadingCatalog || isLoadingUserBookingData) && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
              Syncing Firestore data...
            </span>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* 1. Vehicle Dropdown */}
          <div>
            <label className="block text-xs font-semibold text-slate-700">1. Select Vehicle</label>
            <select
              value={chosenVehicle?.id || ''}
              onChange={(e) => setVehicleId(e.target.value)}
              disabled={vehiclesLoading || myVehicles.length === 0}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none disabled:bg-slate-50"
            >
              {vehiclesLoading ? (
                <option value="">Loading your registered vehicles...</option>
              ) : myVehicles.length === 0 ? (
                <option value="">
                  You haven&apos;t registered any vehicles yet. Please add your vehicle first.
                </option>
              ) : (
                myVehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.registrationNumber} — {v.vehicleModel} ({v.vehicleType}, {v.vehicleColor})
                  </option>
                ))
              )}
            </select>
            {chosenVehicle && (
              <p className="mt-1 text-[11px] text-slate-500">
                Filtering compatible <span className="font-semibold">{chosenVehicle.vehicleType}</span>{' '}
                slots automatically.
              </p>
            )}
          </div>

          {/* 2. Parking Location Dropdown */}
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              2. Parking Location
            </label>
            <select
              value={chosenLocation?.id || ''}
              onChange={(e) => {
                setLocationId(e.target.value);
                setSlotId('');
              }}
              disabled={locationsLoading || activeLocations.length === 0}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none disabled:bg-slate-50"
            >
              {locationsLoading ? (
                <option value="">Loading active parking locations...</option>
              ) : activeLocations.length === 0 ? (
                <option value="">No active parking locations available</option>
              ) : (
                activeLocations.map((loc) => {
                  const availCount = locationAvailableCounts.get(loc.id) ?? 0;
                  return (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} — {loc.address} ({availCount} available · $
                      {Number(loc.hourlyRate || 0).toFixed(2)}/hr)
                    </option>
                  );
                })
              )}
            </select>
            {chosenLocation && operatingWindow && (
              <p className="mt-1 text-[11px] text-slate-500">
                {chosenLocation.address}
                {chosenLocation.city ? `, ${chosenLocation.city}` : ''} &middot; Hours:{' '}
                {operatingWindow.is24Hours
                  ? '24 Hours'
                  : `${operatingWindow.openingTime}–${operatingWindow.closingTime}`}{' '}
                &middot; Accepts: {getLocationSupportedVehicleTypes(chosenLocation).join(', ')}
              </p>
            )}
          </div>

          {/* 3. Booking Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700">3. Booking Date</label>
            <input
              type="date"
              required
              min={getTodayLocalDate()}
              value={bookingDate}
              onChange={(e) => setBookingDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* 4. Arrival Time & Duration */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">4. Arrival Time</label>
              <input
                type="time"
                required
                value={arrivalTime}
                onChange={(e) => setArrivalTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                5. Duration (Hours)
              </label>
              <input
                type="number"
                min={0.5}
                max={24}
                step={0.5}
                required
                value={durationHours}
                onChange={(e) => setDurationHours(Number(e.target.value) || 0.5)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* 6. Available Slot Dropdown */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              6. Available Parking Slot ({availableSlotsInLocation.length} available for{' '}
              {arrivalTime}–{endTime})
            </label>
            <select
              value={chosenSlot?.id || ''}
              onChange={(e) => setSlotId(e.target.value)}
              disabled={slotsLoading || slotLocksLoading || availableSlotsInLocation.length === 0}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none disabled:bg-slate-50"
            >
              {slotsLoading || slotLocksLoading ? (
                <option value="">Checking slot availability for selected time...</option>
              ) : availableSlotsInLocation.length === 0 ? (
                <option value="">No available slots for this vehicle and time window</option>
              ) : (
                availableSlotsInLocation.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.slotNumber} ({s.vehicleType}, {s.floorLevel}
                    {s.section ? ` · ${s.section}` : ''}) — ${Number(s.pricePerHour || 0).toFixed(2)}/hr —
                    Available
                  </option>
                ))
              )}
            </select>

            {emptySlotHint && availableSlotsInLocation.length === 0 && (
              <p className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                {emptySlotHint}
              </p>
            )}

            {/* Quick visual slot availability breakdown for chosen location & window */}
            {chosenLocation && evaluatedLocationSlots.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {evaluatedLocationSlots.map(({ slot, available, reason }) => {
                  const selected = chosenSlot?.id === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={!available}
                      onClick={() => setSlotId(slot.id)}
                      title={reason}
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50 font-bold text-emerald-900'
                          : available
                          ? 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400'
                          : 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400'
                      }`}
                    >
                      <span className="font-mono font-bold">{slot.slotNumber}</span> &middot;{' '}
                      {slot.vehicleType} &middot;{' '}
                      <span className={available ? 'text-emerald-700' : 'text-slate-500'}>
                        {available ? `$${Number(slot.pricePerHour || 0).toFixed(2)}/hr` : reason}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {validationError && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <Clock className="h-4 w-4 shrink-0 text-amber-700" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Simulated Payment Summary */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <CreditCard className="h-4 w-4 text-emerald-600" />
                Reservation &amp; Simulated Checkout Summary
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                <span>
                  {bookingDate} &middot; {arrivalTime} &rarr; {endTime} ({durationHours} hrs)
                  {chosenSlot ? ` · $${Number(chosenSlot.pricePerHour || 0).toFixed(2)}/hr` : ''} &middot;
                  Simulated checkout
                </span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-500">Total Parking Fee</p>
              <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
                {formatCurrency(estimatedFee)}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="Credit / Debit Card">Credit / Debit Card</option>
                <option value="Campus Digital Wallet">Campus Digital Wallet</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={payNow}
                  onChange={(e) => setPayNow(e.target.checked)}
                />
                Mark simulated payment as Paid immediately
              </label>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            disabled={
              busy ||
              !chosenLocation ||
              !chosenSlot ||
              !chosenVehicle ||
              !emailVerified ||
              Boolean(validationError)
            }
            className="rounded-lg bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? 'Confirming Reservation...' : 'Confirm Booking'}
          </button>
        </div>
      </form>
    </div>
  );
}
