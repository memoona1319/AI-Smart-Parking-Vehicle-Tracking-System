import { ReactNode, useState } from 'react';
import {
  Bell,
  CalendarCheck,
  Car,
  CreditCard,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Navigation,
  ParkingSquare,
  Settings,
  ShieldCheck,
  Ticket,
  User,
  X,
} from 'lucide-react';
import adminAvatar from '../assets/images/avatar_admin_manager_1795685308291.jpg';
import userAvatar from '../assets/images/avatar_user_driver_1795685306756.jpg';
import { useAuth } from '../context/AuthContext';
import { AlertItem, AppPageId, NotificationItem, UserProfile } from '../types';

interface DashboardLayoutProps {
  currentPage: AppPageId;
  onNavigate: (page: AppPageId) => void;
  notifications: NotificationItem[];
  alerts?: AlertItem[];
  userProfile?: UserProfile | null;
  pageTitle: string;
  children: ReactNode;
}

interface NavItem {
  id: AppPageId;
  label: string;
  icon: ReactNode;
  adminOnly?: boolean;
}

export function DashboardLayout({
  currentPage,
  onNavigate,
  notifications,
  alerts = [],
  userProfile,
  pageTitle,
  children,
}: DashboardLayoutProps) {
  const {
    appUser,
    isAdmin,
    emailVerified,
    authError,
    clearAuthError,
    resendVerificationEmail,
    refreshVerification,
    logout,
  } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);

  const unreadCount =
    alerts.length > 0
      ? alerts.filter((a) => !a.isRead).length
      : notifications.filter((n) => !n.isRead).length;

  const navItems: NavItem[] = [
    ...(isAdmin
      ? [
          {
            id: 'admin-dashboard' as AppPageId,
            label: 'Admin Dashboard',
            icon: <ShieldCheck className="h-4 w-4" />,
            adminOnly: true,
          },
        ]
      : []),
    {
      id: 'user-dashboard',
      label: isAdmin ? 'Driver View' : 'User Dashboard',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: 'parking-locations',
      label: 'Parking Locations',
      icon: <MapPin className="h-4 w-4" />,
    },
    {
      id: 'slot-management',
      label: isAdmin ? 'Slot Management' : 'Parking Slots',
      icon: <ParkingSquare className="h-4 w-4" />,
    },
    {
      id: 'book-parking',
      label: 'Book Parking',
      icon: <Ticket className="h-4 w-4" />,
    },
    {
      id: 'my-bookings',
      label: isAdmin ? 'All Bookings' : 'My Bookings',
      icon: <CalendarCheck className="h-4 w-4" />,
    },
    {
      id: 'vehicle-management',
      label: 'Vehicle Management',
      icon: <Car className="h-4 w-4" />,
    },
    {
      id: 'vehicle-tracking',
      label: 'Vehicle Tracking',
      icon: <Navigation className="h-4 w-4" />,
    },
    {
      id: 'payment-management',
      label: isAdmin ? 'Payment Management' : 'Payments',
      icon: <CreditCard className="h-4 w-4" />,
    },
    {
      id: 'parking-history',
      label: 'Parking History',
      icon: <History className="h-4 w-4" />,
    },
    {
      id: 'user-profile',
      label: 'Profile & Alerts',
      icon: <User className="h-4 w-4" />,
    },
    ...(isAdmin
      ? [
          {
            id: 'admin-settings' as AppPageId,
            label: 'Admin Settings',
            icon: <Settings className="h-4 w-4" />,
            adminOnly: true,
          },
        ]
      : []),
  ];

  async function handleRefreshVerify() {
    setVerifyFeedback(null);
    setVerifyBusy(true);
    try {
      const verified = await refreshVerification();
      setVerifyFeedback(
        verified
          ? 'Email verified! Database access is now active.'
          : 'Still waiting for email verification click. Check your inbox or spam folder.'
      );
    } catch (err) {
      setVerifyFeedback(
        err instanceof Error ? err.message : 'Unable to refresh verification status right now.'
      );
    } finally {
      setVerifyBusy(false);
    }
  }

  async function handleResendVerify() {
    setVerifyFeedback(null);
    setVerifyBusy(true);
    try {
      await resendVerificationEmail();
      setVerifyFeedback('Verification email re-sent. Click the link and then press Refresh Status.');
    } catch (err) {
      setVerifyFeedback(
        err instanceof Error ? err.message : 'Unable to resend verification email right now.'
      );
    } finally {
      setVerifyBusy(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0B132B] text-white">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 text-left"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-[#0B132B]">
            <ParkingSquare className="h-4 w-4" />
          </span>
          <div>
            <span className="block font-display text-sm font-bold text-white">SmartPark AI</span>
            <span className="block text-[10px] uppercase tracking-wider text-emerald-400">
              {isAdmin ? 'Admin Console' : 'Driver Portal'}
            </span>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setSidebarOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                active
                  ? 'bg-emerald-500 font-semibold text-[#0B132B]'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-3 space-y-1.5">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <Home className="h-4 w-4" />
          Public Website
        </button>
        <button
          type="button"
          onClick={async () => {
            await logout();
            onNavigate('home');
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-950/50 hover:text-red-200"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-950/60"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h1 className="font-display text-base font-bold text-slate-900 sm:text-lg">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('user-profile')}
              className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('user-profile')}
              className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-2.5 py-1.5 hover:bg-slate-50"
            >
              <img
                src={userProfile?.profileImage || (isAdmin ? adminAvatar : userAvatar)}
                alt={appUser?.fullName || 'Account avatar'}
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-full object-cover"
              />
              <div className="hidden text-left sm:block">
                <p className="text-xs font-semibold text-slate-900">
                  {appUser?.fullName || 'Driver'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {isAdmin ? 'Administrator' : 'Driver Account'}
                </p>
              </div>
            </button>
          </div>
        </header>

        {!emailVerified && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-amber-900">
                <span className="font-bold">Email Verification Required:</span> Please verify your
                email address to unlock Firestore bookings, vehicles, and tracking writes (or sign in
                with Google for instant verified access).
                {verifyFeedback && <span className="ml-2 font-semibold">{verifyFeedback}</span>}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={verifyBusy}
                  onClick={handleResendVerify}
                  className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                >
                  Resend Email
                </button>
                <button
                  type="button"
                  disabled={verifyBusy}
                  onClick={handleRefreshVerify}
                  className="rounded-md bg-[#0B132B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {verifyBusy ? 'Checking...' : 'Refresh Status'}
                </button>
              </div>
            </div>
          </div>
        )}

        {authError && (
          <div className="border-b border-red-200 bg-red-50 px-4 py-2.5 sm:px-6">
            <div className="flex items-center justify-between gap-3 text-xs text-red-800">
              <span>
                <strong className="font-semibold">Account Sync Notice:</strong> {authError}
              </span>
              <button
                type="button"
                onClick={clearAuthError}
                className="rounded px-2 py-0.5 font-semibold text-red-700 hover:bg-red-100"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
