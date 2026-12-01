import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase/firebase';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import {
  AdminLog,
  AlertItem,
  AppUser,
  Booking,
  NotificationItem,
  ParkingHistoryRecord,
  ParkingLocation,
  ParkingSlot,
  PaymentRecord,
  SlotReservationLock,
  SystemSettings,
  TrackingRecord,
  UserProfile,
  Vehicle,
} from '../types';
import { parseFirestoreErrorMessage } from '../utils/formatters';

export interface ContactMessageItem {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt?: unknown;
}

function sortByCreatedDesc<T extends { createdAt?: unknown; recordedAt?: unknown }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const getSec = (item: T) => {
      const t = item.createdAt ?? item.recordedAt;
      if (t && typeof t === 'object' && 'seconds' in t) {
        return Number((t as { seconds: number }).seconds);
      }
      return 0;
    };
    return getSec(b) - getSec(a);
  });
}

export function useFirestoreData() {
  const { firebaseUser, authReady, emailVerified, isAdmin } = useAuth();

  const [locations, setLocations] = useState<ParkingLocation[]>([]);
  const [slots, setSlots] = useState<ParkingSlot[]>([]);
  const [locationsLoading, setLocationsLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [settings, setSettings] = useState<SystemSettings>({
    id: 'global',
    siteName: 'SmartPark AI',
    tagline: 'Smart Parking, Easy Tracking, Better Future.',
    defaultHourlyRate: 4.0,
    trackingMode: 'simulated',
    paymentMode: 'simulated',
  });

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [slotLocks, setSlotLocks] = useState<SlotReservationLock[]>([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(false);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [slotLocksLoading, setSlotLocksLoading] = useState(false);
  const [parkingHistory, setParkingHistory] = useState<ParkingHistoryRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userProfiles, setUserProfiles] = useState<UserProfile[]>([]);
  const [trackingRecords, setTrackingRecords] = useState<TrackingRecord[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessageItem[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminLog[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);

  const reportListenerError = (err: unknown, path: string) => {
    try {
      handleFirestoreError(err, OperationType.LIST, path);
    } catch (wrapped) {
      setDataError(parseFirestoreErrorMessage(wrapped));
    }
  };

  // Public non-PII subscriptions
  useEffect(() => {
    setLocationsLoading(true);
    setSlotsLoading(true);
    setDataError(null);

    const unsubLocs = onSnapshot(
      collection(db, 'parkingLocations'),
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ParkingLocation, 'id'>),
        }));
        setLocations(rows.sort((a, b) => a.name.localeCompare(b.name)));
        setLocationsLoading(false);
        setDataError(null);
      },
      (err) => {
        setLocationsLoading(false);
        reportListenerError(err, 'parkingLocations');
      }
    );

    const unsubSlots = onSnapshot(
      collection(db, 'parkingSlots'),
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ParkingSlot, 'id'>),
        }));
        setSlots(rows.sort((a, b) => a.slotNumber.localeCompare(b.slotNumber)));
        setSlotsLoading(false);
      },
      (err) => {
        setSlotsLoading(false);
        reportListenerError(err, 'parkingSlots');
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'systemSettings', 'global'),
      (snap) => {
        if (snap.exists()) {
          setSettings({
            id: snap.id,
            ...(snap.data() as Omit<SystemSettings, 'id'>),
          });
        }
      },
      () => {
        // Default settings apply if global document is not created yet
      }
    );

    return () => {
      unsubLocs();
      unsubSlots();
      unsubSettings();
    };
  }, []);

  // Verified user / admin scoped subscriptions
  useEffect(() => {
    if (!authReady || !firebaseUser || !emailVerified) {
      setVehicles([]);
      setBookings([]);
      setSlotLocks([]);
      setVehiclesLoading(false);
      setBookingsLoading(false);
      setSlotLocksLoading(false);
      setParkingHistory([]);
      setPayments([]);
      setNotifications([]);
      setAlerts([]);
      setUserProfile(null);
      setUserProfiles([]);
      setTrackingRecords([]);
      setUsers([]);
      setContactMessages([]);
      setAdminLogs([]);
      return;
    }

    const uid = firebaseUser.uid;
    const unsubs: Array<() => void> = [];
    setDataError(null);
    setVehiclesLoading(true);
    setBookingsLoading(true);
    setSlotLocksLoading(true);

    unsubs.push(
      onSnapshot(
        doc(db, 'userProfiles', uid),
        (snap) => {
          if (snap.exists()) {
            setUserProfile({ id: snap.id, ...(snap.data() as Omit<UserProfile, 'id'>) });
          } else {
            setUserProfile(null);
          }
        },
        (err) => reportListenerError(err, `userProfiles/${uid}`)
      )
    );

    const vehiclesQ = isAdmin
      ? collection(db, 'vehicles')
      : query(collection(db, 'vehicles'), where('userId', '==', uid));
    unsubs.push(
      onSnapshot(
        vehiclesQ,
        (snap) => {
          setVehicles(
            sortByCreatedDesc(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) }))
            )
          );
          setVehiclesLoading(false);
        },
        (err) => {
          setVehiclesLoading(false);
          reportListenerError(err, 'vehicles');
        }
      )
    );

    const bookingsQ = isAdmin
      ? collection(db, 'bookings')
      : query(collection(db, 'bookings'), where('userId', '==', uid));
    unsubs.push(
      onSnapshot(
        bookingsQ,
        (snap) => {
          setBookings(
            sortByCreatedDesc(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, 'id'>) }))
            )
          );
          setBookingsLoading(false);
        },
        (err) => {
          setBookingsLoading(false);
          reportListenerError(err, 'bookings');
        }
      )
    );

    const slotLocksQ = query(collection(db, 'slotLocks'), where('status', '==', 'Active'));
    unsubs.push(
      onSnapshot(
        slotLocksQ,
        (snap) => {
          setSlotLocks(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<SlotReservationLock, 'id'>),
            }))
          );
          setSlotLocksLoading(false);
        },
        (err) => {
          setSlotLocksLoading(false);
          reportListenerError(err, 'slotLocks');
        }
      )
    );

    const historyQ = isAdmin
      ? collection(db, 'parkingHistory')
      : query(collection(db, 'parkingHistory'), where('userId', '==', uid));
    unsubs.push(
      onSnapshot(
        historyQ,
        (snap) => {
          setParkingHistory(
            sortByCreatedDesc(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<ParkingHistoryRecord, 'id'>),
              }))
            )
          );
        },
        (err) => reportListenerError(err, 'parkingHistory')
      )
    );

    const paymentsQ = isAdmin
      ? collection(db, 'payments')
      : query(collection(db, 'payments'), where('userId', '==', uid));
    unsubs.push(
      onSnapshot(
        paymentsQ,
        (snap) => {
          setPayments(
            sortByCreatedDesc(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }))
            )
          );
        },
        (err) => reportListenerError(err, 'payments')
      )
    );

    const notifQ = isAdmin
      ? collection(db, 'notifications')
      : query(collection(db, 'notifications'), where('userId', 'in', [uid, 'ALL']));
    unsubs.push(
      onSnapshot(
        notifQ,
        (snap) => {
          setNotifications(
            sortByCreatedDesc(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<NotificationItem, 'id'>),
              }))
            )
          );
        },
        (err) => reportListenerError(err, 'notifications')
      )
    );

    const alertsQ = isAdmin
      ? collection(db, 'alerts')
      : query(collection(db, 'alerts'), where('userId', 'in', [uid, 'ALL']));
    unsubs.push(
      onSnapshot(
        alertsQ,
        (snap) => {
          setAlerts(
            sortByCreatedDesc(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<AlertItem, 'id'>),
              }))
            )
          );
        },
        (err) => reportListenerError(err, 'alerts')
      )
    );

    const trackingQ = isAdmin
      ? collection(db, 'trackingRecords')
      : query(collection(db, 'trackingRecords'), where('userId', '==', uid));
    unsubs.push(
      onSnapshot(
        trackingQ,
        (snap) => {
          setTrackingRecords(
            sortByCreatedDesc(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<TrackingRecord, 'id'>),
              }))
            )
          );
        },
        (err) => reportListenerError(err, 'trackingRecords')
      )
    );

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'users'),
          (snap) => {
            setUsers(
              sortByCreatedDesc(
                snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppUser, 'id'>) }))
              )
            );
          },
          (err) => reportListenerError(err, 'users')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'userProfiles'),
          (snap) => {
            setUserProfiles(
              sortByCreatedDesc(
                snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserProfile, 'id'>) }))
              )
            );
          },
          (err) => reportListenerError(err, 'userProfiles')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'contactMessages'),
          (snap) => {
            setContactMessages(
              sortByCreatedDesc(
                snap.docs.map((d) => ({
                  id: d.id,
                  ...(d.data() as Omit<ContactMessageItem, 'id'>),
                }))
              )
            );
          },
          (err) => reportListenerError(err, 'contactMessages')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'adminLogs'),
          (snap) => {
            setAdminLogs(
              sortByCreatedDesc(
                snap.docs.map((d) => ({
                  id: d.id,
                  ...(d.data() as Omit<AdminLog, 'id'>),
                }))
              )
            );
          },
          (err) => reportListenerError(err, 'adminLogs')
        )
      );
    } else {
      setUsers([]);
      setUserProfiles([]);
      setContactMessages([]);
      setAdminLogs([]);
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, firebaseUser, emailVerified, isAdmin]);

  return {
    locations,
    slots,
    slotLocks,
    locationsLoading,
    slotsLoading,
    vehiclesLoading,
    bookingsLoading,
    slotLocksLoading,
    settings,
    vehicles,
    bookings,
    parkingHistory,
    payments,
    notifications,
    alerts,
    userProfile,
    userProfiles,
    trackingRecords,
    users,
    contactMessages,
    adminLogs,
    dataError,
  };
}
