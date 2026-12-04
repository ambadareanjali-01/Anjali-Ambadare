import { Moon, Sun } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClimateAssistantDrawer } from './components/ClimateAssistantDrawer';
import { ElNinoClimateLab } from './components/ElNinoClimateLab';
import { IndiaRiskMap } from './components/IndiaRiskMap';
import { IoTSensorConsole } from './components/IoTSensorConsole';
import { OverviewSection } from './components/OverviewSection';
import { SmartAgriculture } from './components/SmartAgriculture';
import { type ActiveSection, TopNav } from './components/TopNav';
import type {
  AudienceRole,
  ClimateAlert,
  EnsoStatusResponse,
  IoTSensorNode,
  RegionWeatherData,
  RiskLevel,
} from './shared/types';

export default function App() {
  const [isDark, setIsDark] = useState(false);
  const [activeSection, setActiveSection] = useState<ActiveSection>('overview');
  const [audienceRole, setAudienceRole] = useState<AudienceRole>('farmer');

  const [regions, setRegions] = useState<RegionWeatherData[]>([]);
  const [selectedRegionId, setSelectedRegionId] = useState<string>('pune');
  const [customPointWeather, setCustomPointWeather] = useState<RegionWeatherData | null>(null);
  const [isLoadingWeather, setIsLoadingWeather] = useState<boolean>(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [ensoStatus, setEnsoStatus] = useState<EnsoStatusResponse | null>(null);
  const [simulatedOni, setSimulatedOni] = useState<number>(0.85);
  const [simulatedIod, setSimulatedIod] = useState<number>(0.15);

  const [sensors, setSensors] = useState<IoTSensorNode[]>([]);
  const [alerts, setAlerts] = useState<ClimateAlert[]>([]);
  const [isStreamingSensors, setIsStreamingSensors] = useState<boolean>(false);

  const [isAssistantOpen, setIsAssistantOpen] = useState<boolean>(false);
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  const fetchWeather = useCallback(async () => {
    setIsLoadingWeather(true);
    setWeatherError(null);
    try {
      const res = await fetch('/api/weather/india');
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to load India weather telemetry');
      }
      setRegions(json.regions as RegionWeatherData[]);
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'Weather service unavailable');
    } finally {
      setIsLoadingWeather(false);
    }
  }, []);

  const fetchEnsoAndTelemetry = useCallback(async () => {
    try {
      const [ensoRes, sensorRes, alertRes] = await Promise.all([
        fetch('/api/enso'),
        fetch('/api/sensors'),
        fetch('/api/alerts'),
      ]);
      if (ensoRes.ok) {
        const ensoJson = (await ensoRes.json()) as EnsoStatusResponse;
        setEnsoStatus(ensoJson);
        setSimulatedOni(ensoJson.currentOni);
        setSimulatedIod(ensoJson.currentIod);
      }
      if (sensorRes.ok) {
        const sensorJson = await sensorRes.json();
        setSensors(sensorJson.sensors as IoTSensorNode[]);
      }
      if (alertRes.ok) {
        const alertJson = await alertRes.json();
        setAlerts(alertJson.alerts as ClimateAlert[]);
      }
    } catch {
      // Individual errors handled cleanly on reload/poll
    }
  }, []);

  useEffect(() => {
    void fetchWeather();
    void fetchEnsoAndTelemetry();
  }, [fetchWeather, fetchEnsoAndTelemetry]);

  const pollSensors = useCallback(async (tick = true) => {
    try {
      const [sensorRes, alertRes] = await Promise.all([
        fetch(`/api/sensors${tick ? '?tick=1' : ''}`),
        fetch('/api/alerts'),
      ]);
      if (sensorRes.ok) {
        const sJson = await sensorRes.json();
        setSensors(sJson.sensors as IoTSensorNode[]);
      }
      if (alertRes.ok) {
        const aJson = await alertRes.json();
        setAlerts(aJson.alerts as ClimateAlert[]);
      }
    } catch {
      // Ignore transient poll hiccup
    }
  }, []);

  useEffect(() => {
    if (!isStreamingSensors) return;
    const timer = window.setInterval(() => {
      void pollSensors(true);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [isStreamingSensors, pollSensors]);

  const selectedRegion = useMemo(() => {
    if (customPointWeather && selectedRegionId === customPointWeather.region.id) {
      return customPointWeather;
    }
    return regions.find((r) => r.region.id === selectedRegionId) ?? regions[0] ?? null;
  }, [regions, selectedRegionId, customPointWeather]);

  async function handleIngestReading(payload: {
    nodeId: string;
    soilMoisturePct: number;
    temperatureC: number;
    humidityPct: number;
    rainfallMm: number;
    solarWm2: number;
  }) {
    const res = await fetch('/api/sensors/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || 'Sensor ingest failed');
    }
    await pollSensors(false);
  }

  async function handleCreateAlert(payload: {
    title: string;
    regionName: string;
    state: string;
    severity: RiskLevel;
    category: ClimateAlert['category'];
    message: string;
    actionRecommended: string;
  }) {
    const res = await fetch('/api/alerts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const json = await res.json();
      setAlerts((prev) => [json.alert as ClimateAlert, ...prev]);
    }
  }

  async function handleAcknowledgeAlert(id: string, acknowledged: boolean) {
    const res = await fetch(`/api/alerts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ acknowledged }),
    });
    if (res.ok) {
      const json = await res.json();
      const updated = json.alert as ClimateAlert;
      setAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    }
  }

  const aiContextSummary = useMemo(() => {
    const reg = selectedRegion;
    const activeAlerts = alerts.filter((a) => !a.acknowledged).slice(0, 3);
    const regionLine = reg
      ? `Selected Region: ${reg.region.name} (${reg.region.state}), Temp ${reg.current.temperatureC}°C, Humidity ${reg.current.humidityPct}%, Soil Moisture ${reg.current.soilMoisturePct}%, Drought Risk ${reg.computedRisk.droughtRiskPct}% (${reg.computedRisk.level}), Primary Crops: ${reg.region.primaryCrops.join(', ')}.`
      : 'Selected Region: All-India Overview.';
    const ensoLine = `ENSO Simulator State: ONI ${simulatedOni >= 0 ? '+' : ''}${simulatedOni.toFixed(2)}°C, IOD ${simulatedIod >= 0 ? '+' : ''}${simulatedIod.toFixed(2)}°C.`;
    const alertLine =
      activeAlerts.length > 0
        ? `Active Alerts: ${activeAlerts.map((a) => `${a.severity} - ${a.title} (${a.state})`).join(' | ')}`
        : 'Active Alerts: None.';
    return `${regionLine}\n${ensoLine}\n${alertLine}`;
  }, [selectedRegion, alerts, simulatedOni, simulatedIod]);

  function openAssistantWithPrompt(prompt: string) {
    setQueuedPrompt(prompt);
    setIsAssistantOpen(true);
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <TopNav
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onOpenAssistant={() => setIsAssistantOpen(true)}
      />

      {/* Workspace Control Strip (Audience Mode, Active Region, Light/Dark Theme) */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Perspective:
            </span>
            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['farmer', 'student', 'community'] as AudienceRole[]).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setAudienceRole(role)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                    audienceRole === role
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {regions.length > 0 && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span className="hidden sm:inline font-medium">Station:</span>
                <select
                  value={selectedRegion?.region.id ?? ''}
                  onChange={(e) => {
                    setCustomPointWeather(null);
                    setSelectedRegionId(e.target.value);
                  }}
                  aria-label="Select Indian weather station"
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  {regions.map((r) => (
                    <option key={r.region.id} value={r.region.id}>
                      {r.region.name} · {r.region.state}
                    </option>
                  ))}
                  {customPointWeather && (
                    <option value={customPointWeather.region.id}>
                      {customPointWeather.region.name}
                    </option>
                  )}
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace */}
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {weatherError && (
          <div className="mb-6 p-4 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-800 dark:text-amber-300">
            <span>Live weather notice: {weatherError}</span>
            <button
              type="button"
              onClick={() => void fetchWeather()}
              className="px-3 py-1.5 text-xs font-semibold bg-amber-700 text-white rounded-lg hover:bg-amber-800 transition-colors"
            >
              Retry Open-Meteo
            </button>
          </div>
        )}

        <motion.div
          key={activeSection}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        >
          {activeSection === 'overview' && (
            <OverviewSection
              regions={regions}
              selectedRegion={selectedRegion}
              onSelectRegion={(id) => {
                setCustomPointWeather(null);
                setSelectedRegionId(id);
              }}
              ensoStatus={ensoStatus}
              alerts={alerts}
              audienceRole={audienceRole}
              isLoadingWeather={isLoadingWeather}
              onRefreshWeather={() => void fetchWeather()}
              onNavigate={setActiveSection}
              onOpenAssistantWithPrompt={openAssistantWithPrompt}
            />
          )}

          {activeSection === 'map' && (
            <IndiaRiskMap
              regions={regions}
              sensors={sensors}
              selectedRegion={selectedRegion}
              onSelectRegion={(id) => {
                setCustomPointWeather(null);
                setSelectedRegionId(id);
              }}
              onPointWeatherFetched={(custom) => {
                setCustomPointWeather(custom);
                setSelectedRegionId(custom.region.id);
              }}
            />
          )}

          {activeSection === 'sensors' && (
            <IoTSensorConsole
              sensors={sensors}
              alerts={alerts}
              isStreaming={isStreamingSensors}
              onToggleStream={() => setIsStreamingSensors((s) => !s)}
              onPollNow={() => void pollSensors(true)}
              onIngestReading={handleIngestReading}
              onCreateAlert={handleCreateAlert}
              onAcknowledgeAlert={handleAcknowledgeAlert}
            />
          )}

          {activeSection === 'agriculture' && (
            <SmartAgriculture
              regions={regions}
              selectedRegion={selectedRegion}
              onSelectRegion={(id) => {
                setCustomPointWeather(null);
                setSelectedRegionId(id);
              }}
              simulatedOni={simulatedOni}
            />
          )}

          {activeSection === 'lab' && (
            <ElNinoClimateLab
              ensoStatus={ensoStatus}
              simulatedOni={simulatedOni}
              simulatedIod={simulatedIod}
              onChangeOni={setSimulatedOni}
              onChangeIod={setSimulatedIod}
              onAskStudentQuestion={openAssistantWithPrompt}
            />
          )}
        </motion.div>
      </main>

      {/* Clean Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 mt-auto">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p>
            EL NIÑO AI · Understand Climate. Predict Risks. Protect Tomorrow.
          </p>
          <p>
            Open-Meteo Real-Time Forecasts · OpenStreetMap · NOAA ONI Historical Reference
          </p>
        </div>
      </footer>

      <ClimateAssistantDrawer
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
        audienceRole={audienceRole}
        contextSummary={aiContextSummary}
        queuedPrompt={queuedPrompt}
        onClearQueuedPrompt={() => setQueuedPrompt(null)}
      />
    </div>
  );
}
