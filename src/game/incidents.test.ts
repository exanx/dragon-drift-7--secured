import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getEligibleIncidents,
  getIncidentEnvelope,
  INCIDENT_CATALOG,
  INCIDENT_MAX_COOLDOWN_TICKS,
  INCIDENT_MIN_COOLDOWN_TICKS,
  INCIDENT_WARMUP_TICKS,
  rollIncidentCooldown,
} from './incidents';
import {
  createInitialState,
  startIncident,
  stepSimulation,
} from './rules';
import { validateRunIntegrity } from './integrity';
import { CANONICAL_PLAY_WIDTH } from './types';

test('Incident catalog holds exactly 20 unique incidents across 4 progressive Light tiers', () => {
  assert.equal(INCIDENT_CATALOG.length, 20);
  const ids = new Set(INCIDENT_CATALOG.map((i) => i.id));
  assert.equal(ids.size, 20, 'all 20 incident IDs must be unique');

  assert.equal(getEligibleIncidents('classic', 0).length, 5);
  assert.equal(getEligibleIncidents('classic', 249).length, 5);
  assert.equal(getEligibleIncidents('classic', 250).length, 10);
  assert.equal(getEligibleIncidents('classic', 499).length, 10);
  assert.equal(getEligibleIncidents('classic', 500).length, 15);
  assert.equal(getEligibleIncidents('classic', 999).length, 15);
  // Mirror Crane Duel respects Mirror Crane's 1,500 Light unlock
  assert.equal(getEligibleIncidents('classic', 1000).length, 19);
  assert.equal(getEligibleIncidents('classic', 1499).length, 19);
  assert.equal(getEligibleIncidents('classic', 1500).length, 20);

  // Zen mode filters out every Classic-only incident
  const zenHigh = getEligibleIncidents('zen', 2000);
  assert.ok(zenHigh.every((entry) => entry.mode === 'both'));
  assert.ok(!zenHigh.some((entry) => entry.id === 'thunderhead_blackout' || entry.id === 'cinder_flock'));
});

test('Incident cooldown stays strictly inside 60–85 seconds and never stacks with waves', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 101 });
  assert.equal(s.nextIncidentTicks, INCIDENT_WARMUP_TICKS);
  assert.ok(s.nextIncidentTicks >= 3600, 'opening warmup must be at least 60 seconds');

  for (let i = 0; i < 40; i++) {
    const cd = rollIncidentCooldown(() => i / 40);
    assert.ok(cd >= INCIDENT_MIN_COOLDOWN_TICKS && cd <= INCIDENT_MAX_COOLDOWN_TICKS);
  }

  // Must not trigger during an active 100-point wave even when cooldown hits 1
  s.wavePhase = 'active';
  s.waveTimerTicks = 300;
  s.nextIncidentTicks = 1;
  stepSimulation(s, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(s.activeIncident, null, 'incident must never overlap an active wave');
  assert.equal(s.nextIncidentTicks, 1);

  // Once wave returns to idle, incident fires cleanly and completes into a >= 60s cooldown
  s.wavePhase = 'idle';
  stepSimulation(s, false, CANONICAL_PLAY_WIDTH, () => 0.25);
  const started = s.activeIncident as { totalTicks: number } | null;
  assert.ok(started !== null, 'incident starts during idle wave window');
  assert.ok(getIncidentEnvelope(s.activeIncident) >= 0);

  const totalTicks = started.totalTicks;
  for (let t = 0; t < totalTicks + 2; t++) {
    stepSimulation(s, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  }
  assert.equal(s.activeIncident, null);
  assert.ok(
    s.nextIncidentTicks >= INCIDENT_MIN_COOLDOWN_TICKS &&
      s.nextIncidentTicks <= INCIDENT_MAX_COOLDOWN_TICKS,
    `post-incident cooldown must be 60–85s, got ${s.nextIncidentTicks}`
  );
});

test('Anti-repeat filter excludes recent incidents and key incident effects execute cleanly', () => {
  const recent = getEligibleIncidents('classic', 2000).slice(0, 4).map((e) => e.id);
  const filtered = getEligibleIncidents('classic', 2000, recent);
  assert.ok(filtered.every((e) => !recent.includes(e.id)));

  // Meteor Orb Cascade spawns 14 orbs & stays integrity-valid
  const m = createInitialState({ mode: 'classic', bestScore: 0, seed: 201 });
  const beforeStars = m.stars.length;
  startIncident(m, 'meteor_cascade', CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(m.stars.length, beforeStars + 14);
  assert.equal(validateRunIntegrity(m).valid, true);

  // Triple Ring Arch spawns 3 rings ending in a Golden Gate
  const r = createInitialState({ mode: 'zen', bestScore: 0, seed: 202 });
  startIncident(r, 'triple_ring_arch', CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(r.rings.length, 3);
  assert.equal(r.rings[2].isGolden, true);

  // Golden Twin Comets populates both primary and secondary comets
  const c = createInitialState({ mode: 'classic', bestScore: 0, seed: 203 });
  c.score = 600;
  startIncident(c, 'twin_comets', CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.ok(c.comet && c.extraComet);

  // Cinder Crow Flock strictly respects the 3-enemy cap below 1,000 Light
  const flock = createInitialState({ mode: 'classic', bestScore: 0, seed: 204 });
  flock.score = 600;
  startIncident(flock, 'cinder_flock', CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.equal(flock.clouds.length, 3);
  assert.ok(flock.clouds.every((cl) => cl.kind === 'crow'));

  // Low-gravity incident softens fall vs baseline
  const normalSim = createInitialState({ mode: 'zen', bestScore: 0, seed: 205 });
  const floatSim = createInitialState({ mode: 'zen', bestScore: 0, seed: 205 });
  startIncident(floatSim, 'low_gravity', CANONICAL_PLAY_WIDTH, () => 0.5);
  floatSim.activeIncident!.phase = 'active';
  floatSim.activeIncident!.phaseTicksLeft = 400;
  for (let i = 0; i < 20; i++) {
    stepSimulation(normalSim, false, CANONICAL_PLAY_WIDTH, () => 0.5);
    stepSimulation(floatSim, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  }
  assert.ok(floatSim.y < normalSim.y, 'Low-Gravity Cloud Drift must sink more gently than normal');

  // Mirror Color Flip converts all existing standard orbs to one matching color
  const flip = createInitialState({ mode: 'zen', bestScore: 0, seed: 206 });
  flip.combo = ['#ff6f91'];
  startIncident(flip, 'mirror_color_flip', CANONICAL_PLAY_WIDTH, () => 0.5);
  assert.ok(flip.stars.every((o) => o.col === '#ff6f91'));
});
