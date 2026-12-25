import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  AVATAR_FRAME_IDS,
  AVATAR_FRAMES,
  CHIME_PACKS,
  CosmeticCategory,
  countOwnedCosmetics,
  createDefaultCosmeticsData,
  DEFAULT_AVATAR_FRAME_ID,
  FLIGHT_TRAILS,
  getCatalogForCategory,
  getDiscountedPrice,
  getSkyStartOffsetForChoice,
  getSkyThemeIdForChoice,
  isCosmeticOwned,
  isValidAvatarFrameId,
  normalizeCosmeticsData,
  ORB_THEMES,
  resolveAvatarFrameId,
  RIPPLE_STYLES,
  SKY_CHOICES,
  TAIL_CHARMS,
} from './cosmetics';

test('every cosmetic category has 1 free default and 5 unlockable items (6 total)', () => {
  const categories: CosmeticCategory[] = [
    'trails',
    'charms',
    'orbs',
    'skies',
    'chimes',
    'frames',
    'ripples',
  ];

  for (const cat of categories) {
    const items = getCatalogForCategory(cat);
    assert.equal(items.length, 6, `${cat} should contain 6 items`);
    const freeItems = items.filter((item) => item.price === 0);
    const paidItems = items.filter((item) => item.price > 0);
    assert.equal(freeItems.length, 1, `${cat} should have exactly 1 free default`);
    assert.equal(paidItems.length, 5, `${cat} should have exactly 5 unlockable items`);
    assert.equal(new Set(items.map((i) => i.id)).size, 6, `${cat} IDs must be unique`);
  }

  assert.equal(FLIGHT_TRAILS.length, 6);
  assert.equal(TAIL_CHARMS.length, 6);
  assert.equal(ORB_THEMES.length, 6);
  assert.equal(SKY_CHOICES.length, 6);
  assert.equal(CHIME_PACKS.length, 6);
  assert.equal(AVATAR_FRAMES.length, 6);
  assert.equal(RIPPLE_STYLES.length, 6);
});

test('normalizeCosmeticsData sanitizes malformed data and resets unowned equipped items', () => {
  const fallback = normalizeCosmeticsData(null);
  assert.deepEqual(fallback, createDefaultCosmeticsData());

  const sanitized = normalizeCosmeticsData({
    equipped: {
      trail: 'starlight_ink', // not owned and 0 stamps
      charm: 'silk_tassel', // owned below
      orbTheme: 'unknown_orb' as never,
      skyChoice: 'emerald_aurora', // not owned
      chimePack: 'koto', // not owned
      avatarFrame: 'aurora_prism', // requires 4 stamps (only 1 provided)
      rippleStyle: 'spark_bloom', // owned below
    },
    owned: {
      trails: ['invalid_id' as never],
      charms: ['silk_tassel'],
      orbs: [],
      skies: [],
      chimes: [],
      frames: [],
      ripples: ['spark_bloom'],
    },
    perks: {
      totalAdStamps: -5,
      dailyChestDate: '2026-12-22',
      dailyChestCount: 2.9,
      trialCoatId: 'ember' as never,
      discount: {
        dateKey: '2026-12-22',
        category: 'trails',
        itemId: 'gold_ink',
        percentOff: 150,
      },
    },
  });

  assert.equal(sanitized.equipped.trail, 'none');
  assert.equal(sanitized.equipped.charm, 'silk_tassel');
  assert.equal(sanitized.equipped.orbTheme, 'classic');
  assert.equal(sanitized.equipped.skyChoice, 'auto');
  assert.equal(sanitized.equipped.chimePack, 'guzheng');
  assert.equal(sanitized.equipped.avatarFrame, 'brass');
  assert.equal(sanitized.equipped.rippleStyle, 'spark_bloom');
  assert.equal(sanitized.perks.totalAdStamps, 0);
  assert.equal(sanitized.perks.dailyChestCount, 2);
  assert.equal(sanitized.perks.discount?.percentOff, 80);
  assert.deepEqual(sanitized.owned.trails, ['none']);
  assert.deepEqual(sanitized.owned.orbs, ['classic']);
});

test('isCosmeticOwned respects free defaults, purchased items, and ad stamp thresholds', () => {
  const data = createDefaultCosmeticsData();
  assert.equal(isCosmeticOwned(data, 'trails', 'none'), true);
  assert.equal(isCosmeticOwned(data, 'trails', 'sakura_petals'), false);
  assert.equal(isCosmeticOwned(data, 'charms', 'lantern_kite'), false);
  assert.equal(isCosmeticOwned(data, 'trails', 'starlight_ink'), false);
  assert.equal(isCosmeticOwned(data, 'frames', 'aurora_prism'), false);

  data.owned.trails.push('sakura_petals');
  assert.equal(isCosmeticOwned(data, 'trails', 'sakura_petals'), true);

  data.perks.totalAdStamps = 2;
  assert.equal(isCosmeticOwned(data, 'charms', 'lantern_kite'), true);
  assert.equal(isCosmeticOwned(data, 'trails', 'starlight_ink'), false);

  data.perks.totalAdStamps = 3;
  assert.equal(isCosmeticOwned(data, 'trails', 'starlight_ink'), true);
  assert.equal(isCosmeticOwned(data, 'frames', 'aurora_prism'), false);

  data.perks.totalAdStamps = 4;
  assert.equal(isCosmeticOwned(data, 'frames', 'aurora_prism'), true);

  const counts = countOwnedCosmetics(data);
  assert.equal(counts.total, 42);
  assert.equal(counts.owned, 7 + 1 + 3);
});

test('getDiscountedPrice applies daily discount only on matching date, category, and paid item', () => {
  const discount = {
    dateKey: '2026-12-22',
    category: 'chimes' as const,
    itemId: 'koto',
    percentOff: 30,
  };

  assert.deepEqual(
    getDiscountedPrice(115, 'chimes', 'koto', discount, '2026-12-22'),
    { price: 81, hasDiscount: true }
  );
  assert.deepEqual(
    getDiscountedPrice(115, 'chimes', 'koto', discount, '2026-12-23'),
    { price: 115, hasDiscount: false }
  );
  assert.deepEqual(
    getDiscountedPrice(115, 'orbs', 'koto', discount, '2026-12-22'),
    { price: 115, hasDiscount: false }
  );
  assert.deepEqual(
    getDiscountedPrice(0, 'chimes', 'koto', discount, '2026-12-22'),
    { price: 0, hasDiscount: false }
  );
});

test('sky choice helpers map every starting sky accurately', () => {
  assert.equal(getSkyThemeIdForChoice('auto'), null);
  assert.equal(getSkyStartOffsetForChoice('auto'), 0.08);

  const explicitChoices = SKY_CHOICES.filter((c) => c.id !== 'auto');
  for (const choice of explicitChoices) {
    assert.equal(getSkyThemeIdForChoice(choice.id), choice.id);
    const offset = getSkyStartOffsetForChoice(choice.id);
    assert.ok(offset >= 0 && offset < 1, `${choice.id} offset should be normalized`);
  }
});

test('avatar frame validators and resolveAvatarFrameId match catalog and firebase-blueprint.json', () => {
  assert.equal(DEFAULT_AVATAR_FRAME_ID, 'brass');
  assert.deepEqual(
    AVATAR_FRAME_IDS,
    AVATAR_FRAMES.map((f) => f.id)
  );

  for (const id of AVATAR_FRAME_IDS) {
    assert.equal(isValidAvatarFrameId(id), true);
    assert.equal(resolveAvatarFrameId(id), id);
  }

  assert.equal(isValidAvatarFrameId(null), false);
  assert.equal(isValidAvatarFrameId(undefined), false);
  assert.equal(isValidAvatarFrameId('unknown_frame'), false);
  assert.equal(resolveAvatarFrameId('unknown_frame'), 'brass');
  assert.equal(resolveAvatarFrameId(123, 'jade_carving'), 'jade_carving');

  const blueprint = JSON.parse(readFileSync('firebase-blueprint.json', 'utf8')) as {
    entities: {
      PlayerProfile: { properties: { frameId: { enum: string[] } } };
      LeaderboardEntry: { properties: { frameId: { enum: string[] } } };
    };
  };
  assert.deepEqual(blueprint.entities.PlayerProfile.properties.frameId.enum, AVATAR_FRAME_IDS);
  assert.deepEqual(blueprint.entities.LeaderboardEntry.properties.frameId.enum, AVATAR_FRAME_IDS);
});
