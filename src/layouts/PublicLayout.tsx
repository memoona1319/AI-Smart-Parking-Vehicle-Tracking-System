import { ReactNode, useState } from 'react';
import { Menu, ParkingSquare, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppPageId } from '../types';

interface PublicLayoutProps {
  currentPage: AppPageId;
  onNavigate: (page: AppPageId) => void;
  children: ReactNode;
}

const PUBLIC_NAV: Array<{ id: AppPageId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About Us' },
  { id: 'features', label: 'Features' },
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'contact', label: 'Contact' },
];

export function PublicLayout({ currentPage, onNavigate, children }: PublicLayoutProps) {
  const { firebaseUser, isAdmin } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#0B132B] text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 text-[#0B132B]">
              <ParkingSquare className="h-5 w-5" />
            </span>
            <div>
              <span className="block font-display text-base font-bold tracking-tight text-white">
                SmartPark AI
              </span>
              <span className="hidden text-[11px] text-slate-400 sm:block">
                Smart Parking, Easy Tracking, Better Future.
              </span>
            </div>
          </button>

          <nav className="hidden items-center gap-6 md:flex">
            {PUBLIC_NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`whitespace-nowrap text-sm font-medium transition ${
                  currentPage === item.id
                    ? 'text-emerald-400'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {firebaseUser ? (
              <button
                type="button"
                onClick={() => onNavigate(isAdmin ? 'admin-dashboard' : 'user-dashboard')}
                className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-[#0B132B] transition hover:bg-emerald-400"
              >
                {isAdmin ? 'Admin Console' : 'User Dashboard'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-[#0B132B] transition hover:bg-emerald-400"
                >
                  Register
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 md:hidden"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-800 bg-[#0F172A] px-4 py-3 md:hidden">
            <div className="flex flex-col gap-2">
              {PUBLIC_NAV.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    setMobileOpen(false);
                  }}
                  className={`rounded-lg px-3 py-2 text-left text-sm font-medium ${
                    currentPage === item.id
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'text-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <div className="mt-2 flex gap-2 border-t border-slate-800 pt-3">
                {firebaseUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(isAdmin ? 'admin-dashboard' : 'user-dashboard');
                      setMobileOpen(false);
                    }}
                    className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-[#0B132B]"
                  >
                    Open Dashboard
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('login');
                        setMobileOpen(false);
                      }}
                      className="flex-1 rounded-lg border border-slate-700 py-2 text-xs font-semibold text-white"
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('register');
                        setMobileOpen(false);
                      }}
                      className="flex-1 rounded-lg bg-emerald-500 py-2 text-xs font-bold text-[#0B132B]"
                    >
                      Register
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="font-display text-sm font-bold text-slate-900">SmartPark AI</p>
            <p className="text-xs text-slate-500">
              AI Smart Parking &amp; Vehicle Tracking System &middot; Smart Parking, Easy Tracking, Better Future.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-600">
            {PUBLIC_NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="hover:text-emerald-600"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
