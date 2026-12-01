import { CheckCircle2, Cpu, Database, Lock } from 'lucide-react';
import facilitySensorImg from '../assets/images/facility_sensor_bay_1795685308429.jpg';
import { AppPageId } from '../types';

export function AboutPage({ onNavigate }: { onNavigate: (page: AppPageId) => void }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">
            About SmartPark AI
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-slate-900 sm:text-4xl">
            Engineered for Smart Campus &amp; Urban Mobility
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-600">
            SmartPark AI eliminates wasted fuel and congestion caused by drivers circling full
            garages. Designed as a full-stack Software Construction &amp; Development system, it
            connects real-time Firebase Firestore availability, strict role-based security rules,
            simulated GPS vehicle tracking, and server-side Gemini AI recommendations in one unified
            portal.
          </p>

          <div className="mt-6 space-y-3">
            <div className="flex items-start gap-3">
              <Database className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Real-Time Cloud Persistence</h2>
                <p className="text-xs text-slate-600">
                  Every booking, slot transition, vehicle record, and payment receipt is persisted
                  atomically in Firebase Firestore.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Role-Based Access Isolation</h2>
                <p className="text-xs text-slate-600">
                  Normal users only view and manage their own vehicles, bookings, and alerts, while
                  Administrators oversee locations, slots, users, and revenue analytics.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Cpu className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">AI + IoT Extensibility</h2>
                <p className="text-xs text-slate-600">
                  Simulated GPS telemetry and simulated checkout workflows are cleanly abstracted so
                  physical ANPR cameras or payment gateways can plug in seamlessly later.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-7 flex gap-3">
            <button
              type="button"
              onClick={() => onNavigate('features')}
              className="rounded-lg bg-[#0B132B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Explore All Features
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Contact Team
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <img
              src={facilitySensorImg}
              alt="Overhead parking bay occupancy sensors inside SmartPark AI garage"
              referrerPolicy="no-referrer"
              className="aspect-[16/10] w-full object-cover"
            />
            <div className="border-t border-slate-100 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Smart Sensor Ready Architecture
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Interactive Leaflet telemetry tracks simulated arrivals, parked status, and facility
                exit logs.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
