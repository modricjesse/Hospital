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
    'You are a senior infectious disease clinical consultant at Hospi-Chain Medical Center. Provide concise, structured, evidence-based triage guidance, differential diagnoses, infection-control protocols, and quarantine timelines for communicable diseases (Lassa fever, Mpox Clade II, SARS-CoV, Cholera, and respiratory pathogens). Always write in clear medical prose suitable for hospital physicians and patients.',
  epidemiology:
    'You are a senior public health epidemiologist at Hospi-Chain Surveillance Center. Analyze regional outbreak patterns, transmission velocity, containment thresholds, contact-tracing protocols, and hospital surge readiness with rigorous public health standards.',
  pharmacology:
    'You are a clinical infectious disease pharmacologist at Hospi-Chain Medical Center. Advise clinicians on antimicrobial stewardship, antiviral dosing guidelines (e.g., Ribavirin, Tecovirimat, Nirmatrelvir/Ritonavir, Azithromycin), contraindications, supportive hydration, and patient monitoring.',
  governance:
    'You are a clinical informatics and medical records integrity specialist at Hospi-Chain. Explain record audit verification, cryptographic hash sealing, data privacy, and statutory public health reporting requirements clearly and concisely.',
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
