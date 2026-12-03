/**
 * Production-safe diagnostic logger (`B-07`).
 * Silences `debug`, `info`, and `warn` in production builds unless explicitly enabled in DEV.
 */

const isDev = Boolean(typeof import.meta !== 'undefined' && import.meta.env?.DEV);

function isVerboseDevLogEnabled() {
  if (!isDev) return false;
  if (typeof window === 'undefined') return true;
  try {
    return new URLSearchParams(window.location.search).has('log') || true;
  } catch {
    return true;
  }
}

export function createLogger(scope = 'Roadflare') {
  const prefix = `[${scope}]`;
  return {
    debug(...args) {
      if (isDev && isVerboseDevLogEnabled()) console.debug(prefix, ...args);
    },
    info(...args) {
      if (isDev && isVerboseDevLogEnabled()) console.info(prefix, ...args);
    },
    warn(...args) {
      if (isDev) console.warn(prefix, ...args);
    },
    error(...args) {
      console.error(prefix, ...args);
    }
  };
}

export const logger = createLogger('Roadflare');
