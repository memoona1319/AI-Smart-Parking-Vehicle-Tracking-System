export function normalizePlate(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

export function isValidPlate(value: string): boolean {
  return /^[A-Z0-9-]{2,24}$/.test(normalizePlate(value));
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPassword(password: string): boolean {
  return password.length >= 6;
}

export function timeToMinutes(hhmm: string): number {
  const [hStr, mStr] = (hhmm || '').split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return Math.max(0, Math.min(1440, h * 60 + m));
}

export function isValidTimeString(hhmm: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test((hhmm || '').trim());
}

export function getSlotTimeBucketIndices(startMinutes: number, endMinutes: number): number[] {
  const safeStart = Math.max(0, Math.floor(startMinutes));
  const safeEnd = Math.min(2880, Math.ceil(endMinutes));
  if (safeEnd <= safeStart) return [];
  const firstBucket = Math.floor(safeStart / 15);
  const lastBucket = Math.floor((safeEnd - 1) / 15);
  const indices: number[] = [];
  for (let i = firstBucket; i <= lastBucket; i++) {
    indices.push(i);
  }
  return indices;
}

