import {
  ThinkingLevel,
  formatClinicalApiError,
  getClinicalAiClient,
  parseJsonBody,
  ServerlessReq,
  ServerlessRes,
} from '../_lib/clinicalAi.ts';

export default async function handler(req: ServerlessReq, res: ServerlessRes) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const ai = getClinicalAiClient();
    const {
      audioBase64,
      mimeType = 'audio/webm',
      textInput = '',
      history = [],
    } = parseJsonBody(req);

    let patientTranscript = String(textInput || '').trim();

    if (!patientTranscript && audioBase64) {
      const transcribeResp = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            { inlineData: { data: audioBase64, mimeType } },
            {
              text: 'Transcribe this spoken patient audio accurately. Output only the spoken words with no extra commentary.',
            },
          ],
        },
      });
      patientTranscript = (transcribeResp.text || '').trim();
    }

    if (!patientTranscript) {
      res.status(400).json({ error: 'No speech or text message was detected.' });
      return;
    }

    const priorTurns = Array.isArray(history)
      ? history.slice(-8).map((entry: { speaker: string; text: string }) => ({
          role: entry.speaker === 'patient' ? 'user' : 'model',
          parts: [{ text: String(entry.text || '') }],
        }))
      : [];

    const replyResp = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [...priorTurns, { role: 'user', parts: [{ text: patientTranscript }] }],
      config: {
        systemInstruction:
          'You are a calm, reassuring clinical triage specialist at Hospi-Chain Medical Center conducting a voice consultation. Reply in 2 to 4 clear, spoken sentences (no markdown bullets or asterisks). Ask focused follow-up questions about fever onset, exposure history, and red-flag symptoms, and provide clear isolation or emergency care guidance.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const clinicianText = (replyResp.text || '').trim();
    let audioWavBase64: string | null = null;

    if (clinicianText) {
      try {
        const ttsResp = await ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: clinicianText,
                  speechMetadata: {
                    style: 'Calm, empathetic, clear clinical triage nurse',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        });
        audioWavBase64 =
          ttsResp.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || null;
      } catch (ttsErr) {
        console.warn('Voice Consult TTS fallback skipped:', ttsErr);
      }
    }

    res.status(200).json({
      patientTranscript,
      clinicianText,
      audioWavBase64,
    });
  } catch (error: any) {
    console.error('Vercel Voice Turn API Error:', error);
    const status =
      error?.status === 503
        ? 503
        : error?.status === 429
        ? 429
        : error?.status === 403
        ? 403
        : 500;
    res.status(status).json({
      error: formatClinicalApiError(
        error,
        'Unable to process voice consultation turn.'
      ),
    });
  }
}
