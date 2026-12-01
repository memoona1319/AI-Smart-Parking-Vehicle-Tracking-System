import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import {
  Bell,
  Camera,
  CheckCheck,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import adminAvatar from '../assets/images/avatar_admin_manager_1795685308291.jpg';
import userAvatar from '../assets/images/avatar_user_driver_1795685306756.jpg';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import {
  clearReadAlerts,
  deactivateOwnProfile,
  deleteAlertRecord,
  markAlertRead,
  markAllAlertsRead,
  markNotificationRead,
  updateExtendedUserProfile,
  uploadProfilePicture,
} from '../services/firestoreService';
import {
  AlertItem,
  AppPageId,
  Booking,
  NotificationItem,
  ParkingHistoryRecord,
  PaymentRecord,
  UserProfile,
  Vehicle,
} from '../types';
import {
  formatCurrency,
  formatTimestamp,
  parseFirestoreErrorMessage,
  timestampToDateKey,
} from '../utils/formatters';

interface ProfilePageProps {
  userProfile: UserProfile | null;
  notifications: NotificationItem[];
  alerts: AlertItem[];
  vehicles: Vehicle[];
  bookings: Booking[];
  parkingHistory: ParkingHistoryRecord[];
  payments: PaymentRecord[];
  onNavigate: (page: AppPageId) => void;
}

export function ProfilePage({
  userProfile,
  notifications,
  alerts,
  vehicles,
  bookings,
  parkingHistory,
  payments,
  onNavigate,
}: ProfilePageProps) {
  const { appUser, isAdmin, emailVerified, updateUserPassword, sendResetEmail, logout } = useAuth();

  const myUid = appUser?.uid || '';
  const myVehiclesCount = vehicles.filter((v) => v.userId === myUid).length;
  const myBookingsCount = bookings.filter((b) => b.userId === myUid).length;
  const myCompletedCount = parkingHistory.filter((h) => h.userId === myUid).length;
  const myTotalExpenses = payments
    .filter((p) => p.userId === myUid && p.status === 'Paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  // Profile Form State
  const [editMode, setEditMode] = useState(false);
  const [fullName, setFullName] = useState(userProfile?.fullName || appUser?.fullName || '');
  const [phoneNumber, setPhoneNumber] = useState(userProfile?.phoneNumber || appUser?.phone || '');
  const [profileImage, setProfileImage] = useState(userProfile?.profileImage || '');
  const [gender, setGender] = useState<UserProfile['gender']>(
    userProfile?.gender || 'Prefer not to say'
  );
  const [dateOfBirth, setDateOfBirth] = useState(userProfile?.dateOfBirth || '');
  const [address, setAddress] = useState(userProfile?.address || '');
  const [city, setCity] = useState(userProfile?.city || '');
  const [country, setCountry] = useState(userProfile?.country || '');
  const [postalCode, setPostalCode] = useState(userProfile?.postalCode || '');

  // Password Change State
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Alerts Filter State
  const [alertSearch, setAlertSearch] = useState('');
  const [alertTypeFilter, setAlertTypeFilter] = useState('ALL');
  const [alertReadFilter, setAlertReadFilter] = useState<'ALL' | 'UNREAD' | 'READ'>('ALL');
  const [alertDateFilter, setAlertDateFilter] = useState('');

  const [busy, setBusy] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  useEffect(() => {
    setFullName(userProfile?.fullName || appUser?.fullName || '');
    setPhoneNumber(userProfile?.phoneNumber || appUser?.phone || '');
    setProfileImage(userProfile?.profileImage || '');
    setGender(userProfile?.gender || 'Prefer not to say');
    setDateOfBirth(userProfile?.dateOfBirth || '');
    setAddress(userProfile?.address || '');
    setCity(userProfile?.city || '');
    setCountry(userProfile?.country || '');
    setPostalCode(userProfile?.postalCode || '');
  }, [userProfile, appUser]);

  async function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !appUser) return;
    setUploadingPhoto(true);
    setError(null);
    setSavedMsg(null);
    try {
      const url = await uploadProfilePicture(appUser.uid, file);
      setProfileImage(url);
      await updateExtendedUserProfile(appUser.uid, {
        fullName: fullName || appUser.fullName,
        phoneNumber: phoneNumber || appUser.phone,
        profileImage: url,
        gender,
        dateOfBirth,
        address,
        city,
        country,
        postalCode,
      });
      setSavedMsg('Profile picture uploaded and saved to Firestore.');
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!appUser || !emailVerified) return;
    setError(null);
    setSavedMsg(null);

    const trimmedName = fullName.trim();
    const trimmedPhone = phoneNumber.trim();
    if (trimmedName.length < 2 || trimmedName.length > 120) {
      setError('Full name must be between 2 and 120 characters.');
      return;
    }
    if (trimmedPhone.length < 3 || trimmedPhone.length > 30) {
      setError('Phone number must be between 3 and 30 characters.');
      return;
    }

    setBusy(true);
    try {
      await updateExtendedUserProfile(appUser.uid, {
        fullName: trimmedName,
        phoneNumber: trimmedPhone,
        profileImage,
        gender,
        dateOfBirth,
        address,
        city,
        country,
        postalCode,
      });
      setEditMode(false);
      setSavedMsg('Profile updated and synchronized in Firestore.');
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setBusy(true);
    try {
      await updateUserPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswordForm(false);
      setSavedMsg('Password updated successfully via Firebase Authentication.');
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSendPasswordReset() {
    if (!appUser?.email) return;
    setBusy(true);
    setError(null);
    try {
      await sendResetEmail(appUser.email);
      setSavedMsg(`Password reset email sent to ${appUser.email}.`);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDeactivate() {
    if (!appUser) return;
    setBusy(true);
    setError(null);
    try {
      await deactivateOwnProfile(appUser.uid);
      setConfirmDeactivate(false);
      await logout();
      onNavigate('home');
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
      setBusy(false);
    }
  }

  // Alert Actions
  async function handleToggleAlertRead(a: AlertItem) {
    if (a.userId !== appUser?.uid && !isAdmin) return;
    try {
      await markAlertRead(a.id, !a.isRead);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    }
  }

  async function handleMarkAllRead() {
    const unreadOwnedIds = alerts
      .filter((a) => !a.isRead && (a.userId === appUser?.uid || isAdmin))
      .map((a) => a.id);
    if (unreadOwnedIds.length === 0) return;
    setBusy(true);
    try {
      await markAllAlertsRead(unreadOwnedIds);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAlert(a: AlertItem) {
    if (a.userId !== appUser?.uid && !isAdmin) return;
    try {
      await deleteAlertRecord(a.id);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    }
  }

  async function handleClearRead() {
    const readOwnedIds = alerts
      .filter((a) => a.isRead && (a.userId === appUser?.uid || isAdmin))
      .map((a) => a.id);
    if (readOwnedIds.length === 0) return;
    setBusy(true);
    try {
      await clearReadAlerts(readOwnedIds);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkLegacyRead(n: NotificationItem) {
    if (n.userId !== appUser?.uid || n.isRead) return;
    try {
      await markNotificationRead(n.id);
    } catch {
      // Ignore broadcast updates by non-admins
    }
  }

  const filteredAlerts = alerts.filter((a) => {
    if (alertTypeFilter !== 'ALL' && a.alertType !== alertTypeFilter) return false;
    if (alertReadFilter === 'UNREAD' && a.isRead) return false;
    if (alertReadFilter === 'READ' && !a.isRead) return false;
    if (alertDateFilter && timestampToDateKey(a.createdAt) !== alertDateFilter) return false;
    if (alertSearch.trim()) {
      const q = alertSearch.toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        a.message.toLowerCase().includes(q) ||
        a.alertType.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const unreadAlertsCount = alerts.filter((a) => !a.isRead).length;

  function priorityBadgeClass(priority: AlertItem['priority']): string {
    switch (priority) {
      case 'Urgent':
        return 'border-red-200 bg-red-50 text-red-700';
      case 'High':
        return 'border-amber-200 bg-amber-50 text-amber-800';
      case 'Medium':
        return 'border-emerald-200 bg-emerald-50 text-emerald-700';
      default:
        return 'border-slate-200 bg-slate-50 text-slate-600';
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: User Profile & Account Controls */}
      <div className="space-y-6 lg:col-span-5">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="relative">
                <img
                  src={profileImage || (isAdmin ? adminAvatar : userAvatar)}
                  alt={fullName || 'User avatar'}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-full border border-slate-200 object-cover"
                />
                <label
                  title="Upload profile picture"
                  className="absolute -bottom-1 -right-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[#0B132B] text-emerald-400 shadow hover:bg-slate-800"
                >
                  <Camera className="h-3 w-3" />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingPhoto || !emailVerified}
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {fullName || appUser?.fullName || 'Account Profile'}
                </h2>
                <p className="text-xs text-slate-500">
                  Role:{' '}
                  <span className="font-semibold uppercase text-slate-700">
                    {userProfile?.accountType || appUser?.role || 'user'}
                  </span>{' '}
                  &middot;{' '}
                  <span className="font-semibold capitalize text-emerald-700">
                    {userProfile?.accountStatus || appUser?.status || 'active'}
                  </span>
                </p>
                <p className="text-[11px] text-slate-400">
                  Member since {userProfile?.registrationDate || timestampToDateKey(appUser?.createdAt)}
                </p>
              </div>
            </div>

            {!editMode ? (
              <button
                type="button"
                onClick={() => setEditMode(true)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Edit Profile
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setEditMode(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                Cancel
              </button>
            )}
          </div>

          {/* Account Summary Metrics */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
              <span className="block text-[10px] font-semibold uppercase text-slate-500">
                Vehicles
              </span>
              <span className="font-display text-base font-bold text-slate-900 tabular-nums">
                {myVehiclesCount}
              </span>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
              <span className="block text-[10px] font-semibold uppercase text-slate-500">
                Total Bookings
              </span>
              <span className="font-display text-base font-bold text-slate-900 tabular-nums">
                {myBookingsCount}
              </span>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
              <span className="block text-[10px] font-semibold uppercase text-slate-500">
                Completed Sessions
              </span>
              <span className="font-display text-base font-bold text-emerald-700 tabular-nums">
                {myCompletedCount}
              </span>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
              <span className="block text-[10px] font-semibold uppercase text-slate-500">
                Total Expenses
              </span>
              <span className="font-display text-base font-bold text-slate-900 tabular-nums">
                {formatCurrency(myTotalExpenses)}
              </span>
            </div>
          </div>

          {uploadingPhoto && (
            <p className="mt-3 text-xs font-medium text-emerald-700">
              Uploading profile picture to Firebase Storage...
            </p>
          )}
          {savedMsg && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{savedMsg}</span>
            </div>
          )}
          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Email</label>
              <input
                type="email"
                disabled
                value={appUser?.email || ''}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs text-slate-600"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  disabled={!editMode}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-50 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Phone Number</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  disabled={!editMode}
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-50 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Gender</label>
                <select
                  disabled={!editMode}
                  value={gender}
                  onChange={(e) => setGender(e.target.value as UserProfile['gender'])}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-50 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="Prefer not to say">Prefer not to say</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Date of Birth</label>
                <input
                  type="date"
                  disabled={!editMode}
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-50 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Street Address</label>
              <input
                type="text"
                disabled={!editMode}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street address"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-50 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">City</label>
                <input
                  type="text"
                  disabled={!editMode}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Islamabad"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-50 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Country</label>
                <input
                  type="text"
                  disabled={!editMode}
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Pakistan"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-50 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Postal Code</label>
                <input
                  type="text"
                  disabled={!editMode}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="44000"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-50 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {editMode && (
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Profile Image URL (Optional)
                </label>
                <input
                  type="url"
                  value={profileImage}
                  onChange={(e) => setProfileImage(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}

            {editMode && (
              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={busy || !emailVerified}
                  className="flex-1 rounded-lg bg-[#0B132B] py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {busy ? 'Saving...' : 'Save Profile Changes'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditMode(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            )}
          </form>

          {/* Security & Account Actions */}
          <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowPasswordForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B132B] hover:text-emerald-700"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {showPasswordForm ? 'Hide Change Password' : 'Change Password'}
              </button>
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSendPasswordReset}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Email Reset Link
                </button>
                {!isAdmin && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDeactivate(true)}
                    className="text-xs font-semibold text-red-600 hover:text-red-700"
                  >
                    Deactivate Account
                  </button>
                )}
              </div>
            </div>

            {showPasswordForm && (
              <form
                onSubmit={handlePasswordChange}
                className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5"
              >
                <p className="text-xs font-bold text-slate-800">Update Password</p>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 6 characters)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {busy ? 'Updating...' : 'Confirm Password Update'}
                </button>
              </form>
            )}

            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                Last sign-in:{' '}
                {userProfile?.lastLogin ? formatTimestamp(userProfile.lastLogin) : 'Active session'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Real-Time Alerts & Notifications Center */}
      <div className="space-y-6 lg:col-span-7">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Alerts &amp; Notifications Center ({alerts.length})
              </h2>
              {unreadAlertsCount > 0 && (
                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {unreadAlertsCount} unread
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || unreadAlertsCount === 0}
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <CheckCheck className="h-3.5 w-3.5 text-emerald-600" /> Mark All Read
              </button>
              <button
                type="button"
                disabled={busy || alerts.every((a) => !a.isRead)}
                onClick={handleClearRead}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear Read
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={alertSearch}
                onChange={(e) => setAlertSearch(e.target.value)}
                placeholder="Search alerts..."
                className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-2.5 text-xs focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <select
              value={alertTypeFilter}
              onChange={(e) => setAlertTypeFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
            >
              <option value="ALL">All Alert Types</option>
              <option value="Booking Confirmation">Booking Confirmation</option>
              <option value="Booking Cancellation">Booking Cancellation</option>
              <option value="Payment Success">Payment Success</option>
              <option value="Slot Reminder">Slot Reminder</option>
              <option value="System Announcement">System Announcement</option>
              <option value="Security Alert">Security Alert</option>
            </select>

            <select
              value={alertReadFilter}
              onChange={(e) => setAlertReadFilter(e.target.value as 'ALL' | 'UNREAD' | 'READ')}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
            >
              <option value="ALL">All Status</option>
              <option value="UNREAD">Unread Only</option>
              <option value="READ">Read Only</option>
            </select>

            <input
              type="date"
              value={alertDateFilter}
              onChange={(e) => setAlertDateFilter(e.target.value)}
              aria-label="Filter alerts by date"
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {filteredAlerts.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              No alerts match your current filters. Booking confirmations, cancellations, payment
              receipts, and system announcements appear here in real time.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {filteredAlerts.map((a) => (
                <div
                  key={a.id}
                  className={`rounded-lg border p-3.5 text-xs ${
                    a.isRead ? 'border-slate-200 bg-white' : 'border-emerald-200 bg-emerald-50/50'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">{a.title}</span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${priorityBadgeClass(
                          a.priority
                        )}`}
                      >
                        {a.priority}
                      </span>
                      <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        {a.alertType}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {formatTimestamp(a.createdAt)}
                    </span>
                  </div>

                  <p className="mt-1.5 text-slate-600">{a.message}</p>

                  <div className="mt-2.5 flex flex-wrap items-center gap-3">
                    {(a.userId === appUser?.uid || isAdmin) && (
                      <button
                        type="button"
                        onClick={() => handleToggleAlertRead(a)}
                        className="text-[11px] font-semibold text-emerald-700 hover:underline"
                      >
                        {a.isRead ? 'Mark as Unread' : 'Mark as Read'}
                      </button>
                    )}
                    {a.relatedBookingId && (
                      <button
                        type="button"
                        onClick={() => onNavigate('my-bookings')}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B132B] hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" /> View Booking
                      </button>
                    )}
                    {(a.userId === appUser?.uid || isAdmin) && (
                      <button
                        type="button"
                        onClick={() => handleDeleteAlert(a)}
                        className="ml-auto text-[11px] font-semibold text-red-600 hover:underline"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Legacy Notifications Feed if present */}
          {notifications.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Activity Broadcast Feed ({notifications.length})
              </h3>
              <div className="mt-3 space-y-2">
                {notifications.slice(0, 6).map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-lg border p-3 text-xs ${
                      n.isRead ? 'border-slate-200 bg-white' : 'border-emerald-200 bg-emerald-50/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{n.title}</span>
                      <span className="text-[10px] text-slate-500">
                        {formatTimestamp(n.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600">{n.message}</p>
                    {!n.isRead && n.userId === appUser?.uid && (
                      <button
                        type="button"
                        onClick={() => handleMarkLegacyRead(n)}
                        className="mt-1.5 text-[11px] font-semibold text-emerald-700 hover:underline"
                      >
                        Mark as Read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeactivate}
        title="Deactivate Account"
        message="Deactivating your account marks your profile inactive and signs you out. You can contact an administrator to reactivate your account later."
        confirmLabel="Deactivate & Sign Out"
        onCancel={() => setConfirmDeactivate(false)}
        onConfirm={handleConfirmDeactivate}
        busy={busy}
      />
    </div>
  );
}
