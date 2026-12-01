import { FormEvent, useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { submitContactMessage } from '../services/firestoreService';
import { parseFirestoreErrorMessage } from '../utils/formatters';
import { isValidEmail } from '../utils/validators';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSent(false);

    if (name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (message.trim().length < 5) {
      setError('Please enter a message of at least 5 characters.');
      return;
    }

    setBusy(true);
    try {
      await submitContactMessage({ name, email, message });
      setSent(true);
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">
            Support &amp; Inquiries
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-slate-900">Contact Us</h1>
          <p className="mt-3 text-sm text-slate-600">
            Have questions about campus parking decks, fleet onboarding, or administrator access?
            Send a message directly to the SmartPark AI Admin inbox.
          </p>

          <div className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3 text-xs text-slate-700">
              <Mail className="h-4 w-4 text-emerald-600" />
              <span>support@smartpark-ai.edu</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-700">
              <Phone className="h-4 w-4 text-emerald-600" />
              <span>+1 (555) 234-8900</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-700">
              <MapPin className="h-4 w-4 text-emerald-600" />
              <span>100 University Blvd, Engineering Sector</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <h2 className="text-base font-bold text-slate-900">Send a Direct Message</h2>
          <p className="mt-1 text-xs text-slate-500">
            Messages are persisted in Firestore and reviewed inside Admin Settings.
          </p>

          {sent && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Thank you! Your message has been saved for the SmartPark AI administrators.
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Alex Morgan"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="driver@university.edu"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Message</label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                placeholder="Describe your parking or technical inquiry..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#0B132B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {busy ? 'Sending...' : 'Submit Message'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
