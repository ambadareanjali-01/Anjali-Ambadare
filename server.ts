import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { getEnsoStatus, INDIAN_REGIONS } from './src/server/climateData.js';
import { generateCropAdvisory, runClimateChat } from './src/server/gemini.js';
import {
  acknowledgeAlert,
  createAlert,
  getAlerts,
  getSensors,
  ingestSensorReading,
} from './src/server/store.js';
import type {
  AudienceRole,
  DailyForecastPoint,
  IndianRegionMeta,
  RegionWeatherData,
  RiskLevel,
} from './src/shared/types.js';

const app = express();
app.use(express.json({ limit: '1mb' }));

interface OpenMeteoPayload {
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    precipitation?: number;
    wind_speed_10m?: number;
    soil_moisture_0_to_1cm?: number;
    surface_pressure?: number;
  };
  daily?: {
    time?: string[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_sum?: number[];
    precipitation_probability_max?: number[];
    et0_fao_evapotranspiration?: number[];
    uv_index_max?: number[];
  };
}

let indiaWeatherCache: { data: RegionWeatherData[]; expiresAt: number } | null = null;

function computeRegionalRisk(
  region: IndianRegionMeta,
  tempC: number,
  soilMoisturePct: number,
  weeklyRainMm: number,
  weeklyEt0Mm: number
): RegionWeatherData['computedRisk'] {
  const moistureStress = Math.max(0, (30 - soilMoisturePct) * 1.9);
  const heatStress = Math.max(0, (tempC - 32) * 3.8);
  const rainDeficitRatio = weeklyEt0Mm > 0 ? Math.max(0, (weeklyEt0Mm - weeklyRainMm) / weeklyEt0Mm) : 0.3;
  const ensoMultiplier = 0.75 + region.ensoSensitivity * 0.45;

  const rawDrought = Math.min(
    96,
    Math.max(8, Math.round((moistureStress * 0.45 + rainDeficitRatio * 42 + heatStress * 0.35) * ensoMultiplier))
  );
  const heatStressIndex = Number((tempC + (100 - Math.min(80, soilMoisturePct)) * 0.05).toFixed(1));

  let level: RiskLevel = 'Nominal';
  if (rawDrought >= 72 || tempC >= 41 || weeklyRainMm >= 140) {
    level = 'Critical';
  } else if (rawDrought >= 52 || tempC >= 37.5 || weeklyRainMm >= 85) {
    level = 'Warning';
  } else if (rawDrought >= 34 || tempC >= 34) {
    level = 'Watch';
  }

  let summary = 'Favorable moisture and mild thermal stress across root zone.';
  if (weeklyRainMm >= 85) {
    summary = 'Elevated convective rainfall over the next 7 days; inspect field drainage.';
  } else if (level === 'Critical') {
    summary = 'High evapotranspiration combined with low soil moisture and El Niño sensitivity.';
  } else if (level === 'Warning') {
    summary = 'Developing moisture deficit; schedule drip conservation and mulching.';
  } else if (level === 'Watch') {
    summary = 'Moderate warming trend; track 7-day precipitation balance closely.';
  }

  return {
    level,
    heatStressIndex,
    droughtRiskPct: rawDrought,
    summary,
  };
}

function mapOpenMeteoToRegion(
  region: IndianRegionMeta,
  payload: OpenMeteoPayload,
  source: 'open-meteo' | 'cached'
): RegionWeatherData {
  const curr = payload.current ?? {};
  const dailyRaw = payload.daily ?? {};

  const tempC = Number((curr.temperature_2m ?? 31.2).toFixed(1));
  const apparentTempC = Number((curr.apparent_temperature ?? tempC + 1.4).toFixed(1));
  const humidityPct = Math.round(curr.relative_humidity_2m ?? 52);
  const precipitationMm = Number((curr.precipitation ?? 0).toFixed(1));
  const windSpeedKmh = Number((curr.wind_speed_10m ?? 11.5).toFixed(1));
  const soilMoistureRaw = curr.soil_moisture_0_to_1cm ?? 0.24;
  const soilMoisturePct = Number((soilMoistureRaw * 100).toFixed(1));
  const pressureHpa = Math.round(curr.surface_pressure ?? 1009);

  const times = dailyRaw.time ?? [];
  const daily: DailyForecastPoint[] = times.map((dateStr, i) => {
    const dt = new Date(dateStr + 'T00:00:00');
    const label = dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
    return {
      date: dateStr,
      label,
      tempMax: Number((dailyRaw.temperature_2m_max?.[i] ?? tempC + 3).toFixed(1)),
      tempMin: Number((dailyRaw.temperature_2m_min?.[i] ?? tempC - 7).toFixed(1)),
      precipMm: Number((dailyRaw.precipitation_sum?.[i] ?? 0).toFixed(1)),
      precipProbPct: Math.round(dailyRaw.precipitation_probability_max?.[i] ?? 20),
      evapotranspirationMm: Number((dailyRaw.et0_fao_evapotranspiration?.[i] ?? 4.6).toFixed(1)),
      uvIndexMax: Number((dailyRaw.uv_index_max?.[i] ?? 7.5).toFixed(1)),
    };
  });

  const weeklyRainMm = daily.reduce((acc, d) => acc + d.precipMm, 0);
  const weeklyEt0Mm = daily.reduce((acc, d) => acc + d.evapotranspirationMm, 0);

  return {
    region,
    fetchedAt: new Date().toISOString(),
    source,
    current: {
      temperatureC: tempC,
      apparentTempC,
      humidityPct,
      precipitationMm,
      windSpeedKmh,
      soilMoisturePct,
      pressureHpa,
    },
    daily,
    computedRisk: computeRegionalRisk(region, tempC, soilMoisturePct, weeklyRainMm, weeklyEt0Mm),
  };
}

async function fetchOpenMeteoForecast(lats: number[], lons: number[]): Promise<OpenMeteoPayload[]> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', lats.join(','));
  url.searchParams.set('longitude', lons.join(','));
  url.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m,soil_moisture_0_to_1cm,surface_pressure'
  );
  url.searchParams.set(
    'daily',
    'temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration,uv_index_max,precipitation_probability_max'
  );
  url.searchParams.set('timezone', 'Asia/Kolkata');
  url.searchParams.set('forecast_days', '7');

  const response = await fetch(url.toString(), {
    signal: AbortSignal.timeout(7500),
  });
  if (!response.ok) {
    throw new Error(`Open-Meteo HTTP ${response.status}`);
  }
  const json = (await response.json()) as OpenMeteoPayload | OpenMeteoPayload[];
  return Array.isArray(json) ? json : [json];
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

// Live India multi-station Open-Meteo weather
app.get('/api/weather/india', async (_req, res) => {
  const now = Date.now();
  if (indiaWeatherCache && indiaWeatherCache.expiresAt > now) {
    return res.json({
      regions: indiaWeatherCache.data.map((r) => ({ ...r, source: 'cached' as const })),
    });
  }

  try {
    const payloads = await fetchOpenMeteoForecast(
      INDIAN_REGIONS.map((r) => r.lat),
      INDIAN_REGIONS.map((r) => r.lon)
    );
    const regions = INDIAN_REGIONS.map((region, idx) =>
      mapOpenMeteoToRegion(region, payloads[idx] ?? {}, 'open-meteo')
    );
    indiaWeatherCache = {
      data: regions,
      expiresAt: now + 8 * 60 * 1000,
    };
    return res.json({ regions });
  } catch (err) {
    if (indiaWeatherCache) {
      return res.json({
        regions: indiaWeatherCache.data.map((r) => ({ ...r, source: 'cached' as const })),
      });
    }
    const message = err instanceof Error ? err.message : 'Failed to fetch live Open-Meteo weather data';
    return res.status(502).json({ error: message });
  }
});

// Live Open-Meteo weather for any clicked point on the India map
app.get('/api/weather/point', async (req, res) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  const name = typeof req.query.name === 'string' && req.query.name.trim() ? req.query.name.trim() : 'Custom Indian Coordinate';

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 5 || lat > 38 || lon < 67 || lon > 98) {
    return res.status(400).json({ error: 'Coordinates must fall within India bounds (lat 5..38, lon 67..98).' });
  }

  try {
    const [payload] = await fetchOpenMeteoForecast([lat], [lon]);
    const customRegion: IndianRegionMeta = {
      id: `point-${lat.toFixed(2)}-${lon.toFixed(2)}`,
      name,
      state: `Lat ${lat.toFixed(2)}°N, Lon ${lon.toFixed(2)}°E`,
      zone: 'Selected Map Coordinate',
      lat,
      lon,
      primaryCrops: ['Rice', 'Pulses', 'Millet', 'Wheat'],
      soilType: 'Regional Agricultural Soil',
      ensoSensitivity: 0.7,
    };
    const data = mapOpenMeteoToRegion(customRegion, payload ?? {}, 'open-meteo');
    return res.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch Open-Meteo point forecast';
    return res.status(502).json({ error: message });
  }
});

// ENSO & Monsoon status
app.get('/api/enso', (_req, res) => {
  res.json(getEnsoStatus());
});

// IoT Field Sensor Nodes
app.get('/api/sensors', (req, res) => {
  const tick = req.query.tick === '1';
  const sensors = getSensors(tick);
  res.json({ sensors });
});

app.post('/api/sensors/ingest', (req, res) => {
  try {
    const { nodeId, soilMoisturePct, temperatureC, humidityPct, rainfallMm, solarWm2 } = req.body ?? {};
    if (
      typeof nodeId !== 'string' ||
      !Number.isFinite(Number(soilMoisturePct)) ||
      !Number.isFinite(Number(temperatureC)) ||
      !Number.isFinite(Number(humidityPct))
    ) {
      return res.status(400).json({ error: 'Invalid sensor telemetry payload.' });
    }

    const result = ingestSensorReading({
      nodeId,
      soilMoisturePct: Number(soilMoisturePct),
      temperatureC: Number(temperatureC),
      humidityPct: Number(humidityPct),
      rainfallMm: Number(rainfallMm ?? 0),
      solarWm2: Number(solarWm2 ?? 700),
    });
    return res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to ingest sensor telemetry';
    return res.status(400).json({ error: message });
  }
});

// Early Warning Alerts
app.get('/api/alerts', (_req, res) => {
  res.json({ alerts: getAlerts() });
});

app.post('/api/alerts', (req, res) => {
  const { title, regionName, state, severity, category, message, actionRecommended } = req.body ?? {};
  if (!title || !regionName || !message) {
    return res.status(400).json({ error: 'Title, regionName, and message are required.' });
  }
  const alert = createAlert({
    title: String(title).trim(),
    regionName: String(regionName).trim(),
    state: String(state || 'India').trim(),
    severity: severity || 'Warning',
    category: category || 'ENSO Advisory',
    message: String(message).trim(),
    actionRecommended: String(actionRecommended || 'Follow local Krishi Vigyan Kendra guidance.').trim(),
  });
  return res.status(201).json({ alert });
});

app.patch('/api/alerts/:id', (req, res) => {
  try {
    const acknowledged = Boolean(req.body?.acknowledged);
    const alert = acknowledgeAlert(req.params.id, acknowledged);
    return res.json({ alert });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Alert update failed';
    return res.status(404).json({ error: message });
  }
});

// Gemini AI Climate Assistant Chat
app.post('/api/ai/chat', async (req, res) => {
  try {
    const { messages, audienceRole, contextSummary } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Conversation messages array is required.' });
    }
    const validRole: AudienceRole =
      audienceRole === 'student' || audienceRole === 'community' ? audienceRole : 'farmer';

    const reply = await runClimateChat({
      messages,
      audienceRole: validRole,
      contextSummary: String(contextSummary ?? 'No live context attached.'),
    });
    return res.json({ reply });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gemini AI request failed';
    return res.status(500).json({ error: message });
  }
});

// Gemini AI Structured Crop & Drought Advisory
app.post('/api/ai/advisory', async (req, res) => {
  try {
    const {
      regionName,
      state,
      soilType,
      crop,
      temperatureC,
      humidityPct,
      soilMoisturePct,
      weeklyPrecipMm,
      simulatedOni,
    } = req.body ?? {};

    if (!regionName || !crop) {
      return res.status(400).json({ error: 'regionName and crop are required.' });
    }

    const advisory = await generateCropAdvisory({
      regionName: String(regionName),
      state: String(state ?? 'India'),
      soilType: String(soilType ?? 'Alluvial Loam'),
      crop: String(crop),
      temperatureC: Number(temperatureC ?? 32),
      humidityPct: Number(humidityPct ?? 50),
      soilMoisturePct: Number(soilMoisturePct ?? 25),
      weeklyPrecipMm: Number(weeklyPrecipMm ?? 12),
      simulatedOni: Number(simulatedOni ?? 0.85),
    });
    return res.json({ advisory });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gemini advisory generation failed';
    return res.status(500).json({ error: message });
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EL NIÑO AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
