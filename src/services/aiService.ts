import { ParkingLocation, ParkingSlot, VehicleType } from '../types';

export interface AiRecommendInput {
  userLocation: string;
  vehicleType: VehicleType;
  durationHours: number;
  preference: 'closest' | 'cheapest' | 'ev-ready' | 'balanced';
  locations: ParkingLocation[];
  slots: ParkingSlot[];
}

export function buildLocalFallbackRecommendation(input: AiRecommendInput): string {
  const openLocs = input.locations.filter((l) => l.status === 'open');
  const matchingSlots = input.slots.filter(
    (s) => s.status === 'Available' && s.vehicleType === input.vehicleType
  );
  const candidateSlots =
    matchingSlots.length > 0
      ? matchingSlots
      : input.slots.filter((s) => s.status === 'Available');

  if (openLocs.length === 0 || candidateSlots.length === 0) {
    return [
      'Smart Advisory (Database Fallback):',
      'No available slots currently match your filter in Firestore.',
      'Ask an administrator to initialize sample locations or free reserved bays, or switch your vehicle type / time window.',
    ].join('\n');
  }

  const sorted = [...candidateSlots].sort((a, b) => {
    if (input.preference === 'cheapest') return a.pricePerHour - b.pricePerHour;
    if (input.preference === 'ev-ready') {
      const aScore = a.vehicleType === 'Electric Vehicle' ? 0 : 1;
      const bScore = b.vehicleType === 'Electric Vehicle' ? 0 : 1;
      return aScore - bScore || a.pricePerHour - b.pricePerHour;
    }
    return a.pricePerHour - b.pricePerHour;
  });

  const best = sorted[0];
  const alt = sorted[1];
  const estTotal = (best.pricePerHour * input.durationHours).toFixed(2);

  const lines = [
    `Smart Recommendation near "${input.userLocation || 'Main Campus'}" (Database Fallback):`,
    `1. Best Facility: ${best.locationName} — Slot ${best.slotNumber} (${best.floorLevel}, ${best.vehicleType})`,
    `2. Rate & Estimate: $${best.pricePerHour.toFixed(2)}/hr → Estimated $${estTotal} for ${input.durationHours} hrs`,
  ];
  if (alt) {
    lines.push(
      `3. Alternative Option: Slot ${alt.slotNumber} at ${alt.locationName} ($${alt.pricePerHour.toFixed(2)}/hr, est. $${(
        alt.pricePerHour * input.durationHours
      ).toFixed(2)})`
    );
  }
  lines.push('Tip: Configure GEMINI_API_KEY in AI Studio Secrets for natural-language Gemini reasoning.');
  return lines.join('\n');
}

export async function requestAiRecommendation(
  input: AiRecommendInput
): Promise<{ text: string; source: 'gemini' | 'fallback' }> {
  try {
    const res = await fetch('/api/ai/recommend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userLocation: input.userLocation,
        vehicleType: input.vehicleType,
        durationHours: input.durationHours,
        preference: input.preference,
        locations: input.locations,
        slots: input.slots,
      }),
    });
    if (!res.ok) {
      return { text: buildLocalFallbackRecommendation(input), source: 'fallback' };
    }
    const data = (await res.json()) as { recommendation?: string };
    if (data.recommendation) {
      return { text: data.recommendation, source: 'gemini' };
    }
    return { text: buildLocalFallbackRecommendation(input), source: 'fallback' };
  } catch {
    return { text: buildLocalFallbackRecommendation(input), source: 'fallback' };
  }
}

export function buildLocalFallbackChat(
  message: string,
  locations: ParkingLocation[],
  slots: ParkingSlot[]
): string {
  const q = message.toLowerCase();
  const available = slots.filter((s) => s.status === 'Available');
  const cheapest = [...available].sort((a, b) => a.pricePerHour - b.pricePerHour)[0];

  if (q.includes('cheap') || q.includes('price') || q.includes('cost') || q.includes('rate')) {
    return cheapest
      ? `The most affordable open slot right now is ${cheapest.slotNumber} at ${cheapest.locationName} (${cheapest.vehicleType}) for $${cheapest.pricePerHour.toFixed(2)}/hr.`
      : 'There are currently no available slots in the database to quote a rate.';
  }
  if (q.includes('ev') || q.includes('electric')) {
    const evSlots = available.filter((s) => s.vehicleType === 'Electric Vehicle');
    return evSlots.length > 0
      ? `There are ${evSlots.length} Electric Vehicle charging-ready slots open, starting with ${evSlots[0].slotNumber} at ${evSlots[0].locationName} ($${evSlots[0].pricePerHour.toFixed(2)}/hr).`
      : 'All Electric Vehicle bays are currently occupied or reserved.';
  }
  return `Right now there are ${available.length} available slots across ${locations.length} parking facilities (${cheapest ? `rates start at $${cheapest.pricePerHour.toFixed(2)}/hr at ${cheapest.locationName}` : 'no open bays'}).`;
}

export async function requestAiChat(params: {
  message: string;
  locations: ParkingLocation[];
  slots: ParkingSlot[];
  userSummary?: string;
}): Promise<{ reply: string; source: 'gemini' | 'fallback' }> {
  try {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      return {
        reply: buildLocalFallbackChat(params.message, params.locations, params.slots),
        source: 'fallback',
      };
    }
    const data = (await res.json()) as { reply?: string };
    if (data.reply) {
      return { reply: data.reply, source: 'gemini' };
    }
    return {
      reply: buildLocalFallbackChat(params.message, params.locations, params.slots),
      source: 'fallback',
    };
  } catch {
    return {
      reply: buildLocalFallbackChat(params.message, params.locations, params.slots),
      source: 'fallback',
    };
  }
}
