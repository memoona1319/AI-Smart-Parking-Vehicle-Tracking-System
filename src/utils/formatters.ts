export function formatCurrency(amount: number): string {
  return `$${Number(amount || 0).toFixed(2)}`;
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'string') return ts;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    const d = (ts as { toDate: () => Date }).toDate();
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return 'Just now';
}

export function timestampToDateKey(ts: unknown): string {
  if (!ts) return new Date().toISOString().slice(0, 10);
  if (typeof ts === 'string') return ts.slice(0, 10);
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toISOString().slice(0, 10);
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts && typeof (ts as { seconds: unknown }).seconds === 'number') {
    return new Date((ts as { seconds: number }).seconds * 1000).toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

export function parseFirestoreErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied by Firestore security rules. Ensure your email is verified and you have access to this record.';
      }
      return parsed.error;
    }
  } catch {
    // not JSON
  }
  return raw;
}

export function computeExitTime(arrivalTime: string, durationHours: number): string {
  const [hStr, mStr] = (arrivalTime || '09:00').split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return arrivalTime || '11:00';
  const totalMins = Math.round(h * 60 + m + Math.max(0.5, Number(durationHours || 1)) * 60);
  const wrapped = ((totalMins % 1440) + 1440) % 1440;
  const outH = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const outM = String(wrapped % 60).padStart(2, '0');
  return `${outH}:${outM}`;
}

export function getTodayLocalDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNextHalfHourLocalTime(): string {
  const now = new Date();
  const totalMins = now.getHours() * 60 + now.getMinutes();
  const nextSlot = Math.ceil((totalMins + 15) / 30) * 30;
  if (nextSlot >= 23 * 60 + 30) return '23:30';
  const h = String(Math.floor(nextSlot / 60)).padStart(2, '0');
  const m = String(nextSlot % 60).padStart(2, '0');
  return `${h}:${m}`;
}

