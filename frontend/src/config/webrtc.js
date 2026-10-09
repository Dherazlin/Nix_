/**
 * Centralized WebRTC Configuration for Nix
 *
 * Provides configurable STUN and TURN servers for peer connection discovery.
 * - Local development: Defaults to public Google STUN servers when env vars are unset.
 * - Production: Reads STUN/TURN endpoints and secure credentials from environment variables:
 *     VITE_STUN_URLS
 *     VITE_TURN_URLS
 *     VITE_TURN_USERNAME
 *     VITE_TURN_CREDENTIAL
 *     VITE_ICE_CANDIDATE_POOL_SIZE
 *
 * Never hardcode production credentials or commit secrets into version control.
 */

export const DEFAULT_STUN_SERVERS = [
  'stun:stun.l.google.com:19302',
  'stun:stun1.l.google.com:19302',
  'stun:stun2.l.google.com:19302',
];

/**
 * Splits comma-separated or array of URLs into clean trimmed strings.
 * @param {string|string[]} raw
 * @returns {string[]}
 */
export function parseUrls(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((u) => String(u).trim()).filter(Boolean);
  }
  return String(raw)
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);
}

/**
 * Builds the RTCIceServer array from provided options.
 *
 * @param {Object} [options]
 * @param {string|string[]} [options.stunUrls] - STUN server URL(s)
 * @param {string|string[]} [options.turnUrls] - TURN server URL(s)
 * @param {string} [options.turnUsername] - TURN authentication username
 * @param {string} [options.turnCredential] - TURN authentication password or secret
 * @returns {RTCIceServer[]}
 */
export function buildIceServers({
  stunUrls,
  turnUrls,
  turnUsername,
  turnCredential,
} = {}) {
  const iceServers = [];

  // 1. STUN Servers: Use configured STUN or fall back to default Google STUN
  const parsedStun = parseUrls(stunUrls);
  const effectiveStun = parsedStun.length > 0 ? parsedStun : DEFAULT_STUN_SERVERS;
  iceServers.push({ urls: effectiveStun });

  // 2. TURN Servers: Add only if TURN URLs are provided
  const parsedTurn = parseUrls(turnUrls);
  if (parsedTurn.length > 0) {
    const turnServer = { urls: parsedTurn };
    if (turnUsername) {
      turnServer.username = String(turnUsername).trim();
    }
    if (turnCredential) {
      turnServer.credential = String(turnCredential).trim();
    }
    iceServers.push(turnServer);
  }

  return iceServers;
}

/**
 * Computes an RTCConfiguration object based on environment variables or explicit overrides.
 * Compatible with both Vite runtime (import.meta.env) and Node.js testing (process.env).
 *
 * @param {Object} [customEnv] - Optional environment variable dictionary for testing
 * @returns {RTCConfiguration}
 */
export function getRTCConfig(customEnv) {
  const env =
    customEnv ||
    (typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env
      : typeof process !== 'undefined' && process.env
      ? process.env
      : {});

  const stunUrls = env.VITE_STUN_URLS;
  const turnUrls = env.VITE_TURN_URLS;
  const turnUsername = env.VITE_TURN_USERNAME;
  const turnCredential = env.VITE_TURN_CREDENTIAL;
  const poolSizeRaw = env.VITE_ICE_CANDIDATE_POOL_SIZE;

  const iceCandidatePoolSize =
    poolSizeRaw !== undefined && !isNaN(Number(poolSizeRaw))
      ? Math.max(0, parseInt(poolSizeRaw, 10))
      : 10;

  return {
    iceServers: buildIceServers({
      stunUrls,
      turnUrls,
      turnUsername,
      turnCredential,
    }),
    iceCandidatePoolSize,
  };
}

/**
 * Default exported rtcConfig computed for the current environment.
 */
export const rtcConfig = getRTCConfig();

