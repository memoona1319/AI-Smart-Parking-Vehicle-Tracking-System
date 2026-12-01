import { useState } from 'react';
import { useAuth } from './context/AuthContext';
import { useFirestoreData } from './hooks/useFirestoreData';
import { DashboardLayout } from './layouts/DashboardLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { AboutPage } from './pages/AboutPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { BookParkingPage } from './pages/BookParkingPage';
import { ContactPage } from './pages/ContactPage';
import { FeaturesPage } from './pages/FeaturesPage';
import { HomePage } from './pages/HomePage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { LoginPage } from './pages/LoginPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { ParkingHistoryPage } from './pages/ParkingHistoryPage';
import { ParkingLocationsPage } from './pages/ParkingLocationsPage';
import { PaymentManagementPage } from './pages/PaymentManagementPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { SlotManagementPage } from './pages/SlotManagementPage';
import { UserDashboardPage } from './pages/UserDashboardPage';
import { VehicleManagementPage } from './pages/VehicleManagementPage';
import { VehicleTrackingPage } from './pages/VehicleTrackingPage';
import { AppPageId } from './types';

const PUBLIC_PAGES: AppPageId[] = [
  'home',
  'about',
  'features',
  'how-it-works',
  'contact',
  'login',
  'register',
];

const ADMIN_ONLY_PAGES: AppPageId[] = ['admin-dashboard', 'admin-settings'];

const PAGE_TITLES: Record<AppPageId, string> = {
  home: 'Home',
  about: 'About Us',
  features: 'Features',
  'how-it-works': 'How It Works',
  contact: 'Contact Us',
  login: 'Sign In',
  register: 'Register',
  'user-dashboard': 'User Dashboard',
  'admin-dashboard': 'Admin Dashboard & Analytics',
  'parking-locations': 'Parking Locations',
  'slot-management': 'Parking Slot Management',
  'vehicle-management': 'Vehicle Management',
  'book-parking': 'Book Parking Slot',
  'my-bookings': 'My Bookings',
  'vehicle-tracking': 'Vehicle Tracking (Simulated GPS)',
  'payment-management': 'Payment Management',
  'parking-history': 'Parking History',
  'user-profile': 'User Profile & Notifications',
  'admin-settings': 'Admin Settings & User Control',
};

export default function App() {
  const { firebaseUser, authReady, isAdmin } = useAuth();
  const data = useFirestoreData();

  const [currentPage, setCurrentPage] = useState<AppPageId>('home');
  const [preselectedSlotId, setPreselectedSlotId] = useState<string | null>(null);

  function handleNavigate(page: AppPageId, slotId?: string) {
    if (slotId) {
      setPreselectedSlotId(slotId);
    } else if (page !== 'book-parking') {
      setPreselectedSlotId(null);
    }
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#0B132B] border-t-emerald-500" />
          <p className="mt-3 text-xs font-medium text-slate-600">
            Initializing SmartPark AI...
          </p>
        </div>
      </div>
    );
  }

  // Protected route guard
  let effectivePage: AppPageId = currentPage;
  if (!PUBLIC_PAGES.includes(effectivePage) && !firebaseUser) {
    effectivePage = 'login';
  } else if (ADMIN_ONLY_PAGES.includes(effectivePage) && !isAdmin) {
    effectivePage = 'user-dashboard';
  }

  if (PUBLIC_PAGES.includes(effectivePage)) {
    return (
      <PublicLayout currentPage={effectivePage} onNavigate={handleNavigate}>
        {effectivePage === 'home' && (
          <HomePage
            locations={data.locations}
            slots={data.slots}
            onNavigate={handleNavigate}
          />
        )}
        {effectivePage === 'about' && <AboutPage onNavigate={handleNavigate} />}
        {effectivePage === 'features' && <FeaturesPage onNavigate={handleNavigate} />}
        {effectivePage === 'how-it-works' && <HowItWorksPage onNavigate={handleNavigate} />}
        {effectivePage === 'contact' && <ContactPage />}
        {effectivePage === 'login' && <LoginPage onNavigate={handleNavigate} />}
        {effectivePage === 'register' && <RegisterPage onNavigate={handleNavigate} />}
      </PublicLayout>
    );
  }

  return (
    <DashboardLayout
      currentPage={effectivePage}
      onNavigate={handleNavigate}
      notifications={data.notifications}
      alerts={data.alerts}
      userProfile={data.userProfile}
      pageTitle={PAGE_TITLES[effectivePage]}
    >
      {data.dataError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          Firestore connection notice: {data.dataError}
        </div>
      )}

      {effectivePage === 'user-dashboard' && (
        <UserDashboardPage
          locations={data.locations}
          slots={data.slots}
          vehicles={data.vehicles}
          bookings={data.bookings}
          parkingHistory={data.parkingHistory}
          payments={data.payments}
          trackingRecords={data.trackingRecords}
          notifications={data.notifications}
          alerts={data.alerts}
          onNavigate={handleNavigate}
        />
      )}
      {effectivePage === 'admin-dashboard' && (
        <AdminDashboardPage
          users={data.users}
          vehicles={data.vehicles}
          locations={data.locations}
          slots={data.slots}
          bookings={data.bookings}
          parkingHistory={data.parkingHistory}
          payments={data.payments}
          adminLogs={data.adminLogs}
          dataLoading={
            data.locationsLoading ||
            data.slotsLoading ||
            data.vehiclesLoading ||
            data.bookingsLoading
          }
        />
      )}
      {effectivePage === 'parking-locations' && (
        <ParkingLocationsPage locations={data.locations} slots={data.slots} />
      )}
      {effectivePage === 'slot-management' && (
        <SlotManagementPage
          locations={data.locations}
          slots={data.slots}
          onNavigate={handleNavigate}
        />
      )}
      {effectivePage === 'vehicle-management' && (
        <VehicleManagementPage vehicles={data.vehicles} />
      )}
      {effectivePage === 'book-parking' && (
        <BookParkingPage
          locations={data.locations}
          slots={data.slots}
          vehicles={data.vehicles}
          slotLocks={data.slotLocks}
          bookings={data.bookings}
          locationsLoading={data.locationsLoading}
          slotsLoading={data.slotsLoading}
          vehiclesLoading={data.vehiclesLoading}
          slotLocksLoading={data.slotLocksLoading}
          dataError={data.dataError}
          preselectedSlotId={preselectedSlotId}
          onNavigate={handleNavigate}
        />
      )}
      {effectivePage === 'my-bookings' && (
        <MyBookingsPage bookings={data.bookings} payments={data.payments} />
      )}
      {effectivePage === 'vehicle-tracking' && (
        <VehicleTrackingPage
          locations={data.locations}
          slots={data.slots}
          vehicles={data.vehicles}
          trackingRecords={data.trackingRecords}
        />
      )}
      {effectivePage === 'payment-management' && (
        <PaymentManagementPage payments={data.payments} />
      )}
      {effectivePage === 'parking-history' && (
        <ParkingHistoryPage
          parkingHistory={data.parkingHistory}
          bookings={data.bookings}
          payments={data.payments}
          locations={data.locations}
          trackingRecords={data.trackingRecords}
        />
      )}
      {effectivePage === 'user-profile' && (
        <ProfilePage
          userProfile={data.userProfile}
          notifications={data.notifications}
          alerts={data.alerts}
          vehicles={data.vehicles}
          bookings={data.bookings}
          parkingHistory={data.parkingHistory}
          payments={data.payments}
          onNavigate={handleNavigate}
        />
      )}
      {effectivePage === 'admin-settings' && (
        <AdminSettingsPage
          users={data.users}
          settings={data.settings}
          contactMessages={data.contactMessages}
          adminLogs={data.adminLogs}
        />
      )}
    </DashboardLayout>
  );
}
