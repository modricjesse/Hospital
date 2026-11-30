import 'dotenv/config';
import express from 'express';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, LiveServerMessage, Modality, ThinkingLevel } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth, AuthRequest } from './src/middleware/auth.ts';
import {
  getOrCreateUser,
  insertConsultationWithPrescription,
  insertSymptomIntake,
  listClinicalRecords,
  markPrescriptionDispensed,
} from './src/db/repository.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 3000;

app.use(express.json({ limit: '50mb' }));

// Shared server-side GenAI client with required User-Agent
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const CLINICAL_SYSTEM_PROMPTS: Record<string, string> = {
  clinical:
    'You are a senior infectious disease clinical consultant at Hospi-Chain Medical Center. Provide concise, structured, evidence-based triage guidance, differential diagnoses, infection-control protocols, and quarantine timelines for communicable diseases (Lassa fever, Mpox Clade II, SARS-CoV, Cholera, and respiratory pathogens). Always write in clear medical prose suitable for hospital physicians and patients.',
  epidemiology:
    'You are a senior public health epidemiologist at Hospi-Chain Surveillance Center. Analyze regional outbreak patterns, transmission velocity, containment thresholds, contact-tracing protocols, and hospital surge readiness with rigorous public health standards.',
  pharmacology:
    'You are a clinical infectious disease pharmacologist at Hospi-Chain Medical Center. Advise clinicians on antimicrobial stewardship, antiviral dosing guidelines (e.g., Ribavirin, Tecovirimat, Nirmatrelvir/Ritonavir, Azithromycin), contraindications, supportive hydration, and patient monitoring.',
  governance:
    'You are a clinical informatics and medical records integrity specialist at Hospi-Chain. Explain record audit verification, cryptographic hash sealing, data privacy, and statutory public health reporting requirements clearly and concisely.',
};

// Clinical Desk endpoint supporting multi-turn chat, Search Grounding, and Maps Grounding
async function handleClinicalDesk(req: express.Request, res: express.Response) {
  try {
    const {
      messages = [],
      profile = 'reference',
      specialty = 'clinical',
      groundingMode = 'none',
      userLocation,
    } = req.body;

    const contents = (messages || []).map((msg: { role: string; content: string }) => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content || '' }],
    }));

    let systemInstruction =
      CLINICAL_SYSTEM_PROMPTS[specialty] || CLINICAL_SYSTEM_PROMPTS.clinical;

    if (profile === 'deep') {
      systemInstruction +=
        ' Present a thorough differential diagnostic analysis with prioritized red-flag criteria, confirmatory laboratory recommendations, and step-by-step isolation precautions.';
    }

    let chosenModel = 'gemini-4-hydrogen';
    const config: Record<string, unknown> = {
      systemInstruction,
    };

    if (groundingMode === 'search') {
      // Google Search Grounding via gemini-4-hydrogen
      chosenModel = 'gemini-4-hydrogen';
      config.tools = [{ googleSearch: {} }];
    } else if (groundingMode === 'maps') {
      // Google Maps Grounding via gemini-4-hydrogen (never combine with googleSearch or responseSchema)
      chosenModel = 'gemini-4-hydrogen';
      config.tools = [{ googleMaps: {} }];
      if (
        userLocation &&
        typeof userLocation.latitude === 'number' &&
        typeof userLocation.longitude === 'number'
      ) {
        config.toolConfig = {
          retrievalConfig: {
            latLng: {
              latitude: userLocation.latitude,
              longitude: userLocation.longitude,
            },
          },
        };
      }
    } else if (profile === 'rapid') {
      chosenModel = 'gemini-3.1-flash-lite';
    } else if (profile === 'complex' || profile === 'deep') {
      chosenModel = 'gemini-4-hydrogen';
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
    } else {
      chosenModel = 'gemini-4-hydrogen';
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.MEDIUM };
    }

    const response = await ai.models.generateContent({
      model: chosenModel,
      contents,
      config,
    });

    const groundingChunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];

    const webSources: { title: string; uri: string }[] = [];
    const mapPlaces: {
      title: string;
      uri: string;
      reviewSnippets?: string[];
    }[] = [];

    for (const chunk of groundingChunks as any[]) {
      if (chunk?.web?.uri) {
        webSources.push({
          title: chunk.web.title || chunk.web.uri,
          uri: chunk.web.uri,
        });
      }
      if (chunk?.maps?.uri) {
        const snippets: string[] = [];
        const reviewSources = chunk.maps.placeAnswerSources?.reviewSnippets;
        if (Array.isArray(reviewSources)) {
          for (const r of reviewSources) {
            if (typeof r === 'string') snippets.push(r);
            else if (r?.content) snippets.push(r.content);
          }
        }
        mapPlaces.push({
          title: chunk.maps.title || 'Medical Facility',
          uri: chunk.maps.uri,
          reviewSnippets: snippets.length > 0 ? snippets : undefined,
        });
      }
    }

    res.json({
      reply: response.text || '',
      webSources,
      mapPlaces,
    });
  } catch (error: any) {
    console.error('Clinical Desk API Error:', error);
    const status = error?.status === 429 ? 429 : error?.status === 403 ? 403 : 500;
    res.status(status).json({
      error: error?.message || 'Unable to complete clinical consultation request.',
    });
  }
}

app.post('/api/clinical/desk', handleClinicalDesk);
app.post('/api/chat', handleClinicalDesk);

// Audio Transcription endpoint (gemini-3.5-transcribe)
async function handleTranscribe(req: express.Request, res: express.Response) {
  try {
    const { audioBase64, mimeType = 'audio/webm' } = req.body;
    if (!audioBase64) {
      return res.status(400).json({ error: 'Audio payload is required.' });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: [
        {
          inlineData: {
            data: audioBase64,
            mimeType,
          },
        },
        {
          text: 'Transcribe this spoken clinical audio accurately. Output strictly the transcribed speech text with no commentary or preamble.',
        },
      ],
    });

    res.json({ transcription: response.text || '' });
  } catch (error: any) {
    console.error('Transcription API Error:', error);
    res.status(500).json({ error: error?.message || 'Unable to transcribe audio.' });
  }
}

app.post('/api/clinical/transcribe', handleTranscribe);
app.post('/api/transcribe', handleTranscribe);

// Cloud SQL PostgreSQL Authenticated Clinical API Routes
app.post('/api/db/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user?.uid;
    const email = req.user?.email || 'clinician@hospichain.org';
    const name = req.user?.name || req.body?.displayName;
    if (!uid) {
      return res.status(401).json({ error: 'Authenticated user required.' });
    }
    const user = await getOrCreateUser(uid, email, name);
    res.json({ synced: true, user });
  } catch (error: any) {
    console.error('DB Sync route failed:', error);
    res.status(500).json({ error: error?.message || 'Unable to synchronize clinical profile.' });
  }
});

app.get('/api/db/records', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (req.user?.uid && req.user?.email) {
      await getOrCreateUser(req.user.uid, req.user.email, req.user.name);
    }
    const records = await listClinicalRecords();
    res.json(records);
  } catch (error: any) {
    console.error('Fetch records route failed:', error);
    res.status(500).json({ error: error?.message || 'Unable to load clinical records.' });
  }
});

app.post('/api/db/intakes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user?.uid;
    const email = req.user?.email || 'patient@hospichain.org';
    if (!uid) return res.status(401).json({ error: 'Authentication required.' });

    await getOrCreateUser(uid, email, req.user?.name);
    const body = req.body || {};

    if (!body.id || !body.category || typeof body.temperature !== 'number') {
      return res.status(400).json({ error: 'Incomplete intake record fields.' });
    }

    const record = await insertSymptomIntake({
      id: String(body.id).slice(0, 80),
      patientUid: uid,
      patientName: String(body.patientName || req.user?.name || 'Patient').slice(0, 120),
      patientAddress: String(body.patientAddress || '').slice(0, 64),
      category: String(body.category).slice(0, 80),
      temperature: Number(body.temperature),
      onsetDate: String(body.onsetDate || '').slice(0, 32),
      visibleSigns: Array.isArray(body.visibleSigns) ? body.visibleSigns.slice(0, 12) : [],
      exposureDays: Number(body.exposureDays || 0),
      testAttachmentName: body.testAttachmentName ? String(body.testAttachmentName).slice(0, 120) : undefined,
      clinicalNotes: String(body.clinicalNotes || '').slice(0, 2000),
      ipfsHash: String(body.ipfsHash || '').slice(0, 128),
      severity: String(body.severity || 'Moderate').slice(0, 24),
      status: String(body.status || 'Pending_Triage').slice(0, 32),
    });

    res.status(201).json({ intake: record });
  } catch (error: any) {
    console.error('Insert intake route failed:', error);
    res.status(500).json({ error: error?.message || 'Unable to save intake record.' });
  }
});

app.post('/api/db/consultations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user?.uid;
    const email = req.user?.email || 'doctor@hospichain.org';
    if (!uid) return res.status(401).json({ error: 'Authentication required.' });

    await getOrCreateUser(uid, email, req.user?.name);
    const { consultation, prescription } = req.body || {};

    if (!consultation?.id || !consultation?.pathogenRef) {
      return res.status(400).json({ error: 'Incomplete consultation data.' });
    }

    const saved = await insertConsultationWithPrescription({
      consultation: {
        id: String(consultation.id).slice(0, 80),
        intakeId: consultation.intakeId ? String(consultation.intakeId).slice(0, 80) : undefined,
        patientUid: String(consultation.patientUid || uid).slice(0, 128),
        patientAddress: String(consultation.patientAddress || '').slice(0, 64),
        doctorUid: uid,
        doctorName: String(consultation.doctorName || req.user?.name || 'Attending Physician').slice(0, 120),
        pathogenRef: String(consultation.pathogenRef).slice(0, 120),
        icd11Code: String(consultation.icd11Code || '').slice(0, 32),
        isCommunicable: Boolean(consultation.isCommunicable),
        quarantineEnforced: Boolean(consultation.quarantineEnforced),
        quarantineReleaseTs: Number(consultation.quarantineReleaseTs || 0),
        clinicalNotes: String(consultation.clinicalNotes || '').slice(0, 2000),
        ipfsClinicalHash: String(consultation.ipfsClinicalHash || '').slice(0, 128),
        txHash: String(consultation.txHash || '').slice(0, 128),
        blockNumber: Number(consultation.blockNumber || 1),
      },
      prescription: prescription
        ? {
            id: String(prescription.id).slice(0, 80),
            patientName: String(prescription.patientName || '').slice(0, 120),
            doctorName: String(prescription.doctorName || '').slice(0, 120),
            medicationName: String(prescription.medicationName || '').slice(0, 200),
            dosageSchedule: String(prescription.dosageSchedule || '').slice(0, 300),
          }
        : undefined,
    });

    res.status(201).json({ consultation: saved });
  } catch (error: any) {
    console.error('Insert consultation route failed:', error);
    res.status(500).json({ error: error?.message || 'Unable to save consultation record.' });
  }
});

app.patch('/api/db/prescriptions/:id/dispense', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id || '').slice(0, 80);
    if (!id) return res.status(400).json({ error: 'Prescription ID is required.' });
    const updated = await markPrescriptionDispensed(id);
    res.json({ prescription: updated });
  } catch (error: any) {
    console.error('Dispense prescription route failed:', error);
    res.status(500).json({ error: error?.message || 'Unable to update prescription.' });
  }
});

// WebSocket Server for Real-Time Voice Consult (gemini-3.8-live)
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const pathname = new URL(request.url || '/', `http://${request.headers.host}`).pathname;
  if (pathname === '/ws/voice-consult' || pathname === '/ws/live') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else {
    socket.destroy();
  }
});

wss.on('connection', async (clientWs: WebSocket) => {
  let session: any = null;

  try {
    session = await ai.live.connect({
      model: 'gemini-3.8-live',
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction:
          'You are a calm, reassuring clinical triage specialist at Hospi-Chain Medical Center conducting a live voice consultation. Speak clearly and concisely in natural medical language. Ask focused follow-up questions about symptoms, fever onset, exposure history, and warning signs, and provide clear isolation or emergency care guidance.',
      },
      callbacks: {
        onmessage: (message: LiveServerMessage) => {
          if (clientWs.readyState !== WebSocket.OPEN) return;

          const content = message.serverContent;
          if (content?.inputTranscription?.text) {
            clientWs.send(
              JSON.stringify({
                type: 'inputTranscript',
                text: content.inputTranscription.text,
              })
            );
          }
          if (content?.outputTranscription?.text) {
            clientWs.send(
              JSON.stringify({
                type: 'outputTranscript',
                text: content.outputTranscription.text,
              })
            );
          }

          for (const part of content?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              clientWs.send(
                JSON.stringify({ type: 'audio', audio: part.inlineData.data })
              );
            }
            if (part.text) {
              clientWs.send(JSON.stringify({ type: 'text', text: part.text }));
            }
          }

          if (content?.interrupted) {
            clientWs.send(JSON.stringify({ type: 'interrupted' }));
          }
        },
        onerror: (err: any) => {
          console.error('Voice Consult session error:', err);
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(
              JSON.stringify({
                type: 'error',
                error: err?.message || 'Voice consultation connection interrupted.',
              })
            );
          }
        },
        onclose: () => {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ type: 'closed' }));
          }
        },
      },
    });

    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify({ type: 'ready' }));
    }

    clientWs.on('message', (data: any) => {
      if (!session) return;
      try {
        const payload = JSON.parse(data.toString());
        if (payload.type === 'audio' && payload.audio) {
          session.sendRealtimeInput({
            audio: {
              data: payload.audio,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } else if (payload.type === 'text' && payload.text) {
          session.sendRealtimeInput({
            text: payload.text,
          });
        }
      } catch (err) {
        console.error('Error handling voice consult message:', err);
      }
    });

    clientWs.on('close', () => {
      if (session) {
        try {
          session.close();
        } catch {}
      }
    });
  } catch (err: any) {
    console.error('Unable to establish live voice session:', err);
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(
        JSON.stringify({
          type: 'error',
          error: err?.message || 'Unable to connect to voice consultation service.',
        })
      );
    }
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  server.listen(port, () => {
    console.log(`Hospi-Chain clinical server listening on port ${port}`);
  });
}

startServer();
