import {
  BarChart3,
  Bell,
  Bot,
  CalendarCheck,
  Car,
  CreditCard,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { AppPageId } from '../types';

const FEATURE_CARDS = [
  {
    icon: MapPin,
    title: 'Multi-Location Parking Directory',
    desc: 'Browse open parking decks with hourly rates, coordinates, and live bay capacity counts.',
  },
  {
    icon: CalendarCheck,
    title: 'Double-Booking Prevention',
    desc: 'Time-window slot locks and atomic Firestore write batches block overlapping reservations.',
  },
  {
    icon: Car,
    title: 'Vehicle Fleet Registration',
    desc: 'Register Cars, Bikes, and Electric Vehicles with uppercase license plate validation and duplicate checks.',
  },
  {
    icon: Bot,
    title: 'Gemini AI Smart Advisor',
    desc: 'Server-side AI evaluates live slot availability, EV readiness, and pricing to guide drivers.',
  },
  {
    icon: BarChart3,
    title: 'Admin Analytics with Recharts',
    desc: 'Visualize daily bookings, monthly simulated revenue, slot distribution, and user growth.',
  },
  {
    icon: CreditCard,
    title: 'Simulated Billing & Refunds',
    desc: 'Automatic fee calculation, printable digital receipts, and automatic refunds on cancellation.',
  },
  {
    icon: Bell,
    title: 'Automated Alerts & Broadcasts',
    desc: 'Receive instant booking confirmations, cancellation updates, and admin announcements.',
  },
  {
    icon: ShieldCheck,
    title: 'Strict Firestore RBAC Security',
    desc: 'Verified email enforcement, owner-only document isolation, and protected Admin settings.',
  },
];

export function FeaturesPage({ onNavigate }: { onNavigate: (page: AppPageId) => void }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">
          Platform Capabilities
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-slate-900">
          Everything Needed for Intelligent Parking Operations
        </h1>
        <p className="mt-3 text-sm text-slate-600">
          Built end-to-end with React, TypeScript, Tailwind CSS, Firebase Firestore, Recharts,
          Leaflet, and Google Gemini.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURE_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B132B] text-emerald-400">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-sm font-bold text-slate-900">{card.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{card.desc}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#0B132B] p-6 text-white">
        <div>
          <h2 className="font-display text-lg font-bold">Ready to test SmartPark AI live?</h2>
          <p className="mt-1 text-xs text-slate-300">
            Sign in with Google or register to book a slot and test simulated vehicle telemetry.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="rounded-lg bg-emerald-500 px-5 py-2.5 text-xs font-bold text-[#0B132B] hover:bg-emerald-400"
        >
          Launch Portal
        </button>
      </div>
    </div>
  );
}
