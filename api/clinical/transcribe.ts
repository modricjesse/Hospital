import {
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
    const { audioBase64, mimeType = 'audio/webm' } = parseJsonBody(req);

    if (!audioBase64) {
      res.status(400).json({ error: 'Audio payload is required.' });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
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
      },
    });

    res.status(200).json({ transcription: (response.text || '').trim() });
  } catch (error: any) {
    console.error('Vercel Transcription API Error:', error);
    const status =
      error?.status === 503
        ? 503
        : error?.status === 429
        ? 429
        : error?.status === 403
        ? 403
        : 500;
    res.status(status).json({
      error: formatClinicalApiError(error, 'Unable to transcribe audio.'),
    });
  }
}
