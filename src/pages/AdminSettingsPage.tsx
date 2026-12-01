import { FormEvent, useEffect, useState } from 'react';
import { BellPlus, ClipboardList, Mail, Settings, Shield, Users } from 'lucide-react';
import { ContactMessageItem } from '../hooks/useFirestoreData';
import {
  adminUpdateUser,
  createAdminAlertAnnouncement,
  createBroadcastNotification,
  updateSystemSettings,
} from '../services/firestoreService';
import {
  AdminLog,
  AlertPriority,
  AlertType,
  AppUser,
  NotificationItem,
  SystemSettings,
  UserRole,
  UserStatus,
} from '../types';
import { formatTimestamp, parseFirestoreErrorMessage } from '../utils/formatters';

interface AdminSettingsPageProps {
  users: AppUser[];
  settings: SystemSettings;
  contactMessages: ContactMessageItem[];
  adminLogs: AdminLog[];
}

export function AdminSettingsPage({
  users,
  settings,
  contactMessages,
  adminLogs,
}: AdminSettingsPageProps) {
  const [siteName, setSiteName] = useState(settings.siteName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [defaultHourlyRate, setDefaultHourlyRate] = useState(String(settings.defaultHourlyRate));
  const [trackingMode, setTrackingMode] = useState<'simulated' | 'hardware'>(
    settings.trackingMode
  );

  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastCategory, setBroadcastCategory] =
    useState<NotificationItem['category']>('system');
  const [broadcastPriority, setBroadcastPriority] = useState<AlertPriority>('Medium');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSiteName(settings.siteName);
    setTagline(settings.tagline);
    setDefaultHourlyRate(String(settings.defaultHourlyRate));
    setTrackingMode(settings.trackingMode);
  }, [settings]);

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await updateSystemSettings({
        siteName,
        tagline,
        defaultHourlyRate: Number(defaultHourlyRate),
        trackingMode,
      });
      setFeedback('System settings saved to Firestore.');
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSendBroadcast(e: FormEvent) {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMsg.trim()) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const mappedAlertType: AlertType =
        broadcastCategory === 'reminder'
          ? 'Slot Reminder'
          : broadcastCategory === 'availability'
          ? 'System Announcement'
          : 'System Announcement';

      await Promise.all([
        createAdminAlertAnnouncement({
          userId: 'ALL',
          title: broadcastTitle,
          message: broadcastMsg,
          alertType: mappedAlertType,
          priority: broadcastPriority,
        }),
        createBroadcastNotification({
          userId: 'ALL',
          title: broadcastTitle,
          message: broadcastMsg,
          category: broadcastCategory,
        }),
      ]);
      setBroadcastTitle('');
      setBroadcastMsg('');
      setFeedback('System alert & broadcast saved to Firestore.');
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleUserRoleChange(user: AppUser, role: UserRole, status: UserStatus) {
    setBusy(true);
    setError(null);
    try {
      await adminUpdateUser(user.uid, {
        fullName: user.fullName,
        phone: user.phone,
        role,
        status,
      });
      setFeedback(`Updated access for ${user.email}.`);
    } catch (err) {
      setError(parseFirestoreErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* System Configuration */}
        <form onSubmit={handleSaveSettings} className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Settings className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">System Configuration</h2>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">System Name</label>
              <input
                type="text"
                required
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Tagline</label>
              <input
                type="text"
                required
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Default Rate ($/hr)
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  required
                  value={defaultHourlyRate}
                  onChange={(e) => setDefaultHourlyRate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Tracking Mode</label>
                <select
                  value={trackingMode}
                  onChange={(e) => setTrackingMode(e.target.value as 'simulated' | 'hardware')}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="simulated">Simulated GPS</option>
                  <option value="hardware">Hardware IoT Ready</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#0B132B] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              Save System Settings
            </button>
          </div>
        </form>

        {/* System Broadcast */}
        <form onSubmit={handleSendBroadcast} className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <BellPlus className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">Broadcast Alert to All Drivers</h2>
          </div>

          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold text-slate-700">Alert Title</label>
                <input
                  type="text"
                  required
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="North Deck Slots Open"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Category</label>
                <select
                  value={broadcastCategory}
                  onChange={(e) =>
                    setBroadcastCategory(e.target.value as NotificationItem['category'])
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="system">System Announcement</option>
                  <option value="availability">Parking Availability</option>
                  <option value="reminder">Slot Reminder</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Priority</label>
                <select
                  value={broadcastPriority}
                  onChange={(e) => setBroadcastPriority(e.target.value as AlertPriority)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Message</label>
              <textarea
                rows={3}
                required
                value={broadcastMsg}
                onChange={(e) => setBroadcastMsg(e.target.value)}
                placeholder="Write an announcement for all drivers..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              Send Broadcast Alert
            </button>
          </div>
        </form>
      </div>

      {/* Manage Registered Users */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Users className="h-4 w-4 text-[#0B132B]" />
          <h2 className="text-sm font-bold text-slate-900">
            Manage Registered Users ({users.length})
          </h2>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-semibold">Name</th>
                <th className="py-2 pr-4 font-semibold">Email</th>
                <th className="py-2 pr-4 font-semibold">Phone</th>
                <th className="py-2 pr-4 font-semibold">Role</th>
                <th className="py-2 font-semibold">Account Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">{u.fullName}</td>
                  <td className="py-2.5 pr-4 text-slate-700">{u.email}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{u.phone}</td>
                  <td className="py-2.5 pr-4">
                    <select
                      value={u.role}
                      disabled={busy}
                      onChange={(e) =>
                        handleUserRoleChange(u, e.target.value as UserRole, u.status)
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                    >
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="py-2.5">
                    <select
                      value={u.status}
                      disabled={busy}
                      onChange={(e) =>
                        handleUserRoleChange(u, u.role, e.target.value as UserStatus)
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                    >
                      <option value="active">active</option>
                      <option value="suspended">suspended</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Immutable Admin Audit Logs */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <ClipboardList className="h-4 w-4 text-[#0B132B]" />
          <h2 className="text-sm font-bold text-slate-900">
            Admin Audit Trail ({adminLogs.length})
          </h2>
        </div>

        {adminLogs.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No administrative audit events recorded yet.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {adminLogs.slice(0, 15).map((log) => (
              <div key={log.id} className="py-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-bold text-slate-900">
                    {log.action} &middot;{' '}
                    <span className="font-sans font-normal text-slate-600">{log.targetType}</span>
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {log.adminEmail} &middot; {formatTimestamp(log.createdAt)}
                  </span>
                </div>
                <p className="mt-0.5 text-slate-700">{log.details}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Contact Messages Inbox */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Mail className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Contact Us Messages ({contactMessages.length})
          </h2>
        </div>

        {contactMessages.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No contact inquiries received yet.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {contactMessages.map((m) => (
              <div key={m.id} className="py-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">
                    {m.name} &middot; <span className="font-normal text-slate-600">{m.email}</span>
                  </span>
                  <span className="text-[11px] text-slate-500">{formatTimestamp(m.createdAt)}</span>
                </div>
                <p className="mt-1 text-slate-700">{m.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
        <Shield className="h-4 w-4 text-emerald-600" />
        All administrative updates are validated by deployed Firestore security rules.
      </div>
    </div>
  );
}
