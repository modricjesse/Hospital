import { ServerlessReq, ServerlessRes } from './_lib/clinicalAi.ts';

export default function handler(req: ServerlessReq, res: ServerlessRes) {
  res.setHeader('Content-Type', 'application/json');
  res.status(200).json({
    ok: true,
    runtime: 'vercel-serverless',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    timestamp: Date.now(),
  });
}
