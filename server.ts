import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = process.cwd();

const app = express();
app.use(express.json({ limit: '1mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Server-side AI Parking Recommendation endpoint
app.post('/api/ai/recommend', async (req, res) => {
  const userLocation = String(req.body?.userLocation || '').trim();
  const vehicleType = String(req.body?.vehicleType || 'Car').trim();
  const durationHours = Number(req.body?.durationHours || 2);
  const preference = String(req.body?.preference || 'balanced').trim();
  const locations = Array.isArray(req.body?.locations) ? req.body.locations : [];
  const slots = Array.isArray(req.body?.slots) ? req.body.slots : [];

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
    });
    return;
  }

  const locationLines = locations
    .map(
      (l: { id?: string; name?: string; address?: string; hourlyRate?: number; status?: string }) =>
        `- ${l.name} (ID: ${l.id}): $${Number(l.hourlyRate || 0).toFixed(2)}/hr, status: ${l.status}, address: ${l.address}`
    )
    .join('\n');

  const availableSlots = slots
    .filter((s: { status?: string }) => s.status === 'Available')
    .slice(0, 30)
    .map(
      (s: { slotNumber?: string; locationName?: string; vehicleType?: string; pricePerHour?: number; floorLevel?: string }) =>
        `- Slot ${s.slotNumber} at ${s.locationName} (${s.floorLevel}, ${s.vehicleType}, $${Number(s.pricePerHour || 0).toFixed(2)}/hr)`
    )
    .join('\n');

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents:
        `Driver request:\n` +
        `- Starting location / destination: ${userLocation || 'Main Campus'}\n` +
        `- Vehicle type: ${vehicleType}\n` +
        `- Duration: ${durationHours} hours\n` +
        `- Preference: ${preference}\n\n` +
        `Provide a concise, actionable recommendation covering:\n` +
        `1. Best matching parking location & why\n` +
        `2. Top 1-2 specific available slots suitable for ${vehicleType}\n` +
        `3. Estimated total parking cost for ${durationHours} hours\n` +
        `4. Affordable alternative if available.`,
      config: {
        systemInstruction:
          `You are SmartPark AI, the intelligent parking advisor for SmartPark AI ("Smart Parking, Easy Tracking, Better Future.").\n` +
          `Only recommend from the actual database locations and available slots below.\n\n` +
          `Parking Locations:\n${locationLines || 'None available'}\n\n` +
          `Available Slots:\n${availableSlots || 'None currently available'}`,
      },
    });

    res.json({ recommendation: response.text ?? 'No recommendation generated.' });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Gemini recommendation request failed.',
    });
  }
});

// Server-side AI Parking Assistant Chatbot endpoint
app.post('/api/ai/chat', async (req, res) => {
  const message = String(req.body?.message || '').trim();
  const locations = Array.isArray(req.body?.locations) ? req.body.locations : [];
  const slots = Array.isArray(req.body?.slots) ? req.body.slots : [];
  const userSummary = String(req.body?.userSummary || '').trim();

  if (!message) {
    res.status(400).json({ error: 'Please enter a parking question.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
    });
    return;
  }

  const availableCount = slots.filter((s: { status?: string }) => s.status === 'Available').length;
  const locationLines = locations
    .map(
      (l: { name?: string; address?: string; hourlyRate?: number; status?: string }) =>
        `- ${l.name}: $${Number(l.hourlyRate || 0).toFixed(2)}/hr (${l.status}) at ${l.address}`
    )
    .join('\n');

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: message,
      config: {
        systemInstruction:
          `You are SmartPark AI Assistant. Answer parking-related questions clearly in beginner-friendly English.\n` +
          `Total available slots right now: ${availableCount} out of ${slots.length}.\n` +
          `Parking Locations:\n${locationLines || 'None loaded'}\n` +
          (userSummary ? `Driver Context:\n${userSummary}\n` : ''),
      },
    });

    res.json({ reply: response.text ?? 'No response generated.' });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Gemini chat request failed.',
    });
  }
});

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartPark AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
