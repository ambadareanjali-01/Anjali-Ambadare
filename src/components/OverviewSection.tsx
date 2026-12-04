import { ArrowRight, RefreshCw, Satellite } from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AudienceRole,
  ClimateAlert,
  EnsoStatusResponse,
  RegionWeatherData,
} from '../shared/types';
import { RiskStatusText } from './RiskStatusText';
import type { ActiveSection } from './TopNav';

interface OverviewSectionProps {
  regions: RegionWeatherData[];
  selectedRegion: RegionWeatherData | null;
  onSelectRegion: (regionId: string) => void;
  ensoStatus: EnsoStatusResponse | null;
  alerts: ClimateAlert[];
  audienceRole: AudienceRole;
  isLoadingWeather: boolean;
  onRefreshWeather: () => void;
  onNavigate: (section: ActiveSection) => void;
  onOpenAssistantWithPrompt: (prompt: string) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_climate_satellite_1796394733683.jpg';

const ROLE_SUBTITLE: Record<AudienceRole, string> = {
  farmer:
    'Monitor live district weather, root-zone soil moisture, and El Niño monsoon shifts to protect Kharif and Rabi yields across India.',
  student:
    'Explore live Pacific-to-India teleconnections, Open-Meteo atmospheric profiles, and historical ENSO monsoon datasets in real time.',
  community:
    'Track regional heatwave exposure, agricultural drought signals, and verified early warning advisories for local resilience planning.',
};

export function OverviewSection({
  regions,
  selectedRegion,
  onSelectRegion,
  ensoStatus,
  alerts,
  audienceRole,
  isLoadingWeather,
  onRefreshWeather,
  onNavigate,
  onOpenAssistantWithPrompt,
}: OverviewSectionProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const activeAlertsCount = alerts.filter((a) => !a.acknowledged).length;
  const criticalAlertsCount = alerts.filter((a) => !a.acknowledged && a.severity === 'Critical').length;

  const weeklyRainMm = selectedRegion
    ? selectedRegion.daily.reduce((sum, d) => sum + d.precipMm, 0).toFixed(1)
    : '0.0';
  const weeklyEt0Mm = selectedRegion
    ? selectedRegion.daily.reduce((sum, d) => sum + d.evapotranspirationMm, 0).toFixed(1)
    : '0.0';

  return (
    <div className="space-y-8">
      {/* Hero Split — Asymmetric 2-column stretch */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-4">
            <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
              Smart Climate Intelligence &amp; Early Warning System · India Monsoon Grid
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.12] [text-wrap:balance]">
              Understand Climate. Predict Risks. Protect Tomorrow.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              {ROLE_SUBTITLE[audienceRole]}
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>Inspect India Risk Map</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('agriculture')}
              className="px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Smart Agriculture Advisory
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenAssistantWithPrompt(
                  selectedRegion
                    ? `Analyze the current weather and El Niño drought risk for ${selectedRegion.region.name} (${selectedRegion.region.state}) and give practical recommendations.`
                    : 'Explain how the current El Niño ONI trend affects Indian monsoon rainfall and Kharif crops.'
                )
              }
              className="px-4 py-2.5 text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              Ask AI about {selectedRegion?.region.state ?? 'India'}
            </button>
          </div>
        </div>

        {/* Visual Frame */}
        <div className="lg:col-span-5 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[260px]">
          {!imgFailed ? (
            <img
              src={HERO_IMAGE}
              alt="Satellite earth observation of the Indian subcontinent and tropical ocean thermal currents"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full lg:h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-slate-300 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900">
              <Satellite className="w-10 h-10 mb-3 text-blue-400" aria-hidden="true" />
              <p className="text-sm font-medium">Indo-Pacific Thermal &amp; Monsoon Telemetry</p>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-5 text-white space-y-1">
            <p className="text-xs font-mono text-blue-300">
              {selectedRegion
                ? `${selectedRegion.region.lat.toFixed(2)}°N · ${selectedRegion.region.lon.toFixed(2)}°E · ${selectedRegion.region.zone}`
                : '22.50°N · 79.00°E · Subcontinent Observation'}
            </p>
            <p className="font-display text-base font-semibold">
              {ensoStatus?.phaseLabel ?? 'Developing El Niño Watch (+0.85 °C ONI)'}
            </p>
            <p className="text-xs text-slate-300 line-clamp-2">
              {ensoStatus?.monsoonImpactSummary}
            </p>
          </div>
        </div>
      </section>

      {/* 4-Column Full-Width KPI Strip */}
      <section aria-label="Key climate metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Oceanic Niño Index (ONI)
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              {ensoStatus ? `${ensoStatus.currentOni >= 0 ? '+' : ''}${ensoStatus.currentOni.toFixed(2)}` : '+0.85'}
            </span>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">°C SST Anom</span>
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 font-mono">
            IOD {ensoStatus ? `${ensoStatus.currentIod >= 0 ? '+' : ''}${ensoStatus.currentIod.toFixed(2)}` : '+0.15'} °C · SOI {ensoStatus?.soi ?? -6.4}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
              {selectedRegion ? selectedRegion.region.name : 'Selected Station'}
            </p>
            {selectedRegion && <RiskStatusText level={selectedRegion.computedRisk.level} />}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              {selectedRegion ? selectedRegion.current.temperatureC.toFixed(1) : '--'}
            </span>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">°C Ambient</span>
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 font-mono">
            Humidity {selectedRegion?.current.humidityPct ?? '--'}% · Wind {selectedRegion?.current.windSpeedKmh ?? '--'} km/h
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Root Moisture &amp; 7-Day Rain
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              {selectedRegion ? selectedRegion.current.soilMoisturePct.toFixed(1) : '--'}
            </span>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">% Soil Vol</span>
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 font-mono">
            Rain {weeklyRainMm} mm · ET₀ {weeklyEt0Mm} mm
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Early Warning Alerts
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              {activeAlertsCount}
            </span>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">Active</span>
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
            <span className="font-mono font-medium text-red-700 dark:text-red-400">{criticalAlertsCount} critical</span>
            {' · '}
            <button
              type="button"
              onClick={() => onNavigate('sensors')}
              className="text-blue-700 dark:text-blue-400 hover:underline font-medium"
            >
              Review feed
            </button>
          </p>
        </div>
      </section>

      {/* Main Analytics Row: 7-Day Open-Meteo Forecast Chart + Regional Comparison Table */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* 7-Day Forecast Dual Chart */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                7-Day Live Open-Meteo Forecast — {selectedRegion?.region.name ?? 'Loading...'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Daily max temperature (°C), rainfall accumulation (mm), and crop evapotranspiration (ET₀ mm)
              </p>
            </div>
            <button
              type="button"
              onClick={onRefreshWeather}
              disabled={isLoadingWeather}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingWeather ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Sync Open-Meteo</span>
            </button>
          </div>

          <div className="mt-5 h-[300px] w-full">
            {selectedRegion ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={selectedRegion.daily} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis
                    yAxisId="temp"
                    orientation="left"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    unit="°C"
                  />
                  <YAxis
                    yAxisId="rain"
                    orientation="right"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    unit="mm"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    yAxisId="rain"
                    dataKey="precipMm"
                    name="Rainfall (mm)"
                    fill="#2563eb"
                    radius={[4, 4, 0, 0]}
                    barSize={22}
                  />
                  <Line
                    yAxisId="temp"
                    type="monotone"
                    dataKey="tempMax"
                    name="Max Temp (°C)"
                    stroke="#d97706"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    yAxisId="temp"
                    type="monotone"
                    dataKey="tempMin"
                    name="Min Temp (°C)"
                    stroke="#0284c7"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                  <Line
                    yAxisId="rain"
                    type="monotone"
                    dataKey="evapotranspirationMm"
                    name="ET₀ Loss (mm)"
                    stroke="#dc2626"
                    strokeWidth={1.75}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                Loading live regional meteorological series...
              </div>
            )}
          </div>
        </div>

        {/* Regional India Climate Stations Table */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col">
          <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Indian Agricultural Climate Stations
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select a station to update telemetry charts and AI context
            </p>
          </div>

          <div className="mt-3 overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3">Station</th>
                  <th className="py-2.5 px-2 text-right">Temp</th>
                  <th className="py-2.5 px-2 text-right">Soil</th>
                  <th className="py-2.5 px-2 text-right">Drought</th>
                  <th className="py-2.5 pl-2 text-right">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                {regions.map((item) => {
                  const isSelected = selectedRegion?.region.id === item.region.id;
                  return (
                    <tr
                      key={item.region.id}
                      onClick={() => onSelectRegion(item.region.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-50/70 dark:bg-blue-950/35'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[160px]">
                          {item.region.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {item.region.state}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {item.current.temperatureC.toFixed(1)}°
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {item.current.soilMoisturePct.toFixed(0)}%
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {item.computedRisk.droughtRiskPct}%
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <div className="inline-flex justify-end">
                          <RiskStatusText level={item.computedRisk.level} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
