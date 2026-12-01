/**
 * Safely reads and parses a Fetch API Response as JSON.
 * Prevents raw `SyntaxError: Unexpected token ... is not valid JSON` crashes
 * when a reverse proxy, gateway, or server returns plain text or HTML (e.g., 404/502 pages).
 */
export async function safeParseJson<T = Record<string, any>>(
  response: Response,
  fallbackError = 'Unable to reach clinical service. Please try again.'
): Promise<{ ok: boolean; status: number; data: T | null; error: string | null }> {
  let rawText = '';
  try {
    rawText = await response.text();
  } catch {
    return {
      ok: false,
      status: response.status,
      data: null,
      error: fallbackError,
    };
  }

  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: response.ok,
      status: response.status,
      data: null,
      error: response.ok ? null : `${fallbackError} (HTTP ${response.status})`,
    };
  }

  try {
    const parsed = JSON.parse(trimmed) as T & { error?: string | { message?: string } };
    if (!response.ok) {
      const apiErr =
        typeof parsed?.error === 'string'
          ? parsed.error
          : parsed?.error?.message || `${fallbackError} (HTTP ${response.status})`;
      return {
        ok: false,
        status: response.status,
        data: parsed,
        error: apiErr,
      };
    }
    return {
      ok: true,
      status: response.status,
      data: parsed,
      error: null,
    };
  } catch {
    // Non-JSON body (e.g. HTML error page or plain-text proxy 404 like "The page could not be found")
    const looksLikeNotFound =
      response.status === 404 || /page could not be found|not found/i.test(trimmed);
    const friendlyError = looksLikeNotFound
      ? 'The clinical service endpoint could not be reached right now (HTTP 404). Please refresh the page or try again in a moment.'
      : `${fallbackError} (HTTP ${response.status})`;
    return {
      ok: false,
      status: response.status,
      data: null,
      error: friendlyError,
    };
  }
}
