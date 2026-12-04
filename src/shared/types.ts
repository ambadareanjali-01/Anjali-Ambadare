export type AudienceRole = 'farmer' | 'student' | 'community';

export type EnsoPhase = 'El Niño (Strong)' | 'El Niño (Moderate)' | 'Neutral' | 'La Niña';

export type RiskLevel = 'Nominal' | 'Watch' | 'Warning' | 'Critical';

export interface IndianRegionMeta {
  id: string;
  name: string;
  state: string;
  zone: string;
  lat: number;
  lon: number;
  primaryCrops: string[];
  soilType: string;
  ensoSensitivity: number; // 0 to 1 scale of how strongly El Niño suppresses seasonal rain
}

export interface DailyForecastPoint {
  date: string;
  label: string;
  tempMax: number;
  tempMin: number;
  precipMm: number;
  precipProbPct: number;
  evapotranspirationMm: number;
  uvIndexMax: number;
}

export interface RegionWeatherData {
  region: IndianRegionMeta;
  fetchedAt: string;
  source: 'open-meteo' | 'cached';
  current: {
    temperatureC: number;
    apparentTempC: number;
    humidityPct: number;
    precipitationMm: number;
    windSpeedKmh: number;
    soilMoisturePct: number;
    pressureHpa: number;
  };
  daily: DailyForecastPoint[];
  computedRisk: {
    level: RiskLevel;
    heatStressIndex: number;
    droughtRiskPct: number;
    summary: string;
  };
}

export interface EnsoYearRecord {
  year: number;
  oni: number; // Oceanic Niño Index (°C anomaly)
  iod: number; // Indian Ocean Dipole (°C)
  allIndiaMonsoonDeparturePct: number; // % departure from Long Period Average
  phase: 'El Niño' | 'Neutral' | 'La Niña';
}

export interface EnsoStatusResponse {
  currentOni: number;
  currentIod: number;
  soi: number;
  phaseLabel: string;
  monsoonImpactSummary: string;
  historicalSeries: EnsoYearRecord[];
}

export interface SensorReadingPoint {
  timestamp: string;
  soilMoisturePct: number;
  temperatureC: number;
  humidityPct: number;
  solarWm2: number;
  rainfallMm: number;
}

export interface IoTSensorNode {
  id: string;
  name: string;
  district: string;
  state: string;
  crop: string;
  lat: number;
  lon: number;
  status: RiskLevel;
  batteryPct: number;
  signalDbm: number;
  lastUpdated: string;
  current: SensorReadingPoint;
  history: SensorReadingPoint[];
}

export interface ClimateAlert {
  id: string;
  title: string;
  regionName: string;
  state: string;
  severity: RiskLevel;
  category: 'Drought Risk' | 'Heatwave' | 'Heavy Rain' | 'Soil Moisture' | 'ENSO Advisory';
  source: 'IoT Telemetry' | 'Open-Meteo Forecast' | 'Community Broadcast';
  message: string;
  actionRecommended: string;
  createdAt: string;
  acknowledged: boolean;
}

export interface CropAdvisoryResponse {
  riskLevel: RiskLevel;
  droughtProbabilityPct: number;
  monsoonOutlook: string;
  immediateActions: string[];
  irrigationSchedule: string;
  cropAlternatives: Array<{
    crop: string;
    suitability: string;
    waterNeed: string;
  }>;
  studentInsight: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}
