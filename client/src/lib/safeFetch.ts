export async function safeFetch(
  url: string,
  init: RequestInit = {},
  timeoutMs = 5000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const isExternal = /^https?:\/\//i.test(url) && !url.startsWith(window.location.origin);
    return await fetch(url, {
      ...init,
      ...(isExternal
        ? { mode: 'cors' as RequestMode, credentials: 'omit' as RequestCredentials }
        : {}),
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
}
