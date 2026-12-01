import { AppPageId } from '../types';

const STEPS = [
  {
    step: '01',
    title: 'Register & Verify Account',
    desc: 'Create an account with Google Sign-In or Email & Password. Verified drivers unlock full Firestore vehicle and reservation access.',
  },
  {
    step: '02',
    title: 'Register Your Vehicles',
    desc: 'Add Cars, Bikes, or Electric Vehicles with validated license plates so bookings link directly to your fleet.',
  },
  {
    step: '03',
    title: 'Ask Gemini AI or Browse Live Slots',
    desc: 'Use the AI Parking Assistant to find the best value bay or filter available slots by facility and vehicle category.',
  },
  {
    step: '04',
    title: 'Book with Double-Booking Protection',
    desc: 'Pick date, arrival time, and duration. SmartPark AI checks overlapping reservation locks and updates the slot to Reserved atomically.',
  },
  {
    step: '05',
    title: 'Track Arrival & Manage Payments',
    desc: 'Simulate GPS entry/parked/exit telemetry on the Leaflet map, inspect receipts, or cancel eligible bookings for automatic release.',
  },
];

export function HowItWorksPage({ onNavigate }: { onNavigate: (page: AppPageId) => void }) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">
          Workflow Walkthrough
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-slate-900">
          How SmartPark AI Works
        </h1>
        <p className="mt-3 text-sm text-slate-600">
          From account registration to real-time slot locking and vehicle telemetry in five clear
          stages.
        </p>
      </div>

      <div className="mt-8 space-y-4">
        {STEPS.map((item) => (
          <div
            key={item.step}
            className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0B132B] font-mono text-sm font-bold text-emerald-400">
              {item.step}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{item.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 flex gap-3">
        <button
          type="button"
          onClick={() => onNavigate('register')}
          className="rounded-lg bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
        >
          Get Started Now
        </button>
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Back to Home
        </button>
      </div>
    </div>
  );
}
