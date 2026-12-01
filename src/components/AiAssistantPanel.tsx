import { FormEvent, useState } from 'react';
import { Bot, Send, Sparkles } from 'lucide-react';
import { requestAiChat, requestAiRecommendation } from '../services/aiService';
import { ParkingLocation, ParkingSlot, VehicleType } from '../types';

interface AiAssistantPanelProps {
  locations: ParkingLocation[];
  slots: ParkingSlot[];
  userSummary?: string;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  source?: 'gemini' | 'fallback';
}

export function AiAssistantPanel({ locations, slots, userSummary }: AiAssistantPanelProps) {
  const [destination, setDestination] = useState('Main Campus Engineering Block');
  const [vehicleType, setVehicleType] = useState<VehicleType>('Car');
  const [durationHours, setDurationHours] = useState(2);
  const [preference, setPreference] = useState<'closest' | 'cheapest' | 'ev-ready' | 'balanced'>('balanced');
  const [recResult, setRecResult] = useState<string>('');
  const [recSource, setRecSource] = useState<'gemini' | 'fallback' | null>(null);
  const [recLoading, setRecLoading] = useState(false);

  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Ask me for the cheapest parking spot, nearest open EV bay, or booking fee estimates across all facilities.',
    },
  ]);

  async function handleRecommend(e: FormEvent) {
    e.preventDefault();
    setRecLoading(true);
    try {
      const res = await requestAiRecommendation({
        userLocation: destination,
        vehicleType,
        durationHours,
        preference,
        locations,
        slots,
      });
      setRecResult(res.text);
      setRecSource(res.source);
    } finally {
      setRecLoading(false);
    }
  }

  async function handleChat(e: FormEvent) {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setChatInput('');
    setChatLoading(true);
    try {
      const res = await requestAiChat({
        message: trimmed,
        locations,
        slots,
        userSummary,
      });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply, source: res.source }]);
    } finally {
      setChatLoading(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Smart Slot Recommender */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0B132B] text-emerald-400">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">AI Smart Slot Recommendation</h3>
            <p className="text-xs text-slate-500">
              Analyzes live Firestore slot rates &amp; availability
            </p>
          </div>
        </div>

        <form onSubmit={handleRecommend} className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Destination or Gate
            </label>
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g. Library Wing or North Gate"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Vehicle</label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium focus:border-emerald-500 focus:outline-none"
              >
                <option value="Car">Car</option>
                <option value="Bike">Bike</option>
                <option value="Electric Vehicle">Electric Vehicle</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Hours</label>
              <input
                type="number"
                min={0.5}
                max={48}
                step={0.5}
                value={durationHours}
                onChange={(e) => setDurationHours(Number(e.target.value) || 1)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Priority</label>
              <select
                value={preference}
                onChange={(e) =>
                  setPreference(
                    e.target.value as 'closest' | 'cheapest' | 'ev-ready' | 'balanced'
                  )
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium focus:border-emerald-500 focus:outline-none"
              >
                <option value="balanced">Balanced</option>
                <option value="cheapest">Cheapest</option>
                <option value="closest">Closest</option>
                <option value="ev-ready">EV Charging</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={recLoading}
            className="w-full rounded-lg bg-[#0B132B] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {recLoading ? 'Analyzing Live Slots...' : 'Get AI Recommendation'}
          </button>
        </form>

        {recResult && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5">
            <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-emerald-800">
              <span>Recommended Parking Plan</span>
              <span>{recSource === 'gemini' ? 'Gemini AI' : 'Database Engine'}</span>
            </div>
            <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">
              {recResult}
            </p>
          </div>
        )}
      </div>

      {/* Interactive Assistant Chat */}
      <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">SmartPark AI Assistant</h3>
            <p className="text-xs text-slate-500">Ask about open slots, EV bays, or rates</p>
          </div>
        </div>

        <div className="mt-4 flex-1 space-y-2.5 overflow-y-auto rounded-lg border border-slate-100 bg-slate-50 p-3 max-h-64 min-h-48">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
                m.role === 'user'
                  ? 'ml-8 bg-[#0B132B] text-white'
                  : 'mr-6 border border-slate-200 bg-white text-slate-700'
              }`}
            >
              <p className="whitespace-pre-line">{m.text}</p>
            </div>
          ))}
          {chatLoading && (
            <div className="mr-6 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
              Thinking...
            </div>
          )}
        </div>

        <form onSubmit={handleChat} className="mt-3 flex gap-2">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="e.g. Which EV slots are free now?"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={chatLoading || !chatInput.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}
