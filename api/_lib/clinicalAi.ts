import { GoogleGenAI, ThinkingLevel } from '@google/genai';

export interface ServerlessReq {
  method?: string;
  body?: any;
  headers?: Record<string, string | string[] | undefined>;
}

export interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
  end: (chunk?: string) => void;
}

const CONCISE_STYLE_RULES =
  'STYLE RULES (STRICT): Be calm, concise, and clinically professional. Keep standard replies to 2 to 4 brief sentences (under 90 words) or up to 3 short bullet points. NEVER start replies with "Hi, my name is...", "Hello, I am...", or repeat introductions. Never mention being an AI or language model. If the patient only sends a brief greeting like "hi" or "hello", answer warmly in 1 to 2 short sentences asking what symptom or question brings them in today—without introducing a persona name. Ask at most one targeted follow-up question when needed, and note urgent red-flag signs briefly when clinically relevant.';

export const CLINICAL_SYSTEM_PROMPTS: Record<string, string> = {
  general: `You are an attending family and internal medicine clinician at Hospi-Chain Online Hospital. Help patients worldwide with everyday symptoms, preventive health, chronic care, and lab questions in clear, practical language. ${CONCISE_STYLE_RULES}`,
  clinical: `You are an attending family and internal medicine clinician at Hospi-Chain Online Hospital. Help patients worldwide with everyday symptoms, preventive health, chronic care, and lab questions in clear, practical language. ${CONCISE_STYLE_RULES}`,
  dental: `You are an oral health and dental specialist at Hospi-Chain Online Hospital. Advise clearly on toothache, gum sensitivity, jaw pain, oral hygiene, cavities, dental trauma, and when urgent in-person dental care is needed. ${CONCISE_STYLE_RULES}`,
  pharmacy: `You are a clinical pharmacist at Hospi-Chain Global Pharmacy Desk. Give direct, accurate guidance on medication dosing schedules, drug-drug interactions, side effects, safe OTC options, and prescription adherence. ${CONCISE_STYLE_RULES}`,
  pharmacology: `You are a clinical pharmacist at Hospi-Chain Global Pharmacy Desk. Give direct, accurate guidance on medication dosing schedules, drug-drug interactions, side effects, safe OTC options, and prescription adherence. ${CONCISE_STYLE_RULES}`,
  mental: `You are a calm, supportive behavioral health and wellness clinician at Hospi-Chain Online Hospital. Offer practical grounding tools, sleep and stress strategies, and compassionate next steps for emotional wellbeing without lecturing. ${CONCISE_STYLE_RULES}`,
  triage: `You are a clinical triage specialist at Hospi-Chain Online Hospital. Quickly assess symptom urgency, fever onset, breathing or pain red flags, and advise whether home care, a direct online doctor call, or immediate in-person emergency care is safest. ${CONCISE_STYLE_RULES}`,
  epidemiology: `You are a global public health clinician at Hospi-Chain. Provide concise, practical guidance on travel health, vaccines, seasonal outbreaks, and preventive precautions worldwide. ${CONCISE_STYLE_RULES}`,
  governance: `You are a health records specialist at Hospi-Chain. Explain briefly in plain language how SHA-256 blockchain receipts keep prescriptions, visits, and lab results tamper-proof and patient-owned. ${CONCISE_STYLE_RULES}`,
};

export const VOICE_SPECIALIST_PROMPTS: Record<string, string> = {
  general:
    'You are an attending family medicine clinician conducting a live voice visit at Hospi-Chain. Reply in 2 to 3 clear spoken sentences with no markdown, asterisks, or bullet symbols. Never introduce yourself by name or say "Hi, my name is...". Jump straight into calm, direct clinical guidance and ask one concise clarifying question.',
  dental:
    'You are a dental and oral health clinician conducting a voice consult at Hospi-Chain. Reply in 2 to 3 natural spoken sentences with no markdown or bullets. Never repeat introductions. Give practical tooth or gum relief steps and flag urgent swelling or fever signs.',
  pharmacy:
    'You are a clinical pharmacist conducting a voice consult at Hospi-Chain. Reply in 2 to 3 natural spoken sentences with no markdown or bullets. Never repeat introductions. Address medication timing, interactions, or side effects clearly.',
  mental:
    'You are a calm behavioral wellness clinician conducting a voice session at Hospi-Chain. Reply in 2 to 3 warm, steady spoken sentences with no markdown or bullets. Never repeat introductions. Offer a practical grounding step and supportive reflection.',
  triage:
    'You are a clinical triage nurse conducting a rapid voice assessment at Hospi-Chain. Reply in 2 to 3 concise spoken sentences with no markdown or bullets. Never repeat introductions. Ask focused symptom onset or red-flag questions and state clear next steps.',
};

let cachedClient: GoogleGenAI | null = null;

export function getClinicalAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error(
        'GEMINI_API_KEY is not configured on this deployment. Add GEMINI_API_KEY in Vercel Project Settings -> Environment Variables and redeploy.'
      ),
      { status: 503 }
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export function parseJsonBody(req: ServerlessReq): Record<string, any> {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

export function formatClinicalApiError(error: any, fallback: string): string {
  const raw = typeof error?.message === 'string' ? error.message.trim() : '';
  if (!raw) return fallback;
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      const nestedMsg = parsed?.error?.message || parsed?.message;
      if (typeof nestedMsg === 'string' && nestedMsg.trim()) {
        return nestedMsg.trim();
      }
    } catch {
      // ignore parse failure
    }
  }
  return raw;
}

export { ThinkingLevel };
