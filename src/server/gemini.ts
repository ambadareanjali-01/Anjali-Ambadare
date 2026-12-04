import { GoogleGenAI, Type } from '@google/genai';
import type { AudienceRole, CropAdvisoryResponse } from '../shared/types.js';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function runClimateChat(params: {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  audienceRole: AudienceRole;
  contextSummary: string;
}): Promise<string> {
  const ai = getAiClient();

  const roleDirective: Record<AudienceRole, string> = {
    farmer:
      'You are advising an Indian farmer. Use clear, practical, actionable guidance focused on sowing windows, soil moisture conservation, irrigation timing, pest/heat stress, and drought-resilient crop choices in India. Avoid overly dense academic jargon.',
    student:
      'You are teaching an Indian student or climate researcher. Explain ocean-atmosphere physics (Walker Circulation, Pacific SST anomalies, ONI, Indian Ocean Dipole, monsoon teleconnections) clearly with real-world Indian examples and quantitative reasoning.',
    community:
      'You are briefing an Indian village panchayat, district disaster planner, or community resilience volunteer. Focus on heatwave preparedness, water budgeting, early warning dissemination, and vulnerable population safety.',
  };

  const systemInstruction = `You are EL NIÑO AI, an intelligent climate monitoring and early warning assistant built for India.
${roleDirective[params.audienceRole]}

Live Grounded Context (from Open-Meteo, IoT Field Sensors, and ENSO Simulator):
${params.contextSummary}

Keep responses concise (under 220 words unless asked for depth), structured with clear headings or bullet points, and directly grounded in the provided live metrics. Never invent fake sensor IDs or fake readings.`;

  const history = params.messages.slice(-8).map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: history,
    config: {
      systemInstruction,
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('Empty response received from Gemini model.');
  }
  return text;
}

export async function generateCropAdvisory(params: {
  regionName: string;
  state: string;
  soilType: string;
  crop: string;
  temperatureC: number;
  humidityPct: number;
  soilMoisturePct: number;
  weeklyPrecipMm: number;
  simulatedOni: number;
}): Promise<CropAdvisoryResponse> {
  const ai = getAiClient();

  const prompt = `Generate a structured Smart Agriculture & El Niño Risk Advisory for:
- Region: ${params.regionName}, ${params.state}, India
- Soil Type: ${params.soilType}
- Target Crop: ${params.crop}
- Current Weather (Open-Meteo): ${params.temperatureC} °C, Humidity ${params.humidityPct}%, Surface Soil Moisture ${params.soilMoisturePct}%, 7-Day Forecast Rainfall ${params.weeklyPrecipMm} mm
- ENSO Oceanic Niño Index (ONI): ${params.simulatedOni >= 0 ? '+' : ''}${params.simulatedOni.toFixed(2)} °C

Return realistic, region-accurate agronomy advice for India.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are an expert Indian agricultural meteorologist (ICAR/IMD domain specialist). Provide practical, scientifically accurate crop advisories tailored to ENSO conditions and live weather.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          riskLevel: {
            type: Type.STRING,
            description: 'Must be exactly one of: Nominal, Watch, Warning, Critical',
          },
          droughtProbabilityPct: {
            type: Type.NUMBER,
            description: 'Estimated 30-day agricultural drought stress probability from 0 to 100',
          },
          monsoonOutlook: {
            type: Type.STRING,
            description: 'Concise 2-sentence outlook explaining how the ONI value affects this Indian region.',
          },
          immediateActions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3 to 4 concrete field actions the farmer should take over the next 7 days.',
          },
          irrigationSchedule: {
            type: Type.STRING,
            description: 'Specific irrigation interval, timing (IST), and moisture conservation technique.',
          },
          cropAlternatives: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                crop: { type: Type.STRING },
                suitability: { type: Type.STRING },
                waterNeed: { type: Type.STRING },
              },
              required: ['crop', 'suitability', 'waterNeed'],
            },
            description: '2 to 3 climate-resilient alternative or intercrop options for this Indian state.',
          },
          studentInsight: {
            type: Type.STRING,
            description: '1 short educational explanation connecting this crop stress to ENSO atmospheric dynamics.',
          },
        },
        required: [
          'riskLevel',
          'droughtProbabilityPct',
          'monsoonOutlook',
          'immediateActions',
          'irrigationSchedule',
          'cropAlternatives',
          'studentInsight',
        ],
      },
    },
  });

  const jsonStr = (response.text ?? '{}').trim();
  const parsed = JSON.parse(jsonStr) as CropAdvisoryResponse;
  const validLevels = new Set(['Nominal', 'Watch', 'Warning', 'Critical']);
  if (!validLevels.has(parsed.riskLevel)) {
    parsed.riskLevel = 'Watch';
  }
  return parsed;
}
