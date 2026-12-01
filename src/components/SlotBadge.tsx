import { SlotStatus } from '../types';

export function SlotBadge({ status }: { status: SlotStatus }) {
  const styles =
    status === 'Available'
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : status === 'Reserved'
      ? 'text-amber-700 bg-amber-50 border-amber-200'
      : status === 'Maintenance'
      ? 'text-slate-700 bg-slate-100 border-slate-300'
      : 'text-red-700 bg-red-50 border-red-200';

  return (
    <span className={`inline-block rounded-md border px-2 py-0.5 text-xs font-semibold ${styles}`}>
      {status}
    </span>
  );
}
