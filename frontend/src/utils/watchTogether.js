/**
 * Watch Together shared utilities for URL parsing, player detection, and time formatting.
 */

/**
 * Validates that a string is a syntactically valid HTTP or HTTPS URL.
 * Does NOT reject unknown domains or rely on an allowlist.
 *
 * @param {string} string
 * @returns {boolean}
 */
export function isValidUrl(string) {
  if (!string || typeof string !== 'string') return false;
  const trimmed = string.trim();
  if (trimmed.length > 2048) return false;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

/**
 * Extracts YouTube video ID from common YouTube URL formats.
 *
 * @param {string} urlStr
 * @returns {string|null}
 */
export function extractYouTubeId(urlStr) {
  if (!isValidUrl(urlStr)) return null;
  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname.toLowerCase();

    if (host.includes('youtu.be')) {
      const id = parsed.pathname.slice(1).split('/')[0];
      return id && id.length >= 5 ? id : null;
    }

    if (host.includes('youtube.com')) {
      if (parsed.searchParams.has('v')) {
        return parsed.searchParams.get('v');
      }
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'v') {
        return parts[1] || null;
      }
    }
    return null;
  } catch (_) {
    return null;
  }
}

/**
 * Detects the practical player architecture for a given URL.
 * Returns:
 * - 'html5': Direct video file (.mp4, .webm, .ogv, .m4v, .mov)
 * - 'youtube': Permitted YouTube embed player
 * - 'unsupported': Syntactically valid URL from an external website that cannot be embedded
 * - 'invalid': Not a valid HTTP/HTTPS URL
 *
 * @param {string} urlStr
 * @returns {'html5'|'youtube'|'unsupported'|'invalid'}
 */
export function detectPlayerType(urlStr) {
  if (!isValidUrl(urlStr)) return 'invalid';

  try {
    const parsed = new URL(urlStr);
    const pathname = parsed.pathname.toLowerCase();

    // Check direct video file extensions
    const videoExts = ['.mp4', '.webm', '.ogv', '.ogg', '.m4v', '.mov'];
    if (videoExts.some((ext) => pathname.endsWith(ext) || pathname.includes(ext + '?'))) {
      return 'html5';
    }

    // Check YouTube
    if (extractYouTubeId(urlStr)) {
      return 'youtube';
    }

    // Arbitrary website or DRM-protected streaming service
    return 'unsupported';
  } catch (_) {
    return 'invalid';
  }
}

/**
 * Formats time in seconds to mm:ss format.
 *
 * @param {number} seconds
 * @returns {string}
 */
export function formatTime(seconds) {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hrs = Math.floor(mins / 60);
  if (hrs > 0) {
    const remMins = mins % 60;
    return `${hrs}:${remMins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}
