import { BookOpen, Sliders } from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { EnsoStatusResponse } from '../shared/types';

interface ElNinoClimateLabProps {
  ensoStatus: EnsoStatusResponse | null;
  simulatedOni: number;
  simulatedIod: number;
  onChangeOni: (val: number) => void;
  onChangeIod: (val: number) => void;
  onAskStudentQuestion: (prompt: string) => void;
}

export function ElNinoClimateLab({
  ensoStatus,
  simulatedOni,
  simulatedIod,
  onChangeOni,
  onChangeIod,
  onAskStudentQuestion,
}: ElNinoClimateLabProps) {
  // Empirical linear-ish teleconnection estimate for Indian Summer Monsoon Rainfall (ISMR) departure (%)
  // El Niño (+ONI) tends to suppress ISMR; Positive IOD (+IOD) partially offsets El Niño
  const estimatedMonsoonDeparture = Number((-simulatedOni * 8.2 + simulatedIod * 6.4).toFixed(1));
  const phaseLabel =
    simulatedOni >= 1.5
      ? 'Strong El Niño'
      : simulatedOni >= 0.5
        ? 'Moderate El Niño'
        : simulatedOni <= -0.5
          ? 'La Niña'
          : 'ENSO Neutral';

  const tradeWindStrength =
    simulatedOni >= 1.2
      ? 'Weakened / Reversed Equatorial Easterlies'
      : simulatedOni >= 0.5
        ? 'Slackening Trade Winds'
        : simulatedOni <= -0.5
          ? 'Intensified Walker Easterlies'
          : 'Normal Pacific Trade Winds';

  const walkerShiftColor =
    simulatedOni >= 0.5 ? '#d97706' : simulatedOni <= -0.5 ? '#2563eb' : '#16a34a';

  return (
    <div className="space-y-8">
      {/* Lab Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Interactive Climate Science Lab · Students &amp; Communities
        </p>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
          El Niño–Southern Oscillation (ENSO) &amp; Indian Monsoon Simulator
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 max-w-3xl leading-relaxed">
          Adjust the Pacific Oceanic Niño Index (ONI) and Indian Ocean Dipole (IOD) below to observe how sea-surface temperature shifts reorganize the Walker Circulation and alter India&apos;s monsoon rainfall budget.
        </p>
      </div>

      {/* Interactive Simulator + Walker Circulation SVG */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <Sliders className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Ocean–Atmosphere Controls
            </h2>
          </div>

          <div className="space-y-5">
            <div>
              <div className="flex items-center justify-between text-xs font-medium mb-2">
                <span className="text-slate-700 dark:text-slate-300">
                  Oceanic Niño Index (Niño 3.4 SST Anomaly)
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                  {simulatedOni >= 0 ? '+' : ''}
                  {simulatedOni.toFixed(2)} °C
                </span>
              </div>
              <input
                type="range"
                min="-2.0"
                max="2.5"
                step="0.05"
                value={simulatedOni}
                onChange={(e) => onChangeOni(Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
                aria-label="Oceanic Niño Index slider"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-500 mt-1">
                <span>-2.0°C La Niña</span>
                <span>0.0°C Neutral</span>
                <span>+2.5°C Super El Niño</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-medium mb-2">
                <span className="text-slate-700 dark:text-slate-300">
                  Indian Ocean Dipole (IOD Mode Index)
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                  {simulatedIod >= 0 ? '+' : ''}
                  {simulatedIod.toFixed(2)} °C
                </span>
              </div>
              <input
                type="range"
                min="-1.0"
                max="1.5"
                step="0.05"
                value={simulatedIod}
                onChange={(e) => onChangeIod(Number(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
                aria-label="Indian Ocean Dipole slider"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-500 mt-1">
                <span>-1.0°C Negative IOD</span>
                <span>0.0°C Neutral</span>
                <span>+1.5°C Positive IOD</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Simulated Phase</p>
                <p className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {phaseLabel}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Est. India Monsoon</p>
                <p
                  className={`font-mono text-lg font-bold mt-0.5 ${
                    estimatedMonsoonDeparture <= -10
                      ? 'text-red-600 dark:text-red-400'
                      : estimatedMonsoonDeparture >= 4
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {estimatedMonsoonDeparture >= 0 ? '+' : ''}
                  {estimatedMonsoonDeparture}% LPA
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onAskStudentQuestion(
                  `Explain to a student why an ONI of ${simulatedOni.toFixed(2)}°C paired with an IOD of ${simulatedIod.toFixed(2)}°C produces a ${estimatedMonsoonDeparture}% Indian monsoon departure.`
                )
              }
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-900 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Explain This Scenario with AI Tutor</span>
            </button>
          </div>
        </div>

        {/* Dynamic Walker Circulation Schematic */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Indo-Pacific Walker Circulation Cross-Section
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {tradeWindStrength}
              </p>
            </div>
            <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
              {simulatedOni >= 0.5
                ? 'Subsidence over India / Maritime Continent'
                : 'Ascending Monsoon Convection over India'}
            </span>
          </div>

          <div className="my-4 w-full">
            <svg viewBox="0 0 720 260" className="w-full h-auto" role="img" aria-label="Walker Circulation diagram showing atmospheric convection between India and the Pacific Ocean">
              {/* Sky backdrop */}
              <rect x="0" y="0" width="720" height="190" rx="8" fill="currentColor" className="text-slate-50 dark:text-slate-950" />
              {/* Ocean band */}
              <rect x="0" y="190" width="720" height="70" rx="4" fill="#0f172a" />

              {/* Warm SST anomaly pool moving east during El Niño */}
              <ellipse
                cx={simulatedOni >= 0.5 ? 500 : simulatedOni <= -0.5 ? 240 : 350}
                cy="210"
                rx={120 + Math.abs(simulatedOni) * 28}
                ry="18"
                fill={simulatedOni >= 0.5 ? '#d97706' : '#0284c7'}
                fillOpacity="0.65"
              />

              {/* Land / Ocean Labels */}
              <text x="50" y="222" fill="#e2e8f0" fontSize="12" fontFamily="monospace" fontWeight="600">
                INDIA / ARABIAN SEA
              </text>
              <text x="275" y="222" fill="#e2e8f0" fontSize="12" fontFamily="monospace" fontWeight="600">
                MARITIME CONTINENT
              </text>
              <text x="530" y="222" fill="#e2e8f0" fontSize="12" fontFamily="monospace" fontWeight="600">
                CENTRAL/EAST PACIFIC
              </text>

              {/* Atmospheric Circulation Loop */}
              <path
                d={
                  simulatedOni >= 0.5
                    ? 'M 110 55 L 510 55 L 510 155 L 110 155 Z'
                    : 'M 110 155 L 110 55 L 540 55 L 540 155 Z'
                }
                fill="none"
                stroke={walkerShiftColor}
                strokeWidth="3"
                strokeDasharray="8 5"
              />

              {/* Convection / Subsidence indicators */}
              {simulatedOni >= 0.5 ? (
                <>
                  {/* Descending dry air over India */}
                  <line x1="110" y1="65" x2="110" y2="155" stroke="#dc2626" strokeWidth="3.5" />
                  <polygon points="103,148 117,148 110,162" fill="#dc2626" />
                  <text x="35" y="108" fill="#dc2626" fontSize="12" fontWeight="700">
                    High Pressure / Dry Subsidence
                  </text>

                  {/* Rising warm convection shifted to Central Pacific */}
                  <line x1="510" y1="155" x2="510" y2="65" stroke="#d97706" strokeWidth="3.5" />
                  <polygon points="503,72 517,72 510,58" fill="#d97706" />
                  <text x="435" y="42" fill="#d97706" fontSize="12" fontWeight="700">
                    Warm Pool Storms Shifted East
                  </text>
                </>
              ) : (
                <>
                  {/* Rising monsoon air over India */}
                  <line x1="110" y1="155" x2="110" y2="65" stroke="#16a34a" strokeWidth="3.5" />
                  <polygon points="103,72 117,72 110,58" fill="#16a34a" />
                  <text x="32" y="42" fill="#16a34a" fontSize="12" fontWeight="700">
                    Active Monsoon Ascent &amp; Rain
                  </text>

                  {/* Trade winds east-to-west */}
                  <line x1="520" y1="155" x2="145" y2="155" stroke="#2563eb" strokeWidth="3.5" />
                  <polygon points="152,148 152,162 138,155" fill="#2563eb" />
                  <text x="275" y="144" fill="#2563eb" fontSize="12" fontWeight="700">
                    Strong Moisture-Bearing Trade Winds
                  </text>
                </>
              )}
            </svg>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            During El Niño (+ONI), warmer Central-East Pacific waters pull deep tropical convection eastward, creating compensating high-pressure subsidence over India that weakens the southwest monsoon. A positive Indian Ocean Dipole (+IOD) can partially restore cross-equatorial moisture transport.
          </p>
        </div>
      </div>

      {/* Historical ENSO vs All-India Monsoon Departure Chart */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Historical Record: ENSO ONI (°C) vs. All-India Monsoon Rainfall Departure (%)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Compare major El Niño years (2002, 2009, 2015, 2023) against La Niña years (2007, 2010, 2020)
          </p>
        </div>

        <div className="mt-5 h-[320px] w-full">
          {ensoStatus ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={ensoStatus.historicalSeries} margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis yAxisId="rain" tick={{ fontSize: 12, fill: '#64748b' }} unit="%" />
                <YAxis yAxisId="oni" orientation="right" tick={{ fontSize: 12, fill: '#64748b' }} unit="°C" />
                <ReferenceLine yAxisId="rain" y={0} stroke="#64748b" strokeOpacity={0.5} />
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
                  dataKey="allIndiaMonsoonDeparturePct"
                  name="Monsoon Departure (%)"
                  fill="#2563eb"
                  barSize={22}
                  radius={[3, 3, 0, 0]}
                />
                <Line
                  yAxisId="oni"
                  type="monotone"
                  dataKey="oni"
                  name="ENSO ONI (°C)"
                  stroke="#d97706"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                <Line
                  yAxisId="oni"
                  type="monotone"
                  dataKey="iod"
                  name="IOD Index (°C)"
                  stroke="#16a34a"
                  strokeWidth={1.8}
                  strokeDasharray="4 4"
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-sm text-slate-500">
              Loading historical ENSO dataset...
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
