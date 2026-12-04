import fs from 'fs';
import path from 'path';
import type { ClimateAlert, IoTSensorNode, RiskLevel, SensorReadingPoint } from '../shared/types.js';

interface PersistedDatabase {
  sensors: IoTSensorNode[];
  alerts: ClimateAlert[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'climate-db.json');

function generateInitialHistory(
  baseMoisture: number,
  baseTemp: number,
  baseHumidity: number,
  baseSolar: number,
  baseRain: number
): SensorReadingPoint[] {
  const now = Date.now();
  const points: SensorReadingPoint[] = [];
  for (let i = 11; i >= 0; i--) {
    const ts = new Date(now - i * 30 * 60 * 1000);
    const wave = Math.sin((11 - i) * 0.55);
    points.push({
      timestamp: ts.toISOString(),
      soilMoisturePct: Number(Math.max(6, Math.min(85, baseMoisture - i * 0.15 + wave * 1.1)).toFixed(1)),
      temperatureC: Number((baseTemp + wave * 1.8).toFixed(1)),
      humidityPct: Number(Math.max(15, Math.min(96, baseHumidity - wave * 3.5)).toFixed(1)),
      solarWm2: Math.max(0, Math.round(baseSolar + wave * 95)),
      rainfallMm: Number(Math.max(0, baseRain + (i % 5 === 0 ? 0.4 : 0)).toFixed(1)),
    });
  }
  return points;
}

export function evaluateSensorStatus(reading: SensorReadingPoint): RiskLevel {
  if (reading.soilMoisturePct < 18 || reading.temperatureC >= 42 || reading.rainfallMm >= 65) {
    return 'Critical';
  }
  if (reading.soilMoisturePct < 24 || reading.temperatureC >= 38.5 || reading.rainfallMm >= 35) {
    return 'Warning';
  }
  if (reading.soilMoisturePct < 30 || reading.temperatureC >= 35) {
    return 'Watch';
  }
  return 'Nominal';
}

function createSeedDatabase(): PersistedDatabase {
  const nowIso = new Date().toISOString();

  const rawNodes: Array<{
    id: string;
    name: string;
    district: string;
    state: string;
    crop: string;
    lat: number;
    lon: number;
    batteryPct: number;
    signalDbm: number;
    moisture: number;
    temp: number;
    humidity: number;
    solar: number;
    rain: number;
  }> = [
    {
      id: 'NODE-MH-01',
      name: 'Wardha Cotton Field Alpha',
      district: 'Wardha',
      state: 'Maharashtra',
      crop: 'Bt Cotton',
      lat: 20.7453,
      lon: 78.6022,
      batteryPct: 91,
      signalDbm: -74,
      moisture: 21.4,
      temp: 37.8,
      humidity: 36,
      solar: 790,
      rain: 0.0,
    },
    {
      id: 'NODE-RJ-02',
      name: 'Sikar Arid Millet Station',
      district: 'Sikar',
      state: 'Rajasthan',
      crop: 'Pearl Millet (Bajra)',
      lat: 27.6094,
      lon: 75.1399,
      batteryPct: 86,
      signalDbm: -81,
      moisture: 15.8,
      temp: 41.2,
      humidity: 24,
      solar: 865,
      rain: 0.0,
    },
    {
      id: 'NODE-PB-03',
      name: 'Ludhiana Canal Irrigated Plot',
      district: 'Ludhiana',
      state: 'Punjab',
      crop: 'Wheat / Paddy Rotation',
      lat: 30.901,
      lon: 75.8573,
      batteryPct: 95,
      signalDbm: -68,
      moisture: 36.2,
      temp: 28.4,
      humidity: 54,
      solar: 610,
      rain: 1.2,
    },
    {
      id: 'NODE-KA-04',
      name: 'Kolar Dryland Ragi Node',
      district: 'Kolar',
      state: 'Karnataka',
      crop: 'Finger Millet (Ragi)',
      lat: 13.1362,
      lon: 78.1291,
      batteryPct: 89,
      signalDbm: -76,
      moisture: 26.5,
      temp: 31.6,
      humidity: 48,
      solar: 720,
      rain: 0.4,
    },
    {
      id: 'NODE-OD-05',
      name: 'Cuttack Mahanadi Delta Node',
      district: 'Cuttack',
      state: 'Odisha',
      crop: 'Kharif Paddy',
      lat: 20.4625,
      lon: 85.883,
      batteryPct: 93,
      signalDbm: -72,
      moisture: 44.8,
      temp: 30.9,
      humidity: 72,
      solar: 540,
      rain: 6.4,
    },
    {
      id: 'NODE-BR-06',
      name: 'Nalanda Maize & Pulse Sensor',
      district: 'Nalanda',
      state: 'Bihar',
      crop: 'Maize & Lentil',
      lat: 25.1357,
      lon: 85.4437,
      batteryPct: 84,
      signalDbm: -79,
      moisture: 29.1,
      temp: 33.4,
      humidity: 51,
      solar: 685,
      rain: 0.0,
    },
  ];

  const sensors: IoTSensorNode[] = rawNodes.map((n) => {
    const history = generateInitialHistory(n.moisture, n.temp, n.humidity, n.solar, n.rain);
    const current = history[history.length - 1];
    return {
      id: n.id,
      name: n.name,
      district: n.district,
      state: n.state,
      crop: n.crop,
      lat: n.lat,
      lon: n.lon,
      status: evaluateSensorStatus(current),
      batteryPct: n.batteryPct,
      signalDbm: n.signalDbm,
      lastUpdated: nowIso,
      current,
      history,
    };
  });

  const alerts: ClimateAlert[] = [
    {
      id: 'ALT-1001',
      title: 'Root-Zone Moisture Deficit in Arid Bajra Belt',
      regionName: 'Sikar / Jaipur Arid Plains',
      state: 'Rajasthan',
      severity: 'Critical',
      category: 'Soil Moisture',
      source: 'IoT Telemetry',
      message:
        'Node NODE-RJ-02 reports root-zone moisture at 15.8% with ambient canopy temperature 41.2 °C under developing El Niño warming.',
      actionRecommended:
        'Trigger micro-drip life-saving irrigation between 05:00–07:30 IST and apply organic straw mulch to cut evaporation by 28%.',
      createdAt: new Date(Date.now() - 42 * 60 * 1000).toISOString(),
      acknowledged: false,
    },
    {
      id: 'ALT-1002',
      title: 'Dry Spell Watch for Vidarbha Cotton & Soybean',
      regionName: 'Pune / Vidarbha Belt',
      state: 'Maharashtra',
      severity: 'Warning',
      category: 'Drought Risk',
      source: 'IoT Telemetry',
      message:
        'Soil moisture in Wardha station dropped to 21.4% with zero measurable rainfall over 72 hours and rising evapotranspiration demand.',
      actionRecommended:
        'Defer top-dressing urea application until moisture recovers above 26%; open conservation furrows across slope contours.',
      createdAt: new Date(Date.now() - 115 * 60 * 1000).toISOString(),
      acknowledged: false,
    },
    {
      id: 'ALT-1003',
      title: 'ENSO +0.85 °C Advisory for Kharif Sowing Calendar',
      regionName: 'All-India Climate Grid',
      state: 'Pan-India',
      severity: 'Watch',
      category: 'ENSO Advisory',
      source: 'Open-Meteo Forecast',
      message:
        'Central Pacific Ocean Niño Index is trending upward (+0.85 °C). Rainfed districts should stage short-duration drought-tolerant seed varieties.',
      actionRecommended:
        'Students & Krishi Vigyan Kendras: monitor 7-day rainfall anomalies and promote contingency millets/pulses in rainfed talukas.',
      createdAt: new Date(Date.now() - 240 * 60 * 1000).toISOString(),
      acknowledged: false,
    },
  ];

  return { sensors, alerts };
}

function ensureStore(): PersistedDatabase {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(raw) as PersistedDatabase;
  } catch {
    const seed = createSeedDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
}

function saveStore(db: PersistedDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

export function getSensors(tick = false): IoTSensorNode[] {
  const db = ensureStore();
  if (tick) {
    const nowIso = new Date().toISOString();
    db.sensors = db.sensors.map((node) => {
      const jitterM = (Math.random() - 0.5) * 0.8;
      const jitterT = (Math.random() - 0.48) * 0.6;
      const jitterH = (Math.random() - 0.5) * 1.8;
      const nextPoint: SensorReadingPoint = {
        timestamp: nowIso,
        soilMoisturePct: Number(Math.max(5, Math.min(85, node.current.soilMoisturePct + jitterM)).toFixed(1)),
        temperatureC: Number(Math.max(10, Math.min(48, node.current.temperatureC + jitterT)).toFixed(1)),
        humidityPct: Number(Math.max(12, Math.min(98, node.current.humidityPct + jitterH)).toFixed(1)),
        solarWm2: Math.max(50, Math.min(1050, Math.round(node.current.solarWm2 + (Math.random() - 0.5) * 30))),
        rainfallMm: node.current.rainfallMm,
      };
      const updatedHistory = [...node.history.slice(-15), nextPoint];
      return {
        ...node,
        lastUpdated: nowIso,
        current: nextPoint,
        history: updatedHistory,
        status: evaluateSensorStatus(nextPoint),
      };
    });
    saveStore(db);
  }
  return db.sensors;
}

export function ingestSensorReading(input: {
  nodeId: string;
  soilMoisturePct: number;
  temperatureC: number;
  humidityPct: number;
  rainfallMm: number;
  solarWm2: number;
}): { node: IoTSensorNode; generatedAlert: ClimateAlert | null } {
  const db = ensureStore();
  const idx = db.sensors.findIndex((s) => s.id === input.nodeId);
  if (idx === -1) {
    throw new Error(`Sensor node ${input.nodeId} not found`);
  }

  const nowIso = new Date().toISOString();
  const reading: SensorReadingPoint = {
    timestamp: nowIso,
    soilMoisturePct: Number(input.soilMoisturePct.toFixed(1)),
    temperatureC: Number(input.temperatureC.toFixed(1)),
    humidityPct: Number(input.humidityPct.toFixed(1)),
    solarWm2: Math.round(input.solarWm2),
    rainfallMm: Number(input.rainfallMm.toFixed(1)),
  };

  const status = evaluateSensorStatus(reading);
  const target = db.sensors[idx];
  const updatedNode: IoTSensorNode = {
    ...target,
    lastUpdated: nowIso,
    current: reading,
    history: [...target.history.slice(-15), reading],
    status,
  };
  db.sensors[idx] = updatedNode;

  let generatedAlert: ClimateAlert | null = null;
  if (status === 'Critical' || status === 'Warning') {
    const isHeat = reading.temperatureC >= 38.5;
    const isRain = reading.rainfallMm >= 35;
    const category: ClimateAlert['category'] = isRain
      ? 'Heavy Rain'
      : isHeat && reading.soilMoisturePct >= 24
        ? 'Heatwave'
        : 'Soil Moisture';

    generatedAlert = {
      id: `ALT-${Date.now().toString().slice(-5)}`,
      title: `${status} ${category} Triggered at ${updatedNode.district}`,
      regionName: updatedNode.name,
      state: updatedNode.state,
      severity: status,
      category,
      source: 'IoT Telemetry',
      message: `${updatedNode.id} logged Soil Moisture ${reading.soilMoisturePct}%, Temp ${reading.temperatureC} °C, Rainfall ${reading.rainfallMm} mm.`,
      actionRecommended: isRain
        ? 'Clear field drainage channels immediately and suspend irrigation for 48 hours.'
        : isHeat
          ? 'Apply evening mist/drip irrigation and shade sensitive nursery seedlings.'
          : 'Schedule supplemental drip irrigation immediately and apply surface crop residue mulch.',
      createdAt: nowIso,
      acknowledged: false,
    };
    db.alerts = [generatedAlert, ...db.alerts].slice(0, 30);
  }

  saveStore(db);
  return { node: updatedNode, generatedAlert };
}

export function getAlerts(): ClimateAlert[] {
  const db = ensureStore();
  return db.alerts;
}

export function createAlert(payload: {
  title: string;
  regionName: string;
  state: string;
  severity: RiskLevel;
  category: ClimateAlert['category'];
  message: string;
  actionRecommended: string;
}): ClimateAlert {
  const db = ensureStore();
  const alert: ClimateAlert = {
    id: `ALT-${Date.now().toString().slice(-5)}`,
    ...payload,
    source: 'Community Broadcast',
    createdAt: new Date().toISOString(),
    acknowledged: false,
  };
  db.alerts = [alert, ...db.alerts].slice(0, 30);
  saveStore(db);
  return alert;
}

export function acknowledgeAlert(id: string, acknowledged: boolean): ClimateAlert {
  const db = ensureStore();
  const idx = db.alerts.findIndex((a) => a.id === id);
  if (idx === -1) {
    throw new Error(`Alert ${id} not found`);
  }
  db.alerts[idx] = { ...db.alerts[idx], acknowledged };
  saveStore(db);
  return db.alerts[idx];
}
