import L from 'leaflet';
import { Crosshair, Layers, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { IoTSensorNode, RegionWeatherData } from '../shared/types';
import { getRiskMarkerHex, RiskStatusText } from './RiskStatusText';

interface IndiaRiskMapProps {
  regions: RegionWeatherData[];
  sensors: IoTSensorNode[];
  selectedRegion: RegionWeatherData | null;
  onSelectRegion: (regionId: string) => void;
  onPointWeatherFetched: (customWeather: RegionWeatherData) => void;
}

export function IndiaRiskMap({
  regions,
  sensors,
  selectedRegion,
  onSelectRegion,
  onPointWeatherFetched,
}: IndiaRiskMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [showRegions, setShowRegions] = useState(true);
  const [showSensors, setShowSensors] = useState(true);
  const [probeData, setProbeData] = useState<RegionWeatherData | null>(null);
  const [probeCoords, setProbeCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [isProbing, setIsProbing] = useState(false);
  const [probeError, setProbeError] = useState<string | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [22.3, 79.1],
      zoom: 5,
      minZoom: 4,
      maxZoom: 11,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    map.on('click', async (ev: L.LeafletMouseEvent) => {
      const { lat, lng } = ev.latlng;
      if (lat < 5 || lat > 38 || lng < 67 || lng > 98) {
        setProbeError('Click inside India geographic bounds (5°N–38°N, 67°E–98°E) for live Open-Meteo lookup.');
        return;
      }
      setProbeCoords({ lat, lon: lng });
      setIsProbing(true);
      setProbeError(null);
      try {
        const res = await fetch(
          `/api/weather/point?lat=${lat.toFixed(4)}&lon=${lng.toFixed(4)}&name=${encodeURIComponent(
            `District Probe (${lat.toFixed(2)}°N, ${lng.toFixed(2)}°E)`
          )}`
        );
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || 'Failed to load point forecast');
        }
        setProbeData(json as RegionWeatherData);
        onPointWeatherFetched(json as RegionWeatherData);
      } catch (err) {
        setProbeError(err instanceof Error ? err.message : 'Lookup failed');
      } finally {
        setIsProbing(false);
      }
    });

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, [onPointWeatherFetched]);

  // Render markers whenever layers, regions, sensors, or probe change
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (showRegions) {
      regions.forEach((item) => {
        const color = getRiskMarkerHex(item.computedRisk.level);
        const isSelected = selectedRegion?.region.id === item.region.id;
        const marker = L.circleMarker([item.region.lat, item.region.lon], {
          radius: isSelected ? 12 : 9,
          color: isSelected ? '#0f172a' : '#ffffff',
          weight: isSelected ? 3 : 2,
          fillColor: color,
          fillOpacity: 0.9,
        });

        marker.bindTooltip(
          `${item.region.name} (${item.region.state}) · ${item.current.temperatureC.toFixed(1)}°C · Drought Risk ${item.computedRisk.droughtRiskPct}%`,
          { direction: 'top' }
        );
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectRegion(item.region.id);
        });
        marker.addTo(group);
      });
    }

    if (showSensors) {
      sensors.forEach((node) => {
        const color = getRiskMarkerHex(node.status);
        const marker = L.circleMarker([node.lat, node.lon], {
          radius: 6,
          color,
          weight: 2,
          fillColor: '#ffffff',
          fillOpacity: 1,
        });
        marker.bindTooltip(
          `IoT ${node.id}: ${node.district} · Soil ${node.current.soilMoisturePct}% · ${node.current.temperatureC}°C`,
          { direction: 'bottom' }
        );
        marker.addTo(group);
      });
    }

    if (probeCoords) {
      const probeMarker = L.circleMarker([probeCoords.lat, probeCoords.lon], {
        radius: 8,
        color: '#2563eb',
        weight: 2.5,
        fillColor: '#60a5fa',
        fillOpacity: 0.7,
      });
      probeMarker.bindTooltip('Custom Open-Meteo Coordinate Probe', { direction: 'top' });
      probeMarker.addTo(group);
    }
  }, [regions, sensors, showRegions, showSensors, selectedRegion, probeCoords, onSelectRegion]);

  const activeInspect = probeData ?? selectedRegion;

  return (
    <div className="space-y-6">
      {/* Header & Layer Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            India Climate Risk &amp; Telemetry Map
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Click any agricultural station or click anywhere inside India to query live Open-Meteo soil moisture and 7-day drought stress.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRegions((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showRegions
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Climate Regions ({regions.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSensors((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showSensors
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            <span>IoT Nodes ({sensors.length})</span>
          </button>
        </div>
      </div>

      {/* Map + Inspection Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div ref={mapContainerRef} className="w-full h-[460px] lg:h-[540px]" />
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-medium text-slate-900 dark:text-slate-200">Risk Legend:</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> Nominal
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" /> Watch
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" /> Warning
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /> Critical
              </span>
            </div>
            <span className="font-mono">OpenStreetMap · Open-Meteo Live Grid</span>
          </div>
        </div>

        {/* Station / Coordinate Inspection Panel */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {probeData ? 'Custom Coordinate Probe' : 'Selected Monitoring Region'}
                </p>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {activeInspect?.region.name ?? 'Select a marker'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {activeInspect?.region.state} · {activeInspect?.region.zone}
                </p>
              </div>
              {activeInspect && <RiskStatusText level={activeInspect.computedRisk.level} />}
            </div>

            {isProbing && (
              <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400 py-2">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Querying Open-Meteo forecast for coordinate...</span>
              </div>
            )}

            {probeError && (
              <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                {probeError}
              </div>
            )}

            {activeInspect && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Temperature</p>
                    <p className="font-mono text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                      {activeInspect.current.temperatureC.toFixed(1)} °C
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Soil Moisture</p>
                    <p className="font-mono text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                      {activeInspect.current.soilMoisturePct.toFixed(1)} %
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Drought Risk</p>
                    <p className="font-mono text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                      {activeInspect.computedRisk.droughtRiskPct} %
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Pressure</p>
                    <p className="font-mono text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                      {activeInspect.current.pressureHpa} hPa
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-sm">
                  <p className="font-medium text-slate-900 dark:text-slate-100">Climate Assessment</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {activeInspect.computedRisk.summary}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                    Primary Crops: {activeInspect.region.primaryCrops.join(' · ')}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Soil Profile: {activeInspect.region.soilType}
                  </p>
                </div>
              </>
            )}
          </div>

          {probeData && (
            <button
              type="button"
              onClick={() => {
                setProbeData(null);
                setProbeCoords(null);
              }}
              className="w-full py-2 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Clear Coordinate Probe
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
