import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AD_POLICY_DEFAULTS,
  canShowInterstitial,
  createDefaultAdPacing,
  normalizeAdPacing,
  recordInterstitialShown,
  recordPlayButtonClick,
  recordRewardedWatched,
  shouldShowBannerForPhase,
} from './adPolicy';

test('shows interstitial strictly after every 6 play button clicks', () => {
  let pacing = createDefaultAdPacing();
  const t0 = 1_000_000;

  assert.equal(AD_POLICY_DEFAULTS.playClicksPerInterstitial, 6);

  // First 5 play clicks never trigger an interstitial
  for (let i = 1; i <= 5; i++) {
    pacing = recordPlayButtonClick(pacing);
    assert.equal(pacing.playClicksSinceInterstitial, i);
    assert.equal(canShowInterstitial(pacing), false);
  }

  // 6th play click triggers the interstitial
  pacing = recordPlayButtonClick(pacing);
  assert.equal(pacing.playClicksSinceInterstitial, 6);
  assert.equal(canShowInterstitial(pacing), true);

  // Once shown, resets counter to 0 for the next cycle of 6 play clicks
  pacing = recordInterstitialShown(pacing, t0);
  assert.equal(pacing.playClicksSinceInterstitial, 0);
  assert.equal(pacing.lastInterstitialShownAt, t0);
  assert.equal(canShowInterstitial(pacing), false);

  for (let i = 1; i <= 5; i++) {
    pacing = recordPlayButtonClick(pacing);
    assert.equal(canShowInterstitial(pacing), false);
  }
  pacing = recordPlayButtonClick(pacing);
  assert.equal(canShowInterstitial(pacing), true);
});

test('rewarded ads stay completely separate and do not reset or delay interstitials', () => {
  let pacing = createDefaultAdPacing();
  const t0 = 2_000_000;

  for (let i = 0; i < 5; i++) {
    pacing = recordPlayButtonClick(pacing);
  }

  // Watching a rewarded ad must NOT reset playClicksSinceInterstitial
  pacing = recordRewardedWatched(pacing, t0);
  assert.equal(pacing.playClicksSinceInterstitial, 5);
  assert.equal(pacing.lastRewardedWatchedAt, t0);
  assert.equal(pacing.lastInterstitialShownAt, 0);
  assert.equal(canShowInterstitial(pacing), false);

  // The very next play click (6th total) still triggers the interstitial immediately
  pacing = recordPlayButtonClick(pacing);
  assert.equal(canShowInterstitial(pacing), true);

  // Showing the interstitial must NOT overwrite rewarded ad timestamp
  pacing = recordInterstitialShown(pacing, t0 + 1000);
  assert.equal(pacing.lastRewardedWatchedAt, t0);
  assert.equal(pacing.lastInterstitialShownAt, t0 + 1000);
  assert.equal(pacing.playClicksSinceInterstitial, 0);
});

test('normalizeAdPacing clamps malformed or negative values safely', () => {
  assert.deepEqual(normalizeAdPacing(null), createDefaultAdPacing());
  assert.deepEqual(
    normalizeAdPacing({
      playClicksSinceInterstitial: -5,
      lastInterstitialShownAt: Number.NaN,
      lastRewardedWatchedAt: 12345.9,
    }),
    {
      playClicksSinceInterstitial: 0,
      lastInterstitialShownAt: 0,
      lastRewardedWatchedAt: 12345,
    }
  );
});

test('shows bottom banner strictly during active gameplay phase', () => {
  assert.equal(shouldShowBannerForPhase('playing'), true);
  assert.equal(shouldShowBannerForPhase('title'), false);
  assert.equal(shouldShowBannerForPhase('paused'), false);
  assert.equal(shouldShowBannerForPhase('revive_offer'), false);
  assert.equal(shouldShowBannerForPhase('gameover'), false);
});
