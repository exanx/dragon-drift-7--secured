import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARCHITECTURE_THEMES,
  CULTURAL_REALMS,
  DAY_NIGHT_CYCLE_TICKS,
  FAR_MOUNTAIN_STAGE_SPAN,
  FAR_SCROLL_SPEED,
  FG_SCROLL_SPEED,
  FG_STAGE_SPAN,
  getActiveBiome,
  getActiveSpectacle,
  getAllowedWeatherModes,
  getArchitectureForStage,
  getRealmForStage,
  getSurfaceKindForArchitecture,
  getTerrainForStage,
  getUnifiedSurfaceColor,
  LANTERN_MAX_SPEED,
  LANTERN_MIN_SPEED,
  MID_MOUNTAIN_STAGE_SPAN,
  MID_SCROLL_SPEED,
  NATURAL_INTERLUDES,
  NEAR_SCROLL_SPEED,
  NEAR_STAGE_SPAN,
  realmSupportsLanterns,
  realmSupportsPetals,
  realmSupportsSnow,
  SKY_THEMES,
  STAGE_DURATION_TICKS,
  STAR_SCROLL_SPEED,
  START_CYCLE_OFFSET,
  TERRAIN_STYLES,
  TOTAL_BACKGROUND_COMBINATIONS,
  WEATHER_MODES,
} from './scenery';
import { createInitialState, stepSimulation } from './rules';
import { CANONICAL_PLAY_WIDTH } from './types';
import { SkyChoiceId } from './cosmetics';
import {
  BONUS_COLOSSAL_STATUES,
  computeLandmarkPresence,
  FULL_COLOSSAL_UNLOCK_SCORE,
  getUnlockedBonusStatues,
  getUnlockedRealmMonuments,
  MONUMENT_FADE_TICKS,
  MONUMENT_STAGE_DURATION_TICKS,
  resolveColossalLandmarkId,
} from './colossalLandmarks';

test('background combination pool offers well over 100 distinct variations', () => {
  assert.ok(
    TOTAL_BACKGROUND_COMBINATIONS >= 100,
    `expected >= 100 combinations, got ${TOTAL_BACKGROUND_COMBINATIONS}`
  );
  assert.equal(
    TOTAL_BACKGROUND_COMBINATIONS,
    SKY_THEMES.length * TERRAIN_STYLES.length * ARCHITECTURE_THEMES.length * WEATHER_MODES.length
  );
});

test('getActiveBiome returns valid smooth rgb palettes across transitions', () => {
  for (let tick = 0; tick <= 6000; tick += 375) {
    const b = getActiveBiome(tick, 123.4, false);
    assert.match(b.palette.top, /^rgb\(\d+,\d+,\d+\)$/);
    assert.match(b.palette.mid, /^rgb\(\d+,\d+,\d+\)$/);
    assert.match(b.palette.low, /^rgb\(\d+,\d+,\d+\)$/);
    assert.ok(b.palette.sunProgress >= 0 && b.palette.sunProgress <= 1);
    assert.ok(b.palette.moonProgress >= 0 && b.palette.moonProgress <= 1);
    assert.ok(b.palette.nightAlpha >= 0 && b.palette.nightAlpha <= 1);
    assert.ok(b.palette.daylight >= 0 && b.palette.daylight <= 1);
  }
});

test('day and night strictly track sun and moon rise/set arcs', () => {
  const noonTick = Math.round(((1.25 - START_CYCLE_OFFSET) % 1) * DAY_NIGHT_CYCLE_TICKS);
  const midnightTick = Math.round(((1.75 - START_CYCLE_OFFSET) % 1) * DAY_NIGHT_CYCLE_TICKS);

  const noon = getActiveBiome(noonTick, 42.5, false).palette;
  const midnight = getActiveBiome(midnightTick, 42.5, false).palette;

  assert.ok(noon.sunElevation > 0.98, 'sun should be near zenith at noon');
  assert.ok(noon.moonElevation < -0.98, 'moon should be opposite sun at noon');
  assert.equal(noon.isNight, false);
  assert.ok(noon.daylight > 0.95 && noon.nightAlpha < 0.12, 'midday should be bright');
  assert.ok(noon.moonAlpha < 0.01, 'moon should be hidden below horizon at noon');

  assert.ok(midnight.moonElevation > 0.98, 'moon should be near zenith at midnight');
  assert.ok(midnight.sunElevation < -0.98, 'sun should be opposite moon at midnight');
  assert.equal(midnight.isNight, true);
  assert.ok(midnight.daylight < 0.05 && midnight.nightAlpha > 0.95, 'midnight should be dark');
  assert.ok(midnight.moonAlpha > 0.99, 'moon should be fully visible at midnight');

  assert.equal(DAY_NIGHT_CYCLE_TICKS, 9000, 'full day-night cycle should span ~2.5 minutes at 60fps');
  assert.ok(Math.abs(noon.sunProgress - 0.5) < 0.01, 'sun should center cleanly at noon');
  assert.ok(Math.abs(midnight.moonProgress - 0.5) < 0.01, 'moon should center cleanly at midnight');
});

test('different seeds produce varied scenery combinations across stages', () => {
  const seen = new Set<number>();
  for (let seed = 1; seed <= 80; seed++) {
    const b = getActiveBiome(STAGE_DURATION_TICKS + 240, seed * 17.3, false);
    seen.add(b.comboIndex);
  }
  assert.ok(seen.size >= 20, `expected broad variety across seeds, got ${seen.size} unique combos`);
});

test('occasional spectacles schedule cleanly and foreground effects stay clear of play corridor', () => {
  let foundAny = false;
  for (let tick = 0; tick < 8400; tick += 90) {
    const s = getActiveSpectacle(tick, 77.7);
    if (!s) continue;
    foundAny = true;
    assert.ok(s.progress >= 0 && s.progress <= 1);
    if (s.isForeground) {
      assert.ok(s.yNorm >= 0.88 || s.yNorm <= 0.12, 'foreground visuals must stay at viewport edges');
    }
  }
  assert.equal(foundAny, true);
});

test('scene transitions smoothly interpolate across stage and full day-night cycle boundaries', () => {
  const before = getActiveBiome(STAGE_DURATION_TICKS - 1, 42.5, false);
  const after = getActiveBiome(STAGE_DURATION_TICKS, 42.5, false);

  assert.equal(before.palette.top, after.palette.top, 'sky top should match seamlessly across stage boundary');
  assert.equal(before.palette.mid, after.palette.mid, 'sky mid should match seamlessly across stage boundary');
  assert.equal(before.palette.low, after.palette.low, 'sky low should match seamlessly across stage boundary');
  assert.equal(before.mistTint, after.mistTint, 'mist tint should match seamlessly across stage boundary');
  const maxRgbDelta = (a: string, b: string) => {
    const pa = a.match(/\d+/g)!.map(Number);
    const pb = b.match(/\d+/g)!.map(Number);
    return Math.max(Math.abs(pa[0] - pb[0]), Math.abs(pa[1] - pb[1]), Math.abs(pa[2] - pb[2]));
  };
  assert.ok(maxRgbDelta(before.auroraColors[0], after.auroraColors[0]) <= 2, 'aurora band 0 should transition smoothly across stage boundary');
  assert.ok(maxRgbDelta(before.auroraColors[1], after.auroraColors[1]) <= 2, 'aurora band 1 should transition smoothly across stage boundary');
  assert.ok(Math.abs(before.palette.moonAlpha - after.palette.moonAlpha) < 0.01, 'moon alpha should vary smoothly');

  const wrapBefore = getActiveBiome(DAY_NIGHT_CYCLE_TICKS - 1, 42.5, false);
  const wrapAfter = getActiveBiome(DAY_NIGHT_CYCLE_TICKS, 42.5, false);
  assert.equal(wrapBefore.palette.top, wrapAfter.palette.top, 'sky top should match seamlessly across cycle wrap');
  assert.equal(wrapBefore.palette.low, wrapAfter.palette.low, 'sky low should match seamlessly across cycle wrap');

  const terrain0 = getTerrainForStage(0, 42.5);
  assert.ok(TERRAIN_STYLES.includes(terrain0));
  assert.equal(terrain0, getTerrainForStage(0, 42.5), 'terrain per stage should be deterministic');
  assert.equal(before.terrainBlend, 0, 'far mountains must not morph over time');

  const arch0 = getArchitectureForStage(0, 42.5);
  assert.ok(ARCHITECTURE_THEMES.includes(arch0));
  assert.equal(arch0, getArchitectureForStage(0, 42.5), 'architecture per stage should be deterministic');
  assert.equal(getActiveBiome(0, 42.5, true).skyIndex, getActiveBiome(0, 42.5, false).skyIndex, 'title and play share starting sky');
});

test('depth parallax speeds and spans remain strictly monotonic across all atmospheric planes', () => {
  assert.ok(STAR_SCROLL_SPEED > 0);
  assert.ok(STAR_SCROLL_SPEED < FAR_SCROLL_SPEED);
  assert.ok(FAR_SCROLL_SPEED < MID_SCROLL_SPEED);
  assert.ok(MID_SCROLL_SPEED < LANTERN_MIN_SPEED);
  assert.ok(LANTERN_MIN_SPEED <= LANTERN_MAX_SPEED);
  assert.ok(LANTERN_MAX_SPEED < NEAR_SCROLL_SPEED);
  assert.ok(NEAR_SCROLL_SPEED < FG_SCROLL_SPEED);

  assert.equal(FAR_MOUNTAIN_STAGE_SPAN, STAGE_DURATION_TICKS * FAR_SCROLL_SPEED);
  assert.equal(MID_MOUNTAIN_STAGE_SPAN, STAGE_DURATION_TICKS * MID_SCROLL_SPEED);
  assert.equal(NEAR_STAGE_SPAN, STAGE_DURATION_TICKS * NEAR_SCROLL_SPEED);
  assert.equal(FG_STAGE_SPAN, STAGE_DURATION_TICKS * FG_SCROLL_SPEED);
});

test('all 48 realms resolve grounded surface kinds and climate-matched weather/lantern support', () => {
  const validSurfaces = new Set(['river', 'ocean', 'desert', 'meadow', 'ice', 'lava']);
  for (const arch of ARCHITECTURE_THEMES) {
    assert.ok(validSurfaces.has(getSurfaceKindForArchitecture(arch)), `invalid surface for ${arch}`);
    const allowed = getAllowedWeatherModes(arch);
    assert.ok(allowed.includes('fireflies'), `expected fireflies allowed in ${arch}`);
    assert.ok(allowed.includes('rain'), `expected rain allowed in ${arch}`);
    assert.equal(allowed.includes('snow'), realmSupportsSnow(arch), `snow mismatch in ${arch}`);
    assert.equal(allowed.includes('petals'), realmSupportsPetals(arch), `petals mismatch in ${arch}`);
  }
  assert.equal(getSurfaceKindForArchitecture('egypt_pyramids'), 'desert');
  assert.equal(getSurfaceKindForArchitecture('blank_desert'), 'desert');
  assert.equal(getSurfaceKindForArchitecture('sahara_caravan'), 'desert');
  assert.equal(getSurfaceKindForArchitecture('babylon_gardens'), 'desert');
  assert.equal(getSurfaceKindForArchitecture('persian_oasis'), 'desert');
  assert.equal(getSurfaceKindForArchitecture('volcanic_caldera'), 'lava');
  assert.equal(getSurfaceKindForArchitecture('arctic_glaciers'), 'ice');
  assert.equal(getSurfaceKindForArchitecture('african_savanna'), 'meadow');
  assert.equal(getSurfaceKindForArchitecture('pagoda'), 'meadow');
  assert.equal(getSurfaceKindForArchitecture('shrine'), 'meadow');
  assert.equal(getSurfaceKindForArchitecture('bamboo'), 'meadow');
  assert.equal(getSurfaceKindForArchitecture('lantern_village'), 'meadow');
  assert.equal(getSurfaceKindForArchitecture('indian_palaces'), 'meadow');
  assert.equal(getSurfaceKindForArchitecture('easter_moai'), 'meadow');
  assert.equal(getSurfaceKindForArchitecture('ocean_ships'), 'ocean');
  assert.equal(getSurfaceKindForArchitecture('venetian_lagoon'), 'river');

  const waterbodyRealms = new Set([
    'ocean_dolphins',
    'ocean_ships',
    'archipelago',
    'basalt_stacks',
    'bioluminescent_bay',
    'polynesian_atoll',
    'nordic_fjords',
    'bosphorus_domes',
    'venetian_lagoon',
    'mekong_village',
    'misty_swamp',
    'bamboo_marsh',
    'salt_flats',
  ]);
  for (const arch of ARCHITECTURE_THEMES) {
    const surf = getSurfaceKindForArchitecture(arch);
    const isWater = surf === 'ocean' || surf === 'river';
    assert.equal(
      isWater,
      waterbodyRealms.has(arch),
      `unexpected water surface (${surf}) for ${arch}`
    );
  }

  assert.equal(realmSupportsLanterns('pagoda'), true);
  assert.equal(realmSupportsLanterns('blank_desert'), false);
  assert.equal(realmSupportsLanterns('arctic_glaciers'), false);

  assert.equal(realmSupportsSnow('arctic_glaciers'), true);
  assert.equal(realmSupportsSnow('swiss_alps'), true);
  assert.equal(realmSupportsSnow('sahara_caravan'), false);
  assert.equal(realmSupportsSnow('volcanic_caldera'), false);

  assert.equal(realmSupportsPetals('pagoda'), true);
  assert.equal(realmSupportsPetals('bamboo'), true);
  assert.equal(realmSupportsPetals('blank_desert'), false);
  assert.equal(realmSupportsPetals('arctic_glaciers'), false);
  assert.equal(realmSupportsPetals('ocean_ships'), false);
});

test('all equipped sky choices anchor seamlessly into continuous orbital lighting', () => {
  const choices: SkyChoiceId[] = [
    'auto',
    'jade_morning',
    'vermilion_sunset',
    'copper_dawn',
    'lantern_amber',
    'emerald_aurora',
  ];
  const parseRgbChannels = (c: string) => (c.match(/\d+/g) ?? []).map(Number);

  for (const choice of choices) {
    const startPlay = getActiveBiome(0, 42.5, false, choice);
    const startTitle = getActiveBiome(0, 42.5, true, choice);
    assert.equal(startPlay.skyIndex, startTitle.skyIndex, `${choice} title and play should share skyIndex`);

    // Verify no abrupt snap across early ticks or past the former 3200-tick boundary
    for (const boundary of [3199, 6399]) {
      const a = getActiveBiome(boundary, 42.5, false, choice);
      const b = getActiveBiome(boundary + 2, 42.5, false, choice);
      const rgbA = parseRgbChannels(a.palette.low);
      const rgbB = parseRgbChannels(b.palette.low);
      const maxDiff = Math.max(
        Math.abs(rgbA[0] - rgbB[0]),
        Math.abs(rgbA[1] - rgbB[1]),
        Math.abs(rgbA[2] - rgbB[2])
      );
      assert.ok(maxDiff <= 3, `expected smooth sky transition for ${choice} at tick ${boundary}, got delta ${maxDiff}`);
    }
  }
});

test('each realm lasts ~35 seconds and all 48 realms strictly alternate culture and nature', () => {
  assert.ok(
    STAGE_DURATION_TICKS >= 1800 && STAGE_DURATION_TICKS <= 2700,
    `expected STAGE_DURATION_TICKS ~2100 (35s at 60fps), got ${STAGE_DURATION_TICKS}`
  );
  assert.equal(SKY_THEMES.length, 10);
  assert.equal(CULTURAL_REALMS.length, 31);
  assert.equal(NATURAL_INTERLUDES.length, 17);
  assert.equal(ARCHITECTURE_THEMES.length, 48);

  for (const id of [
    'battleground',
    'windmill_meadows',
    'easter_moai',
    'medieval_castle',
    'persian_oasis',
    'great_wall',
    'ocean_ships',
    'farmland_crops',
    'nordic_fjords',
    'himalayan_monasteries',
    'bosphorus_domes',
    'venetian_lagoon',
    'moroccan_kasbah',
    'polynesian_atoll',
    'mekong_village',
    'swiss_alps',
    'sahara_caravan',
    'scottish_highlands',
    'misty_swamp',
    'blank_desert',
    'volcanic_caldera',
    'bamboo_marsh',
    'autumn_valley',
    'bamboo',
    'archipelago',
    'cactus_desert',
    'salt_flats',
    'redwood_forest',
    'basalt_stacks',
    'northern_taiga',
    'bioluminescent_bay',
    'crystal_tundra',
  ] as const) {
    assert.ok(ARCHITECTURE_THEMES.includes(id), `expected realm ${id} to be registered`);
  }

  for (const removed of [
    'floating_sanctuary',
    'wild_jungle',
    'bamboo_forest',
    'medieval_fort',
    'viking_harbor',
    'alpine_peaks',
    'red_dunes',
    'tropical_lagoon',
  ]) {
    assert.equal(
      (ARCHITECTURE_THEMES as readonly string[]).includes(removed),
      false,
      `expected removed/merged realm ${removed} to be absent`
    );
  }
  assert.equal((TERRAIN_STYLES as readonly string[]).includes('cloud_spires'), false);

  const stage0 = getRealmForStage(0, 123.4);
  assert.equal(stage0.id, 'pagoda');
  assert.equal(stage0.isNature, false);

  for (let stage = 0; stage < 72; stage++) {
    const realm = getRealmForStage(stage, 123.4);
    assert.equal(
      realm.isNature,
      stage % 2 === 1,
      `stage ${stage} (${realm.id}) should alternate culture (even) and nature (odd)`
    );
  }

  const seenCultures = new Set<string>();
  for (let i = 0; i < CULTURAL_REALMS.length; i++) {
    seenCultures.add(getRealmForStage((i + 1) * 2, 123.4).id);
  }
  assert.equal(seenCultures.size, 31, 'every cultural realm should appear once per full cultural deck');

  const seenNature = new Set<string>();
  for (let i = 0; i < NATURAL_INTERLUDES.length; i++) {
    seenNature.add(getRealmForStage(i * 2 + 1, 123.4).id);
  }
  assert.equal(seenNature.size, 17, 'every natural interlude should appear once per full nature deck');

  assert.notEqual(
    getRealmForStage(0, 123.4).id,
    getRealmForStage(2, 123.4).id,
    'first shuffled cultural realm after stage 0 should not immediately repeat pagoda'
  );

  // Verify generated biomes never assign snow/petals outside allowed realms
  for (let seed = 1; seed <= 30; seed++) {
    for (let stage = 0; stage < 20; stage++) {
      const b = getActiveBiome(stage * STAGE_DURATION_TICKS + 100, seed * 19.7, false);
      assert.notEqual(b.architecture as string, 'floating_sanctuary');
      assert.notEqual(b.terrain as string, 'cloud_spires');
      const allowed = getAllowedWeatherModes(b.architecture);
      assert.ok(
        b.weather === 'clear' || allowed.includes(b.weather),
        `disallowed weather ${b.weather} chosen for ${b.architecture} (seed=${seed}, stage=${stage})`
      );
    }
  }
});

test('swift Oni spawns emit clean warning and hit events while Zen stays peaceful', () => {
  const state = createInitialState({ mode: 'classic', bestScore: 0, seed: 11 });
  state.nextCloudTicks = 1;
  state.score = 1000;

  const seq = [0.95, 0.5, 0.95, 0.01, 0.5, 0.5];
  let idx = 0;
  stepSimulation(state, false, CANONICAL_PLAY_WIDTH, () => seq[idx++ % seq.length]);
  assert.equal(state.clouds.length, 1);
  const spawned = state.clouds[0];
  assert.equal(spawned.kind, 'gale');

  let warned = false;
  spawned.x = CANONICAL_PLAY_WIDTH + 90;
  for (let i = 0; i < 6; i++) {
    state.nextCloudTicks = 999;
    const { events } = stepSimulation(state, false, CANONICAL_PLAY_WIDTH, () => 0.5);
    if (events.some((ev) => ev.type === 'cloud_warn')) {
      warned = true;
    }
  }
  assert.equal(warned, true, 'approaching Swift Oni should emit a cloud_warn event');

  let hit = false;
  spawned.x = Math.round(CANONICAL_PLAY_WIDTH * 0.24);
  spawned.baseY = state.y;
  spawned.y = state.y;
  state.safeTicks = 0;
  state.nextCloudTicks = 999;
  const { events: hitEvents } = stepSimulation(state, false, CANONICAL_PLAY_WIDTH, () => 0.5);
  if (hitEvents.some((ev) => ev.type === 'cloud_hit')) {
    hit = true;
  }
  assert.equal(hit, true, 'colliding with an Oni mask should emit a cloud_hit event');

  const zenState = createInitialState({ mode: 'zen', bestScore: 0, seed: 7 });
  for (let i = 0; i < 240; i++) {
    stepSimulation(zenState, false, CANONICAL_PLAY_WIDTH, () => 0.01);
  }
  assert.equal(zenState.clouds.length, 0, 'Zen mode should never spawn Oni masks');
});

test('unified surface band colors stay strictly within each sky theme single-hue envelope', () => {
  const parseRgb = (c: string): [number, number, number] => {
    if (c.startsWith('#')) {
      const h = c.slice(1);
      return [
        parseInt(h.slice(0, 2), 16),
        parseInt(h.slice(2, 4), 16),
        parseInt(h.slice(4, 6), 16),
      ];
    }
    const m = c.match(/\d+/g) ?? ['0', '0', '0'];
    return [Number(m[0]), Number(m[1]), Number(m[2])];
  };

  const kinds = ['ocean', 'river', 'meadow', 'desert', 'lava', 'ice'] as const;
  for (const theme of SKY_THEMES) {
    const far = parseRgb(theme.landFar);
    const near = parseRgb(theme.landNear);
    const water = parseRgb(theme.water);
    for (let ch = 0; ch < 3; ch++) {
      // Every theme's far -> near -> water ramp must step strictly monotonically from lighter to darker
      assert.ok(
        far[ch] >= near[ch] && near[ch] >= water[ch],
        `${theme.id} channel ${ch} should step monotonically far >= near >= water`
      );
    }

    const minR = water[0] - 1;
    const maxR = far[0] + 1;
    const minG = water[1] - 1;
    const maxG = far[1] + 1;
    const minB = water[2] - 1;
    const maxB = far[2] + 1;
    for (const kind of kinds) {
      const [r, g, b] = parseRgb(getUnifiedSurfaceColor(theme, kind));
      assert.ok(
        r >= minR && r <= maxR && g >= minG && g <= maxG && b >= minB && b <= maxB,
        `${theme.id} surface '${kind}' rgb(${r},${g},${b}) escaped scene envelope`
      );
    }
  }

  // Also verify live getActiveBiome().palette rgb(...) inputs produce valid finite rgb() outputs
  const liveBiome = getActiveBiome(420, 42.5, false, 'auto');
  for (const kind of kinds) {
    const color = getUnifiedSurfaceColor(liveBiome.palette, kind);
    assert.ok(!color.includes('NaN'), `live surface '${kind}' produced invalid color: ${color}`);
    const [r, g, b] = parseRgb(color);
    assert.ok(
      Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b),
      `live surface '${kind}' channels must be finite numbers: ${color}`
    );
  }
});

test('bonus colossal statues mix all 11 types without ever appearing back-to-back', () => {
  const bonusSet = new Set<string>(BONUS_COLOSSAL_STATUES);
  assert.equal(bonusSet.size, 11);

  for (const seed of [0, 7, 42, 123.4, 999, 2026]) {
    const seen = new Set<string>();
    let prevWasBonus = false;

    for (let stage = 0; stage < 180; stage++) {
      const fallback = getArchitectureForStage(stage, seed);
      const id = resolveColossalLandmarkId(stage, seed, fallback, FULL_COLOSSAL_UNLOCK_SCORE);
      const isBonus = bonusSet.has(id);

      assert.equal(
        prevWasBonus && isBonus,
        false,
        `two bonus statues appeared back-to-back at stages ${stage - 1} and ${stage} (seed=${seed})`
      );
      if (isBonus) {
        seen.add(id);
      }
      prevWasBonus = isBonus;
    }

    assert.equal(
      seen.size,
      BONUS_COLOSSAL_STATUES.length,
      `expected all ${BONUS_COLOSSAL_STATUES.length} bonus statues to appear for seed=${seed}, got ${seen.size}`
    );
  }
});

test('no player can see all colossal monuments below 1,750 points in one run', () => {
  assert.equal(FULL_COLOSSAL_UNLOCK_SCORE, 1750);

  // Check progressive unlock tiers strictly below 1,750
  assert.equal(getUnlockedBonusStatues(0).length, 4);
  assert.equal(getUnlockedBonusStatues(349).length, 4);
  assert.equal(getUnlockedBonusStatues(350).length, 6);
  assert.equal(getUnlockedBonusStatues(750).length, 8);
  assert.equal(getUnlockedBonusStatues(1200).length, 10);
  assert.equal(getUnlockedBonusStatues(1749).length, 10);
  assert.equal(getUnlockedBonusStatues(1750).length, BONUS_COLOSSAL_STATUES.length);

  assert.ok(getUnlockedRealmMonuments(0).length < ARCHITECTURE_THEMES.length);
  assert.ok(getUnlockedRealmMonuments(1749).length < ARCHITECTURE_THEMES.length);
  assert.equal(getUnlockedRealmMonuments(1750).length, ARCHITECTURE_THEMES.length);

  // Even across 600 stages (350 minutes!) at 1,749 points, locked monuments never appear
  const seenBelow = new Set<string>();
  const lockedBonusBelow = new Set(
    BONUS_COLOSSAL_STATUES.filter((id) => !getUnlockedBonusStatues(1749).includes(id))
  );
  const lockedRealmsBelow = new Set(
    ARCHITECTURE_THEMES.filter((id) => !getUnlockedRealmMonuments(1749).includes(id))
  );
  assert.ok(lockedBonusBelow.size >= 1);
  assert.ok(lockedRealmsBelow.size >= 1);

  for (const seed of [1, 42, 777]) {
    for (let stage = 0; stage < 600; stage++) {
      const fallback = getArchitectureForStage(stage, seed);
      const id = resolveColossalLandmarkId(stage, seed, fallback, 1749);
      seenBelow.add(id);
      assert.equal(
        lockedBonusBelow.has(id as (typeof BONUS_COLOSSAL_STATUES)[number]),
        false,
        `locked bonus monument ${id} appeared below 1,750 points`
      );
      assert.equal(
        lockedRealmsBelow.has(id as (typeof ARCHITECTURE_THEMES)[number]),
        false,
        `locked realm monument ${id} appeared below 1,750 points`
      );
    }
  }
  assert.ok(
    seenBelow.size < ARCHITECTURE_THEMES.length + BONUS_COLOSSAL_STATUES.length,
    'total distinct monuments below 1,750 must stay strictly below 59'
  );

  // Reaching 1,750 unlocks all 59 monuments across enough stages
  const seenAll = new Set<string>();
  for (let stage = 0; stage < 300; stage++) {
    const fallback = getArchitectureForStage(stage, 42);
    seenAll.add(resolveColossalLandmarkId(stage, 42, fallback, 1750));
  }
  assert.equal(seenAll.size, ARCHITECTURE_THEMES.length + BONUS_COLOSSAL_STATUES.length);
});

test('colossal monuments stay visible for 45 seconds with ~5s fades and slow drift', () => {
  assert.equal(MONUMENT_STAGE_DURATION_TICKS, 45 * 60);
  assert.equal(MONUMENT_FADE_TICKS, 300);

  const width = 400;
  const start = computeLandmarkPresence(0, width, false);
  const at5s = computeLandmarkPresence(MONUMENT_FADE_TICKS, width, false);
  const mid = computeLandmarkPresence(Math.round(MONUMENT_STAGE_DURATION_TICKS * 0.5), width, false);
  const beforeFadeOut = computeLandmarkPresence(
    MONUMENT_STAGE_DURATION_TICKS - MONUMENT_FADE_TICKS,
    width,
    false
  );
  const end = computeLandmarkPresence(MONUMENT_STAGE_DURATION_TICKS - 1, width, false);

  assert.ok(start.fade < 0.01, 'starts nearly invisible at monument start');
  assert.equal(at5s.fade, 1, 'reaches full presence by 5 seconds (300 ticks)');
  assert.equal(mid.fade, 1, 'holds full presence at mid-cycle');
  assert.equal(beforeFadeOut.fade, 1, 'remains at full presence until 5 seconds before end (35s hold)');
  assert.ok(end.fade < 0.01, 'fades smoothly out by end of 45-second cycle');

  // Slow center-horizon drift from 60% -> 40%
  assert.ok(Math.abs(start.centerX - width * 0.6) < 0.5);
  assert.ok(Math.abs(mid.centerX - width * 0.5) < 0.5);
  assert.ok(Math.abs(end.centerX - width * 0.4) < 0.5);

  // Subtle 20px vertical rise/sink
  assert.ok(Math.abs(start.sinkOffset - 20) < 0.2);
  assert.equal(mid.sinkOffset, 0);

  // Title screen stays poised and centered
  const title = computeLandmarkPresence(120, width, true);
  assert.equal(title.sinkOffset, 0);
  assert.equal(title.fade, 0.94);
});
