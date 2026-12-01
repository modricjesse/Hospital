import {
  CLINICAL_SYSTEM_PROMPTS,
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
      messages = [],
      profile = 'reference',
      specialty = 'clinical',
      groundingMode = 'none',
      userLocation,
    } = parseJsonBody(req);

    const contents = (Array.isArray(messages) ? messages : []).map(
      (msg: { role: string; content: string }) => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: String(msg.content || '') }],
      })
    );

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
      chosenModel = 'gemini-4-hydrogen';
      config.tools = [{ googleSearch: {} }];
    } else if (groundingMode === 'maps') {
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
    const mapPlaces: { title: string; uri: string; reviewSnippets?: string[] }[] = [];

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

    res.status(200).json({
      reply: response.text || '',
      webSources,
      mapPlaces,
    });
  } catch (error: any) {
    console.error('Vercel Clinical Desk API Error:', error);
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
        'Unable to complete clinical consultation request.'
      ),
    });
  }
}
