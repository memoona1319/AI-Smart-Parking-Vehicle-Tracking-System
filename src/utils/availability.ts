import {
  Booking,
  ParkingLocation,
  ParkingSlot,
  SlotReservationLock,
  Vehicle,
  VehicleType,
} from '../types';
import { getTodayLocalDate } from './formatters';
import { isValidTimeString, timeToMinutes } from './validators';

export const ALL_VEHICLE_TYPES: VehicleType[] = [
  'Car',
  'Bike',
  'Electric Vehicle',
  'Other',
];

export interface OperatingWindow {
  openingTime: string;
  closingTime: string;
  openMinutes: number;
  closeMinutes: number;
  is24Hours: boolean;
}

export function getLocationOperatingWindow(location: ParkingLocation): OperatingWindow {
  const openingTime = isValidTimeString(location.openingTime || '')
    ? (location.openingTime as string)
    : '00:00';
  const closingTime = isValidTimeString(location.closingTime || '')
    ? (location.closingTime as string)
    : '23:59';

  const openMinutes = timeToMinutes(openingTime);
  let closeMinutes = timeToMinutes(closingTime);
  if (closingTime === '23:59' || closeMinutes === 0 || closeMinutes <= openMinutes) {
    closeMinutes = 1440;
  }
  const is24Hours = openMinutes === 0 && closeMinutes >= 1439;
  return { openingTime, closingTime, openMinutes, closeMinutes, is24Hours };
}

export function getLocationSupportedVehicleTypes(location: ParkingLocation): VehicleType[] {
  if (Array.isArray(location.supportedVehicleTypes) && location.supportedVehicleTypes.length > 0) {
    return location.supportedVehicleTypes;
  }
  return ALL_VEHICLE_TYPES;
}

export function isLocationSupportingVehicle(
  location: ParkingLocation,
  vehicleType?: VehicleType
): boolean {
  if (!vehicleType) return true;
  return getLocationSupportedVehicleTypes(location).includes(vehicleType);
}

export function isSlotCompatibleWithVehicle(
  slot: ParkingSlot,
  vehicleType?: VehicleType
): boolean {
  if (!vehicleType) return true;
  return slot.vehicleType === vehicleType;
}

export function isSlotAvailableForWindow(params: {
  slot: ParkingSlot;
  bookingDate: string;
  arrivalTime: string;
  durationHours: number;
  slotLocks: SlotReservationLock[];
  bookings?: Booking[];
}): { available: boolean; reason?: string } {
  const { slot, bookingDate, arrivalTime, durationHours, slotLocks, bookings = [] } = params;

  if (slot.status === 'Maintenance') {
    return { available: false, reason: 'Under Maintenance' };
  }

  const startMinutes = timeToMinutes(arrivalTime);
  const durationMins = Math.max(30, Math.round(Number(durationHours || 0) * 60));
  const endMinutes = startMinutes + durationMins;

  // If bay is physically marked Occupied by admin right now and booking starts within next 60 mins today
  if (slot.status === 'Occupied' && bookingDate === getTodayLocalDate()) {
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    if (startMinutes <= nowMinutes + 60 && endMinutes >= nowMinutes) {
      return { available: false, reason: 'Currently Occupied' };
    }
  }

  // Check active time-window locks (covers all users in real time)
  for (const lock of slotLocks) {
    if (lock.status !== 'Active') continue;
    if (lock.slotId !== slot.id || lock.bookingDate !== bookingDate) continue;
    if (startMinutes < lock.endMinutes && endMinutes > lock.startMinutes) {
      return { available: false, reason: 'Reserved for overlapping time window' };
    }
  }

  // Check blocking bookings (Pending, Confirmed, Active; exclude Cancelled & Completed)
  for (const booking of bookings) {
    if (booking.slotId !== slot.id || booking.bookingDate !== bookingDate) continue;
    if (booking.status === 'Cancelled' || booking.status === 'Completed') continue;
    const bStart = timeToMinutes(booking.arrivalTime);
    const bEnd = bStart + Math.max(30, Math.round(Number(booking.durationHours || 1) * 60));
    if (startMinutes < bEnd && endMinutes > bStart) {
      return { available: false, reason: 'Booked for overlapping time window' };
    }
  }

  return { available: true };
}

export function validateBookingRequest(params: {
  location: ParkingLocation;
  slot: ParkingSlot;
  vehicle: Vehicle;
  bookingDate: string;
  arrivalTime: string;
  durationHours: number;
  slotLocks: SlotReservationLock[];
  bookings?: Booking[];
}): string | null {
  const { location, slot, vehicle, bookingDate, arrivalTime, durationHours, slotLocks, bookings } =
    params;

  if (location.status !== 'open') {
    return `${location.name} is currently ${location.status} and unavailable for reservations.`;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) {
    return 'Please select a valid booking date.';
  }

  const today = getTodayLocalDate();
  if (bookingDate < today) {
    return 'Booking date cannot be in the past.';
  }

  if (!isValidTimeString(arrivalTime)) {
    return 'Please select a valid arrival time (HH:MM).';
  }

  const startMinutes = timeToMinutes(arrivalTime);
  if (bookingDate === today) {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    if (startMinutes < currentMinutes) {
      return 'Arrival time cannot be in the past for today. Please choose a future time.';
    }
  }

  if (!Number.isFinite(durationHours) || durationHours < 0.5 || durationHours > 24) {
    return 'Duration must be between 0.5 and 24 hours.';
  }

  const durationMinutes = Math.round(durationHours * 60);
  const endMinutes = startMinutes + durationMinutes;

  const { openingTime, closingTime, openMinutes, closeMinutes, is24Hours } =
    getLocationOperatingWindow(location);
  if (!is24Hours && (startMinutes < openMinutes || endMinutes > closeMinutes)) {
    return `Selected time window must fit within ${location.name} operating hours (${openingTime} – ${closingTime}).`;
  }
  if (endMinutes > 1440) {
    return 'Bookings must finish by 24:00 on the selected booking date.';
  }

  if (!isLocationSupportingVehicle(location, vehicle.vehicleType)) {
    return `${location.name} does not support ${vehicle.vehicleType} vehicles.`;
  }

  if (slot.locationId !== location.id) {
    return 'Selected slot does not belong to the chosen parking location.';
  }

  if (!isSlotCompatibleWithVehicle(slot, vehicle.vehicleType)) {
    return `Slot ${slot.slotNumber} (${slot.vehicleType}) is not compatible with your ${vehicle.vehicleType} (${vehicle.registrationNumber}).`;
  }

  const avail = isSlotAvailableForWindow({
    slot,
    bookingDate,
    arrivalTime,
    durationHours,
    slotLocks,
    bookings,
  });
  if (!avail.available) {
    return `Slot ${slot.slotNumber} is unavailable for this window (${avail.reason || 'conflicting reservation'}).`;
  }

  return null;
}
