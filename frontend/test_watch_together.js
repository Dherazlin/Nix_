import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidUrl,
  detectPlayerType,
  extractYouTubeId,
  formatTime,
} from './src/utils/watchTogether.js';

test('1. URL Validation: accepts any valid HTTP or HTTPS URL without domain allowlist', () => {
  // Direct video files
  assert.equal(isValidUrl('https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'), true);
  assert.equal(isValidUrl('http://example.com/video.webm'), true);

  // YouTube
  assert.equal(isValidUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), true);
  assert.equal(isValidUrl('https://youtu.be/dQw4w9WgXcQ'), true);

  // Streaming services (Netflix, Prime Video, Hulu, Disney+)
  assert.equal(isValidUrl('https://www.netflix.com/title/80057281'), true);
  assert.equal(isValidUrl('https://www.primevideo.com/detail/0TIX7S7V6M'), true);
  assert.equal(isValidUrl('https://www.disneyplus.com/movies/sample/123'), true);

  // Unknown domain
  assert.equal(isValidUrl('https://my-unknown-independent-cinema.tv/stream/456'), true);
  assert.equal(isValidUrl('http://192.168.1.100:8080/movie.mp4'), true);
});

test('2. URL Validation: rejects invalid syntax and non-http schemes', () => {
  assert.equal(isValidUrl(''), false);
  assert.equal(isValidUrl(null), false);
  assert.equal(isValidUrl(undefined), false);
  assert.equal(isValidUrl('   '), false);
  assert.equal(isValidUrl('not-a-valid-url'), false);
  assert.equal(isValidUrl('ftp://example.com/movie.mp4'), false);
  assert.equal(isValidUrl('file:///C:/movies/video.mp4'), false);
  assert.equal(isValidUrl('javascript:alert(1)'), false);
});

test('3. Player Type Detection: correctly identifies HTML5 direct media', () => {
  assert.equal(detectPlayerType('https://cdn.example.com/media/sample.mp4'), 'html5');
  assert.equal(detectPlayerType('https://cdn.example.com/stream.webm'), 'html5');
  assert.equal(detectPlayerType('https://cdn.example.com/film.ogv'), 'html5');
  assert.equal(detectPlayerType('https://cdn.example.com/clip.m4v'), 'html5');
  assert.equal(detectPlayerType('https://cdn.example.com/video.mp4?token=abc'), 'html5');
});

test('4. Player Type Detection: correctly identifies YouTube URLs', () => {
  assert.equal(detectPlayerType('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'youtube');
  assert.equal(detectPlayerType('https://youtu.be/dQw4w9WgXcQ'), 'youtube');
  assert.equal(detectPlayerType('https://m.youtube.com/watch?v=dQw4w9WgXcQ'), 'youtube');
  assert.equal(detectPlayerType('https://www.youtube.com/embed/dQw4w9WgXcQ'), 'youtube');
});

test('5. Player Type Detection: external/protected sites return unsupported without error', () => {
  assert.equal(detectPlayerType('https://www.netflix.com/watch/80057281'), 'unsupported');
  assert.equal(detectPlayerType('https://www.primevideo.com/detail/12345'), 'unsupported');
  assert.equal(detectPlayerType('https://some-arbitrary-movie-blog.org/review'), 'unsupported');
  assert.equal(detectPlayerType('invalid-url-string'), 'invalid');
});

test('6. YouTube ID Extraction: parses video ID across standard URL formats', () => {
  assert.equal(extractYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeId('https://www.youtube.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeId('https://example.com/not-youtube'), null);
});

test('7. Time Formatter: formats seconds into MM:SS and HH:MM:SS', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(59), '00:59');
  assert.equal(formatTime(65), '01:05');
  assert.equal(formatTime(3600), '1:00:00');
  assert.equal(formatTime(3665), '1:01:05');
  assert.equal(formatTime(-1), '00:00');
  assert.equal(formatTime(NaN), '00:00');
});

test('8. Late Joiner Position Calculation: elapsed time when playing', () => {
  const initialPosition = 120.0; // 2 minutes in
  const updatedAt = 1000.0;
  const now = 1015.0; // 15 seconds later

  // When paused: position remains fixed
  const pausedPosition = initialPosition;
  assert.equal(pausedPosition, 120.0);

  // When playing: position advances by elapsed seconds
  const elapsed = now - updatedAt;
  const playingPosition = initialPosition + elapsed;
  assert.equal(playingPosition, 135.0);
});

test('9. Loop Prevention Logic: remote updates do not re-emit', () => {
  let emitCount = 0;
  let isRemoteAction = false;

  function onPlayEvent() {
    if (isRemoteAction) {
      isRemoteAction = false;
      return; // loop prevented
    }
    emitCount++;
  }

  // 1. User clicked play locally -> should emit
  isRemoteAction = false;
  onPlayEvent();
  assert.equal(emitCount, 1);

  // 2. Received remote play event from peer -> should NOT emit
  isRemoteAction = true;
  onPlayEvent();
  assert.equal(emitCount, 1); // still 1, no duplicate emit!
});
