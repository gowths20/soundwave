// Logs every network call (method, address, status, time) to the Xcode console.
// On in development builds, or in any build with EXPO_PUBLIC_LOG_NETWORK=1.
// Never logs headers or bodies, so tokens and passwords stay out of the logs.

const ENABLED = __DEV__ || process.env.EXPO_PUBLIC_LOG_NETWORK === '1';

// Release builds drop console.log/warn before they reach Xcode; only errors
// get through. So in Release the lines are printed at error level.
const out = __DEV__ ? console.log : console.error;

/** Hide query values (they can carry tokens); keep the path readable. */
function redact(url: string): string {
  const i = url.indexOf('?');
  if (i < 0) return url;
  const keys = url
    .slice(i + 1)
    .split('&')
    .map((p) => `${p.split('=')[0]}=…`)
    .join('&');
  return `${url.slice(0, i)}?${keys}`;
}

export const loggedFetch: typeof fetch = async (input, init) => {
  if (!ENABLED) return fetch(input, init);
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;
  const method = (init?.method ?? (input as Request)?.method ?? 'GET').toUpperCase();
  const started = Date.now();
  try {
    const res = await fetch(input, init);
    out(`[net] ${method} ${redact(url)} → ${res.status} (${Date.now() - started} ms)`);
    return res;
  } catch (e: any) {
    out(`[net] ${method} ${redact(url)} → FAILED after ${Date.now() - started} ms: ${e?.message ?? e}`);
    throw e;
  }
};
