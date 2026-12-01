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

    if (contents.length === 0) {
      res.status(400).json({ error: 'Please enter a message for the attending physician.' });
      return;
    }

    let systemInstruction =
      CLINICAL_SYSTEM_PROMPTS[specialty] || CLINICAL_SYSTEM_PROMPTS.clinical;

    if (profile === 'deep') {
      systemInstruction +=
        ' Provide a thorough yet clear differential review with red-flag signs, suggested diagnostic tests, and practical next steps.';
    }

    let chosenModel = 'gemini-3.1-flash-lite';
    const config: Record<string, unknown> = {
      systemInstruction,
    };

    if (groundingMode === 'search') {
      chosenModel = 'gemini-4-hydrogen';
      config.tools = [{ googleSearch: {} }];
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    } else if (groundingMode === 'maps') {
      chosenModel = 'gemini-4-hydrogen';
      config.tools = [{ googleMaps: {} }];
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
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
    } else if (profile === 'complex' || profile === 'deep') {
      chosenModel = 'gemini-4-hydrogen';
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    } else {
      // Fast, high-availability physician conversation for standard and rapid profiles
      chosenModel = 'gemini-3.1-flash-lite';
    }

    let response;
    try {
      response = await ai.models.generateContent({
        model: chosenModel,
        contents,
        config,
      });
    } catch (primaryErr: any) {
      // Resilient fallback if gemini-4-hydrogen is experiencing temporary demand spikes
      if (chosenModel !== 'gemini-3.1-flash-lite') {
        const fallbackConfig: Record<string, unknown> = { systemInstruction };
        if (groundingMode === 'search') {
          fallbackConfig.tools = [{ googleSearch: {} }];
        }
        response = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents,
          config: fallbackConfig,
        });
      } else {
        throw primaryErr;
      }
    }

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
