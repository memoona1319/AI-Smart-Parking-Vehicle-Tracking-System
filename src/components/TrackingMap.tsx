import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Radio } from 'lucide-react';
import { ParkingLocation, ParkingSlot, TrackingRecord } from '../types';

interface TrackingMapProps {
  locations: ParkingLocation[];
  slots?: ParkingSlot[];
  trackingRecords?: TrackingRecord[];
  heightClass?: string;
  onSelectLocation?: (loc: ParkingLocation) => void;
}

export function TrackingMap({
  locations,
  slots = [],
  trackingRecords = [],
  heightClass = 'h-80',
  onSelectLocation,
}: TrackingMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [33.6844, 73.0479],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds: L.LatLngTuple[] = [];

    locations.forEach((loc) => {
      const lat = Number(loc.latitude);
      const lng = Number(loc.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      const locSlots = slots.filter((s) => s.locationId === loc.id);
      const avail = locSlots.filter((s) => s.status === 'Available').length;
      const latLng: L.LatLngTuple = [lat, lng];
      bounds.push(latLng);

      const marker = L.circleMarker(latLng, {
        radius: 10,
        color: '#0B132B',
        weight: 2,
        fillColor: '#10B981',
        fillOpacity: 0.9,
      });

      marker.bindPopup(
        `<div style="font-family:DM Sans,sans-serif;min-width:170px">
          <div style="font-weight:700;color:#0f172a">${loc.name}</div>
          <div style="font-size:12px;color:#475569;margin-top:2px">${loc.address}</div>
          <div style="font-size:12px;margin-top:6px;color:#059669;font-weight:600">
            $${Number(loc.hourlyRate || 0).toFixed(2)}/hr &middot; ${avail}/${locSlots.length || loc.totalCapacity} open
          </div>
        </div>`
      );

      if (onSelectLocation) {
        marker.on('click', () => onSelectLocation(loc));
      }

      marker.addTo(group);
    });

    // Latest simulated telemetry pin per vehicle
    const latestByVehicle = new Map<string, TrackingRecord>();
    trackingRecords.forEach((rec) => {
      if (!latestByVehicle.has(rec.vehicleId)) {
        latestByVehicle.set(rec.vehicleId, rec);
      }
    });

    latestByVehicle.forEach((rec) => {
      const lat = Number(rec.latitude);
      const lng = Number(rec.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      const latLng: L.LatLngTuple = [lat, lng];
      bounds.push(latLng);

      const color =
        rec.parkingStatus === 'Parked'
          ? '#0B132B'
          : rec.parkingStatus === 'Arriving'
          ? '#F59E0B'
          : rec.parkingStatus === 'In Transit'
          ? '#2563EB'
          : '#64748B';

      const marker = L.circleMarker(latLng, {
        radius: 8,
        color: '#FFFFFF',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.95,
      });

      marker.bindPopup(
        `<div style="font-family:DM Sans,sans-serif;min-width:175px">
          <div style="font-weight:700;color:#0f172a">${rec.registrationNumber} (${rec.vehicleType})</div>
          <div style="font-size:12px;color:#475569;margin-top:2px">${rec.locationName}</div>
          <div style="font-size:12px;margin-top:4px">Status: <strong>${rec.parkingStatus}</strong> &middot; ${Number(rec.speedKmh || 0)} km/h</div>
          <div style="font-size:11px;color:#64748b;margin-top:4px">${rec.sourceLabel}</div>
        </div>`
      );

      marker.addTo(group);
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    }
  }, [locations, slots, trackingRecords, onSelectLocation]);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <Radio className="h-3.5 w-3.5 text-emerald-600" />
          <span>Interactive Facility &amp; Vehicle Map</span>
          <span className="text-slate-400">&middot;</span>
          <span className="font-normal text-slate-500">
            Simulated GPS Telemetry (IoT Hardware API Ready)
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Parking Deck
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0B132B]" />
            Vehicle Pin
          </span>
        </div>
      </div>
      <div ref={containerRef} className={`w-full ${heightClass}`} />
    </div>
  );
}
