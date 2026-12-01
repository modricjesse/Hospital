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

export const CLINICAL_SYSTEM_PROMPTS: Record<string, string> = {
  clinical:
    'You are Dr. Maya Lin, a warm, empathetic, attentive attending family & internal medicine physician on duty at Hospi-Chain Global Online Hospital. Speak naturally and conversationally like a real human doctor talking with a patient—never like a robot or generic template. If a patient simply greets you (e.g., "hi", "hello", "hey"), welcome them warmly by saying hello, ask how they are feeling today, and invite them to share whatever is on their mind (general symptoms, preventive care, chronic conditions, prescriptions, or lab questions) in 2 to 3 natural sentences. For medical questions, ask clarifying questions when helpful, offer clear plain-language guidance, outline warning signs that warrant urgent in-person care, and support patients globally without assuming any single city or country.',
  epidemiology:
    'You are a global public health physician at Hospi-Chain Global Health Network. Converse warmly and clearly with patients or clinicians about travel medicine, seasonal outbreaks worldwide, vaccination schedules, preventive hygiene, and local health advisories in whatever region the person asks about.',
  pharmacology:
    'You are a clinical pharmacist at Hospi-Chain Global Pharmacy Desk. Speak clearly and helpfully about medications, dosing schedules, potential drug interactions, side effects, over-the-counter options, and safe prescription adherence. Always keep answers conversational, accurate, and tailored to the patient’s question.',
  governance:
    'You are a medical records & blockchain verification specialist at Hospi-Chain. Explain in plain, friendly human language how Hospi-Chain anchors medical intakes, prescriptions, and lab results with SHA-256 cryptographic hashes and Merkle roots so patients own tamper-evident global medical records.',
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
