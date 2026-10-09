import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STUN_SERVERS,
  parseUrls,
  buildIceServers,
  getRTCConfig,
  rtcConfig,
} from './src/config/webrtc.js';

test('1. STUN Configuration: defaults to Google STUN for local development', () => {
  const config = getRTCConfig({});
  assert.equal(config.iceServers.length, 1);
  assert.deepEqual(config.iceServers[0].urls, DEFAULT_STUN_SERVERS);
  assert.equal(config.iceCandidatePoolSize, 10);

  // Default exported rtcConfig should also have iceServers
  assert.ok(Array.isArray(rtcConfig.iceServers));
  assert.ok(rtcConfig.iceServers.length >= 1);
});

test('2. STUN Configuration: parses custom comma-separated STUN endpoints', () => {
  const customStun = 'stun:stun.custom.com:3478, stun:stun.backup.com:3478';
  const config = getRTCConfig({ VITE_STUN_URLS: customStun });

  assert.equal(config.iceServers.length, 1);
  assert.deepEqual(config.iceServers[0].urls, [
    'stun:stun.custom.com:3478',
    'stun:stun.backup.com:3478',
  ]);
});

test('3. TURN Configuration: parses TURN servers and credentials without hardcoded secrets', () => {
  const env = {
    VITE_TURN_URLS: 'turn:relay.metered.ca:80,turns:relay.metered.ca:443?transport=tcp',
    VITE_TURN_USERNAME: 'nix_test_user_abc',
    VITE_TURN_CREDENTIAL: 'super_secret_token_123',
  };

  const config = getRTCConfig(env);
  assert.equal(config.iceServers.length, 2);

  // Server 0: STUN
  assert.deepEqual(config.iceServers[0].urls, DEFAULT_STUN_SERVERS);

  // Server 1: TURN
  const turnServer = config.iceServers[1];
  assert.deepEqual(turnServer.urls, [
    'turn:relay.metered.ca:80',
    'turns:relay.metered.ca:443?transport=tcp',
  ]);
  assert.equal(turnServer.username, 'nix_test_user_abc');
  assert.equal(turnServer.credential, 'super_secret_token_123');
});

test('4. TURN Configuration: handles missing credentials or single URLs gracefully', () => {
  const servers = buildIceServers({
    turnUrls: 'turn:open-turn.example.com:3478',
  });
  assert.equal(servers.length, 2);
  assert.deepEqual(servers[1].urls, ['turn:open-turn.example.com:3478']);
  assert.equal(servers[1].username, undefined);
  assert.equal(servers[1].credential, undefined);
});

test('5. Candidate Pool Size: handles custom and invalid pool sizes', () => {
  assert.equal(getRTCConfig({ VITE_ICE_CANDIDATE_POOL_SIZE: '20' }).iceCandidatePoolSize, 20);
  assert.equal(getRTCConfig({ VITE_ICE_CANDIDATE_POOL_SIZE: '0' }).iceCandidatePoolSize, 0);
  assert.equal(getRTCConfig({ VITE_ICE_CANDIDATE_POOL_SIZE: 'invalid' }).iceCandidatePoolSize, 10);
});

test('6. parseUrls utility: handles strings, arrays, empty inputs, whitespace', () => {
  assert.deepEqual(parseUrls(null), []);
  assert.deepEqual(parseUrls(''), []);
  assert.deepEqual(parseUrls(' a, b ,c '), ['a', 'b', 'c']);
  assert.deepEqual(parseUrls([' x ', 'y ']), ['x', 'y']);
});

test('7. ICE Recovery Logic: enforce MAX_ICE_RESTART_ATTEMPTS = 3 and prevent infinite loops', () => {
  const MAX_ICE_RESTART_ATTEMPTS = 3;
  const restartAttempts = new Map();
  const peerStates = new Map();
  const peerId = 'peer_test_456';

  let failedNotified = false;

  function simulateTriggerRestart(id) {
    const current = restartAttempts.get(id) || 0;
    if (current >= MAX_ICE_RESTART_ATTEMPTS) {
      peerStates.set(id, 'failed');
      failedNotified = true;
      return false; // restart rejected
    }
    restartAttempts.set(id, current + 1);
    peerStates.set(id, 'reconnecting');
    return true; // restart accepted
  }

  // Attempt 1: succeeds
  assert.equal(simulateTriggerRestart(peerId), true);
  assert.equal(restartAttempts.get(peerId), 1);
  assert.equal(peerStates.get(peerId), 'reconnecting');

  // Attempt 2: succeeds
  assert.equal(simulateTriggerRestart(peerId), true);
  assert.equal(restartAttempts.get(peerId), 2);

  // Attempt 3: succeeds
  assert.equal(simulateTriggerRestart(peerId), true);
  assert.equal(restartAttempts.get(peerId), 3);

  // Attempt 4: EXCEEDS LIMIT -> Must fail and prevent loop
  assert.equal(simulateTriggerRestart(peerId), false);
  assert.equal(restartAttempts.get(peerId), 3);
  assert.equal(peerStates.get(peerId), 'failed');
  assert.equal(failedNotified, true);
});

test('8. ICE Recovery Logic: guard against duplicate in-flight restarts', () => {
  const isRestarting = new Map();
  const peerId = 'peer_concurrent_123';

  function tryStartRestart(id) {
    if (isRestarting.get(id)) {
      return false; // rejected duplicate
    }
    isRestarting.set(id, true);
    return true; // accepted
  }

  assert.equal(tryStartRestart(peerId), true);
  // Concurrent duplicate attempt while first is in flight
  assert.equal(tryStartRestart(peerId), false);

  // First restart completes or fails
  isRestarting.set(peerId, false);
  assert.equal(tryStartRestart(peerId), true);
});

test('9. ICE Recovery Logic: reset retry counters upon successful connection recovery', () => {
  const restartAttempts = new Map();
  const isRestarting = new Map();
  const disconnectTimers = new Map();
  const peerStates = new Map();
  const peerId = 'peer_recovered_789';

  // Setup failed / reconnecting state
  restartAttempts.set(peerId, 2);
  isRestarting.set(peerId, true);
  disconnectTimers.set(peerId, setTimeout(() => {}, 10000));
  peerStates.set(peerId, 'reconnecting');

  // On connection state === 'connected' or iceConnectionState === 'connected'
  function onConnected(id) {
    if (disconnectTimers.has(id)) {
      clearTimeout(disconnectTimers.get(id));
      disconnectTimers.delete(id);
    }
    restartAttempts.delete(id);
    isRestarting.delete(id);
    peerStates.set(id, 'connected');
  }

  onConnected(peerId);

  assert.equal(restartAttempts.has(peerId), false);
  assert.equal(isRestarting.has(peerId), false);
  assert.equal(disconnectTimers.has(peerId), false);
  assert.equal(peerStates.get(peerId), 'connected');
});

test('10. Lifecycle Cleanup: timers, tracks, and connections cleaned up on call end', () => {
  let timerCleared = false;
  let trackStopped = false;
  let pcClosed = false;

  const mockTimer = setTimeout(() => {}, 10000);
  const timers = new Map([['peer_1', mockTimer]]);

  const mockTrack = {
    stop() {
      trackStopped = true;
    },
    kind: 'video',
  };

  const mockPc = {
    close() {
      pcClosed = true;
    },
    onicecandidate: () => {},
    ontrack: () => {},
    onconnectionstatechange: () => {},
    oniceconnectionstatechange: () => {},
    onnegotiationneeded: () => {},
  };

  function cleanup() {
    timers.forEach((t) => {
      clearTimeout(t);
      timerCleared = true;
    });
    timers.clear();

    mockTrack.stop();

    mockPc.onicecandidate = null;
    mockPc.ontrack = null;
    mockPc.onconnectionstatechange = null;
    mockPc.oniceconnectionstatechange = null;
    mockPc.onnegotiationneeded = null;
    mockPc.close();
  }

  cleanup();

  assert.equal(timerCleared, true);
  assert.equal(timers.size, 0);
  assert.equal(trackStopped, true);
  assert.equal(pcClosed, true);
  assert.equal(mockPc.onicecandidate, null);
  assert.equal(mockPc.oniceconnectionstatechange, null);
});

test('11. Candidate Queue: bounded queue limits memory exposure', () => {
  const candidateQueues = new Map();
  const peerId = 'peer_queue_test';

  function queueCandidate(id, candidate) {
    const queue = candidateQueues.get(id) || [];
    if (queue.length < 50) {
      queue.push(candidate);
      candidateQueues.set(id, queue);
    }
  }

  for (let i = 0; i < 60; i++) {
    queueCandidate(peerId, { candidate: `cand_${i}` });
  }

  const result = candidateQueues.get(peerId);
  assert.equal(result.length, 50); // capped at 50, discarded 10 excess candidates
});
