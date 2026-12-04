import { Loader2, Sprout } from 'lucide-react';
import { useState } from 'react';
import type { CropAdvisoryResponse, RegionWeatherData } from '../shared/types';
import { RiskStatusText } from './RiskStatusText';

interface SmartAgricultureProps {
  regions: RegionWeatherData[];
  selectedRegion: RegionWeatherData | null;
  onSelectRegion: (regionId: string) => void;
  simulatedOni: number;
}

const AGRI_IMAGE = '/src/assets/images/agri_iot_station_1796394734923.jpg';

const INDIAN_CROPS = [
  'Kharif Paddy (Rice)',
  'Cotton',
  'Wheat (Rabi)',
  'Sugarcane',
  'Soybean',
  'Pearl Millet (Bajra)',
  'Finger Millet (Ragi)',
  'Tur / Red Gram',
  'Groundnut',
];

export function SmartAgriculture({
  regions,
  selectedRegion,
  onSelectRegion,
  simulatedOni,
}: SmartAgricultureProps) {
  const [selectedCrop, setSelectedCrop] = useState(INDIAN_CROPS[0]);
  const [advisory, setAdvisory] = useState<CropAdvisoryResponse | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const weeklyRainMm = selectedRegion
    ? Number(selectedRegion.daily.reduce((sum, d) => sum + d.precipMm, 0).toFixed(1))
    : 12;

  async function handleGenerateAdvisory() {
    if (!selectedRegion) return;
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/advisory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          regionName: selectedRegion.region.name,
          state: selectedRegion.region.state,
          soilType: selectedRegion.region.soilType,
          crop: selectedCrop,
          temperatureC: selectedRegion.current.temperatureC,
          humidityPct: selectedRegion.current.humidityPct,
          soilMoisturePct: selectedRegion.current.soilMoisturePct,
          weeklyPrecipMm: weeklyRainMm,
          simulatedOni,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to generate AI crop advisory');
      }
      setAdvisory(json.advisory as CropAdvisoryResponse);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI advisory service');
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Split Header + Field Photography */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Smart Agriculture · Precision Advisory Engine
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1">
              Crop Resilience &amp; El Niño Irrigation Planner
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              Combine live Open-Meteo root-zone moisture, 7-day rainfall forecasts, and ENSO Oceanic Niño Index projections to generate field-ready agronomy advisories via Gemini AI.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Indian Agricultural Region
              <select
                value={selectedRegion?.region.id ?? ''}
                onChange={(e) => onSelectRegion(e.target.value)}
                className="mt-1.5 w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {regions.map((r) => (
                  <option key={r.region.id} value={r.region.id}>
                    {r.region.name} ({r.region.state})
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Target Crop
              <select
                value={selectedCrop}
                onChange={(e) => setSelectedCrop(e.target.value)}
                className="mt-1.5 w-full px-3 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {INDIAN_CROPS.map((crop) => (
                  <option key={crop} value={crop}>
                    {crop}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {selectedRegion && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs font-mono text-slate-600 dark:text-slate-400">
                Soil: {selectedRegion.current.soilMoisturePct.toFixed(1)}% · Temp: {selectedRegion.current.temperatureC.toFixed(1)}°C · 7d Rain: {weeklyRainMm} mm · ONI: {simulatedOni >= 0 ? '+' : ''}{simulatedOni.toFixed(2)}°C
              </div>

              <button
                type="button"
                onClick={handleGenerateAdvisory}
                disabled={isGenerating}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Generating AI Plan...</span>
                  </>
                ) : (
                  <>
                    <Sprout className="w-4 h-4" aria-hidden="true" />
                    <span>Generate Crop Advisory</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[240px]">
          {!imgFailed ? (
            <img
              src={AGRI_IMAGE}
              alt="Solar-powered agricultural IoT weather and soil moisture station in an Indian crop field"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full lg:h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-slate-300 bg-slate-900">
              <Sprout className="w-10 h-10 mb-2 text-emerald-400" aria-hidden="true" />
              <p className="text-sm font-medium">Field IoT &amp; Agronomy Telemetry</p>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
            <p className="text-xs font-mono text-emerald-300">
              {selectedRegion?.region.soilType ?? 'Alluvial & Black Cotton Belts'}
            </p>
            <p className="font-display text-base font-semibold mt-0.5">
              Precision Drought &amp; Moisture Budgeting
            </p>
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="p-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Structured Gemini AI Crop Advisory Output */}
      {advisory ? (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                AI Agronomy Brief · {selectedRegion?.region.name} · {selectedCrop}
              </p>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {advisory.monsoonOutlook}
              </h2>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-xs text-slate-500 dark:text-slate-400">30-Day Stress Risk</p>
                <p className="font-mono text-xl font-bold text-slate-900 dark:text-slate-100">
                  {advisory.droughtProbabilityPct}%
                </p>
              </div>
              <RiskStatusText level={advisory.riskLevel} />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Immediate 7-Day Field Actions
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                {advisory.immediateActions.map((action, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 mt-0.5">
                      0{idx + 1}.
                    </span>
                    <span>{action}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Precision Irrigation Schedule
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {advisory.irrigationSchedule}
                </p>
              </div>

              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Climate Science Connection (For Students)
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {advisory.studentInsight}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Resilient Crop Alternatives &amp; Intercropping Options
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-4">Crop / Variety</th>
                    <th className="py-2 px-4">Suitability Rationale</th>
                    <th className="py-2 pl-4 text-right">Water Requirement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {advisory.cropAlternatives.map((alt, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 pr-4 font-semibold text-slate-900 dark:text-slate-100">
                        {alt.crop}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                        {alt.suitability}
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono text-xs text-slate-700 dark:text-slate-300">
                        {alt.waterNeed}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            Select an Indian agricultural region and target crop above, then click <span className="font-semibold text-slate-900 dark:text-slate-100">Generate Crop Advisory</span> to receive a live Gemini-powered irrigation schedule, drought risk score, and contingency crop matrix.
          </p>
        </section>
      )}
    </div>
  );
}
