export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'suspended';
export type AccountProfileStatus = 'active' | 'suspended' | 'deactivated';
export type VehicleType = 'Car' | 'Bike' | 'Electric Vehicle' | 'Other';
export type SlotStatus = 'Available' | 'Occupied' | 'Reserved' | 'Maintenance';
export type BookingStatus = 'Pending' | 'Confirmed' | 'Active' | 'Completed' | 'Cancelled';
export type PaymentStatus = 'Pending' | 'Paid' | 'Failed' | 'Refunded';
export type TrackingStatus = 'Parked' | 'In Transit' | 'Arriving' | 'Exited';
export type LocationStatus = 'open' | 'maintenance' | 'closed';
export type AlertType =
  | 'Booking Confirmation'
  | 'Booking Cancellation'
  | 'Payment Success'
  | 'Slot Reminder'
  | 'System Announcement'
  | 'Security Alert';
export type AlertPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type AppPageId =
  | 'home'
  | 'about'
  | 'features'
  | 'how-it-works'
  | 'contact'
  | 'login'
  | 'register'
  | 'user-dashboard'
  | 'admin-dashboard'
  | 'parking-locations'
  | 'slot-management'
  | 'vehicle-management'
  | 'book-parking'
  | 'my-bookings'
  | 'vehicle-tracking'
  | 'payment-management'
  | 'parking-history'
  | 'user-profile'
  | 'admin-settings';

export interface AppUser {
  id: string;
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  profileImage: string;
  gender: 'Prefer not to say' | 'Male' | 'Female' | 'Other';
  dateOfBirth: string;
  address: string;
  city: string;
  country: string;
  postalCode: string;
  accountType: UserRole;
  accountStatus: AccountProfileStatus;
  registrationDate: string;
  lastLogin?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Vehicle {
  id: string;
  userId: string;
  ownerName: string;
  registrationNumber: string;
  vehicleType: VehicleType;
  vehicleModel: string;
  vehicleColor: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ParkingLocation {
  id: string;
  code: string;
  name: string;
  address: string;
  city?: string;
  latitude: number;
  longitude: number;
  hourlyRate: number;
  totalCapacity: number;
  openingTime?: string;
  closingTime?: string;
  supportedVehicleTypes?: VehicleType[];
  status: LocationStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ParkingSlot {
  id: string;
  locationId: string;
  locationName: string;
  slotNumber: string;
  vehicleType: VehicleType;
  pricePerHour: number;
  floorLevel: string;
  section?: string;
  description?: string;
  status: SlotStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Booking {
  id: string;
  bookingCode: string;
  userId: string;
  ownerName: string;
  vehicleId: string;
  vehiclePlate: string;
  vehicleType: VehicleType;
  locationId: string;
  locationName: string;
  slotId: string;
  slotNumber: string;
  bookingDate: string;
  arrivalTime: string;
  endTime?: string;
  durationHours: number;
  hourlyRate?: number;
  totalAmount: number;
  status: BookingStatus;
  paymentStatus?: PaymentStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ParkingHistoryRecord {
  id: string;
  historyId: string;
  userId: string;
  ownerName: string;
  bookingId: string;
  bookingCode: string;
  vehicleId: string;
  vehiclePlate: string;
  vehicleType: VehicleType;
  locationId: string;
  locationName: string;
  slotId: string;
  slotNumber: string;
  parkingDate: string;
  entryTime: string;
  exitTime: string;
  durationHours: number;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  parkingStatus: 'Completed' | 'Cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  paymentReference: string;
  bookingId: string;
  bookingCode: string;
  userId: string;
  ownerName: string;
  amount: number;
  paymentMethod: string;
  status: PaymentStatus;
  isSimulated: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: 'booking' | 'cancellation' | 'reminder' | 'payment' | 'availability' | 'system';
  isRead: boolean;
  createdAt?: unknown;
}

export interface AlertItem {
  id: string;
  alertId: string;
  userId: string;
  title: string;
  message: string;
  alertType: AlertType;
  priority: AlertPriority;
  relatedBookingId: string;
  relatedVehicleId: string;
  relatedLocationId: string;
  isRead: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TrackingRecord {
  id: string;
  userId: string;
  vehicleId: string;
  registrationNumber: string;
  vehicleType: VehicleType;
  locationName: string;
  latitude: number;
  longitude: number;
  speedKmh: number;
  entryTime: string;
  exitTime: string;
  parkingStatus: TrackingStatus;
  isSimulated: boolean;
  sourceLabel: string;
  recordedAt?: unknown;
}

export interface SlotReservationLock {
  id: string;
  slotId: string;
  bookingId: string;
  userId: string;
  bookingDate: string;
  startMinutes: number;
  endMinutes: number;
  status: 'Active' | 'Released';
  createdAt?: unknown;
}

export interface SystemSettings {
  id: string;
  siteName: string;
  tagline: string;
  defaultHourlyRate: number;
  trackingMode: 'simulated' | 'hardware';
  paymentMode: 'simulated';
  updatedAt?: unknown;
}

export interface AdminLog {
  id: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt?: unknown;
}
