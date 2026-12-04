import { Activity, BellRing, Check, Plus, Radio, RefreshCw, Send } from 'lucide-react';
import { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ClimateAlert, IoTSensorNode, RiskLevel } from '../shared/types';
import { RiskStatusText } from './RiskStatusText';

interface IoTSensorConsoleProps {
  sensors: IoTSensorNode[];
  alerts: ClimateAlert[];
  isStreaming: boolean;
  onToggleStream: () => void;
  onPollNow: () => void;
  onIngestReading: (payload: {
    nodeId: string;
    soilMoisturePct: number;
    temperatureC: number;
    humidityPct: number;
    rainfallMm: number;
    solarWm2: number;
  }) => Promise<void>;
  onCreateAlert: (payload: {
    title: string;
    regionName: string;
    state: string;
    severity: RiskLevel;
    category: ClimateAlert['category'];
    message: string;
    actionRecommended: string;
  }) => Promise<void>;
  onAcknowledgeAlert: (id: string, acknowledged: boolean) => Promise<void>;
}

export function IoTSensorConsole({
  sensors,
  alerts,
  isStreaming,
  onToggleStream,
  onPollNow,
  onIngestReading,
  onCreateAlert,
  onAcknowledgeAlert,
}: IoTSensorConsoleProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string>(sensors[0]?.id ?? 'NODE-MH-01');
  const activeNode = sensors.find((s) => s.id === selectedNodeId) ?? sensors[0];

  // Field reading simulation form
  const [simMoisture, setSimMoisture] = useState('16.5');
  const [simTemp, setSimTemp] = useState('41.5');
  const [simHumidity, setSimHumidity] = useState('26');
  const [simRain, setSimRain] = useState('0');
  const [simSolar, setSimSolar] = useState('840');
  const [isSubmittingReading, setIsSubmittingReading] = useState(false);
  const [readingFeedback, setReadingFeedback] = useState<string | null>(null);

  // Community alert broadcast form
  const [showAlertForm, setShowAlertForm] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertRegion, setAlertRegion] = useState('Wardha / Vidarbha');
  const [alertState, setAlertState] = useState('Maharashtra');
  const [alertSeverity, setAlertSeverity] = useState<RiskLevel>('Warning');
  const [alertCategory, setAlertCategory] = useState<ClimateAlert['category']>('Drought Risk');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertAction, setAlertAction] = useState('');
  const [isBroadcasting, setIsBroadcasting] = useState(false);

  const chartData =
    activeNode?.history.map((pt) => ({
      time: new Date(pt.timestamp).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      soilMoisturePct: pt.soilMoisturePct,
      temperatureC: pt.temperatureC,
      humidityPct: pt.humidityPct,
    })) ?? [];

  async function handleSubmitReading(e: React.FormEvent) {
    e.preventDefault();
    if (!activeNode) return;
    setIsSubmittingReading(true);
    setReadingFeedback(null);
    try {
      await onIngestReading({
        nodeId: activeNode.id,
        soilMoisturePct: Number(simMoisture),
        temperatureC: Number(simTemp),
        humidityPct: Number(simHumidity),
        rainfallMm: Number(simRain),
        solarWm2: Number(simSolar),
      });
      setReadingFeedback(`Reading saved to ${activeNode.id}. Threshold checks evaluated.`);
    } catch (err) {
      setReadingFeedback(err instanceof Error ? err.message : 'Failed to log reading');
    } finally {
      setIsSubmittingReading(false);
    }
  }

  async function handleBroadcastAlert(e: React.FormEvent) {
    e.preventDefault();
    if (!alertTitle.trim() || !alertMessage.trim()) return;
    setIsBroadcasting(true);
    try {
      await onCreateAlert({
        title: alertTitle.trim(),
        regionName: alertRegion.trim(),
        state: alertState.trim(),
        severity: alertSeverity,
        category: alertCategory,
        message: alertMessage.trim(),
        actionRecommended:
          alertAction.trim() || 'Follow district Krishi Vigyan Kendra protective measures.',
      });
      setAlertTitle('');
      setAlertMessage('');
      setAlertAction('');
      setShowAlertForm(false);
    } finally {
      setIsBroadcasting(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Section Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            IoT Agricultural Sensor Network &amp; Early Warnings
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Live telemetry from Indian farm stations with automated drought, heatwave, and heavy rainfall threshold alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleStream}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              isStreaming
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Radio className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isStreaming ? 'Live Stream Active' : 'Start Live Stream'}</span>
          </button>

          <button
            type="button"
            onClick={onPollNow}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sample Telemetry</span>
          </button>
        </div>
      </div>

      {/* Sensor Node Grid */}
      <section aria-label="IoT field sensor stations" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {sensors.map((node) => {
          const isSelected = activeNode?.id === node.id;
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => setSelectedNodeId(node.id)}
              className={`text-left p-5 rounded-xl border transition-colors ${
                isSelected
                  ? 'bg-blue-50/50 dark:bg-blue-950/30 border-blue-600 dark:border-blue-500'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {node.id} · {node.district}, {node.state}
                  </p>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {node.name}
                  </h2>
                </div>
                <RiskStatusText level={node.status} />
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-slate-200/80 dark:border-slate-800">
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Soil Moisture</p>
                  <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {node.current.soilMoisturePct.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Canopy Temp</p>
                  <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {node.current.temperatureC.toFixed(1)}°C
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Humidity</p>
                  <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {node.current.humidityPct.toFixed(0)}%
                  </p>
                </div>
              </div>

              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono">
                Crop: {node.crop} · Battery {node.batteryPct}%
              </p>
            </button>
          );
        })}
      </section>

      {/* Selected Node Chart + Telemetry Ingestion Console */}
      {activeNode && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {activeNode.name} — Multi-Channel Telemetry
                </h2>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                  Solar {activeNode.current.solarWm2} W/m² · Rainfall {activeNode.current.rainfallMm} mm · Signal {activeNode.signalDbm} dBm
                </p>
              </div>
              <RiskStatusText level={activeNode.status} />
            </div>

            <div className="mt-5 h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                  <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#1e293b',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="soilMoisturePct"
                    name="Soil Moisture (%)"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    dot={{ r: 2.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="temperatureC"
                    name="Temperature (°C)"
                    stroke="#d97706"
                    strokeWidth={2.2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="humidityPct"
                    name="Humidity (%)"
                    stroke="#16a34a"
                    strokeWidth={1.8}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Log / Simulate Field Telemetry Reading */}
          <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Ingest Field Sensor Reading
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-3">
              Submit a new IoT payload to <span className="font-mono font-semibold">{activeNode.id}</span>. Values below 24% soil moisture or above 38.5 °C automatically trigger an Early Warning Alert.
            </p>

            <form onSubmit={handleSubmitReading} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Soil Moisture (%)
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={simMoisture}
                    onChange={(e) => setSimMoisture(e.target.value)}
                    required
                    className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Temperature (°C)
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="55"
                    value={simTemp}
                    onChange={(e) => setSimTemp(e.target.value)}
                    required
                    className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Humidity (%)
                  <input
                    type="number"
                    step="1"
                    min="5"
                    max="100"
                    value={simHumidity}
                    onChange={(e) => setSimHumidity(e.target.value)}
                    required
                    className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Rainfall (mm)
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="300"
                    value={simRain}
                    onChange={(e) => setSimRain(e.target.value)}
                    required
                    className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Solar Radiation (W/m²)
                <input
                  type="number"
                  step="10"
                  min="0"
                  max="1200"
                  value={simSolar}
                  onChange={(e) => setSimSolar(e.target.value)}
                  required
                  className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </label>

              <button
                type="submit"
                disabled={isSubmittingReading}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50"
              >
                {isSubmittingReading ? 'Submitting Telemetry...' : 'Send Reading to Sensor Node'}
              </button>

              {readingFeedback && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                  {readingFeedback}
                </p>
              )}
            </form>
          </div>
        </section>
      )}

      {/* Early Warning Notification Feed */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <BellRing className="w-5 h-5 text-amber-600" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Early Warning Notification Center
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Automated IoT breach warnings and community resilience broadcasts
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAlertForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showAlertForm ? 'Close Broadcast Form' : 'Broadcast Community Alert'}</span>
          </button>
        </div>

        {showAlertForm && (
          <form
            onSubmit={handleBroadcastAlert}
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <label className="md:col-span-2 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Alert Headline
                <input
                  type="text"
                  placeholder="e.g., Heatwave Advisory for Rabi Harvest Workers"
                  value={alertTitle}
                  onChange={(e) => setAlertTitle(e.target.value)}
                  required
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                District / Region
                <input
                  type="text"
                  value={alertRegion}
                  onChange={(e) => setAlertRegion(e.target.value)}
                  required
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                State
                <input
                  type="text"
                  value={alertState}
                  onChange={(e) => setAlertState(e.target.value)}
                  required
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Severity Level
                <select
                  value={alertSeverity}
                  onChange={(e) => setAlertSeverity(e.target.value as RiskLevel)}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="Watch">Watch</option>
                  <option value="Warning">Warning</option>
                  <option value="Critical">Critical</option>
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Hazard Category
                <select
                  value={alertCategory}
                  onChange={(e) => setAlertCategory(e.target.value as ClimateAlert['category'])}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="Drought Risk">Drought Risk</option>
                  <option value="Heatwave">Heatwave</option>
                  <option value="Soil Moisture">Soil Moisture</option>
                  <option value="Heavy Rain">Heavy Rain</option>
                  <option value="ENSO Advisory">ENSO Advisory</option>
                </select>
              </label>
            </div>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Observation Details
              <textarea
                rows={2}
                placeholder="Describe current conditions and exposed crops or communities..."
                value={alertMessage}
                onChange={(e) => setAlertMessage(e.target.value)}
                required
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Recommended Protective Action
              <input
                type="text"
                placeholder="e.g., Shift outdoor farm work to 06:00–10:30 IST and maintain hydration points."
                value={alertAction}
                onChange={(e) => setAlertAction(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isBroadcasting}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isBroadcasting ? 'Publishing...' : 'Publish Early Warning'}</span>
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={`py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                alert.acknowledged ? 'opacity-60' : ''
              }`}
            >
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <RiskStatusText level={alert.severity} />
                  <span aria-hidden="true">·</span>
                  <span>{alert.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{alert.regionName} ({alert.state})</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{alert.source}</span>
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {alert.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {alert.message}
                </p>
                <p className="text-xs font-medium text-slate-800 dark:text-slate-200 pt-1">
                  Recommended Action: {alert.actionRecommended}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onAcknowledgeAlert(alert.id, !alert.acknowledged)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  alert.acknowledged
                    ? 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{alert.acknowledged ? 'Acknowledged' : 'Mark Resolved'}</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
