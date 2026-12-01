import { ArrowRight, Bot, Car, CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';
import heroParkingImg from '../assets/images/hero_smart_parking_1795685307256.jpg';
import { SlotBadge } from '../components/SlotBadge';
import { TrackingMap } from '../components/TrackingMap';
import { useAuth } from '../context/AuthContext';
import { AppPageId, ParkingLocation, ParkingSlot } from '../types';

interface HomePageProps {
  locations: ParkingLocation[];
  slots: ParkingSlot[];
  onNavigate: (page: AppPageId) => void;
}

export function HomePage({ locations, slots, onNavigate }: HomePageProps) {
  const { firebaseUser, isAdmin } = useAuth();

  const availableCount = slots.filter((s) => s.status === 'Available').length;
  const reservedCount = slots.filter((s) => s.status === 'Reserved').length;
  const occupiedCount = slots.filter((s) => s.status === 'Occupied').length;

  return (
    <div>
      {/* Dark Navy Hero */}
      <section className="bg-[#0B132B] text-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
              AI Smart Parking &amp; Vehicle Tracking System
            </p>
            <h1 className="mt-3 font-display text-3xl font-bold leading-tight text-white sm:text-5xl">
              Smart Parking, Easy Tracking, Better Future.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Locate open bays in real time, prevent double bookings with atomic reservation locks,
              track vehicle check-ins on an interactive map, and receive Gemini AI slot
              recommendations across every campus facility.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  onNavigate(firebaseUser ? 'book-parking' : 'login')
                }
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-3 text-sm font-bold text-[#0B132B] transition hover:bg-emerald-400"
              >
                {firebaseUser ? 'Book a Slot Now' : 'Sign In & Book Slot'}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    firebaseUser
                      ? isAdmin
                        ? 'admin-dashboard'
                        : 'user-dashboard'
                      : 'register'
                  )
                }
                className="rounded-lg border border-slate-600 px-5 py-3 text-sm font-semibold text-white transition hover:border-slate-400"
              >
                {firebaseUser ? 'Open Dashboard' : 'Create Driver Account'}
              </button>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-slate-800 pt-6">
              <div>
                <p className="font-display text-2xl font-bold text-emerald-400 tabular-nums">
                  {availableCount}
                </p>
                <p className="text-xs text-slate-400">Available Slots</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-white tabular-nums">
                  {locations.length}
                </p>
                <p className="text-xs text-slate-400">Active Facilities</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-amber-400 tabular-nums">
                  {reservedCount + occupiedCount}
                </p>
                <p className="text-xs text-slate-400">Booked / Occupied</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-900">
              <img
                src={heroParkingImg}
                alt="SmartPark AI illuminated parking facility with digital bay guidance"
                referrerPolicy="no-referrer"
                className="aspect-[16/10] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <MapPin className="h-6 w-6 text-emerald-600" />
            <h2 className="mt-3 text-sm font-bold text-slate-900">Live Slot Visibility</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Real-time Firestore updates separate Available, Reserved, and Occupied slots across Car,
              Bike, and EV categories.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <ShieldCheck className="h-6 w-6 text-emerald-600" />
            <h2 className="mt-3 text-sm font-bold text-slate-900">Atomic Booking Locks</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Overlap window checks and batched slot reservation locks prevent double bookings on the
              same slot.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <Car className="h-6 w-6 text-emerald-600" />
            <h2 className="mt-3 text-sm font-bold text-slate-900">Simulated GPS Tracking</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Monitor vehicle arrivals, gate entry times, and bay coordinates on an interactive
              Leaflet map.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <Bot className="h-6 w-6 text-emerald-600" />
            <h2 className="mt-3 text-sm font-bold text-slate-900">Gemini AI Advisor</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Server-side Gemini recommendations suggest the cheapest, closest, or EV-ready bay for
              your duration.
            </p>
          </div>
        </div>
      </section>

      {/* Live Map + Live Slot Preview */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <TrackingMap locations={locations} slots={slots} heightClass="h-96" />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Live Slot Directory</h2>
                <p className="text-xs text-slate-500">
                  Synced from Firestore &middot; {slots.length} total bays
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(firebaseUser ? 'slot-management' : 'login')}
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Explore All
              </button>
            </div>

            {slots.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                No parking facilities initialized yet. Sign in as Admin to seed sample parking
                decks and slots in one click.
              </div>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {slots.slice(0, 6).map((slot) => (
                  <div key={slot.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {slot.slotNumber} &middot; {slot.locationName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {slot.vehicleType} &middot; {slot.floorLevel} &middot; $
                        {Number(slot.pricePerHour || 0).toFixed(2)}/hr
                      </p>
                    </div>
                    <SlotBadge status={slot.status} />
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              <div className="flex items-center gap-2 font-semibold text-slate-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Ready for campus demonstration
              </div>
              <p className="mt-1">
                Sign in with Google or register a driver account to manage vehicles, reserve slots,
                and run simulated GPS telemetry.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
