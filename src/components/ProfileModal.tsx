import { Info } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  AVATAR_FRAMES,
  AvatarFrameId,
  CHIME_PACKS,
  FLIGHT_TRAILS,
  ORB_THEMES,
  RIPPLE_STYLES,
  SKY_CHOICES,
  TAIL_CHARMS,
} from '../game/cosmetics';
import { PortraitId, toSkinPortraitId } from '../game/portraits';
import { isSkinOwned } from '../game/rules';
import { REALM_DEFS } from '../game/scenery';
import { DRAGON_SKINS, DragonSkinId } from '../game/types';
import {
  checkDisplayNameAvailability,
  DISPLAY_NAME_MAX,
  NameTakenError,
  normalizeNameKey,
  validateDisplayName,
} from '../lib/onlineService';
import {
  CheckGlyph,
  CloseIcon,
  ExitGlyph,
  GoogleMark,
  OrbGlyph,
  PlaqueCorners,
  ScrollDivider,
  SealStamp,
} from './DragonEmblem';
import { useModalPresence } from './AnimatedPresence';
import { ProfileAvatar } from './ProfileAvatar';

const TOTAL_COSMETICS =
  FLIGHT_TRAILS.length +
  TAIL_CHARMS.length +
  ORB_THEMES.length +
  SKY_CHOICES.length +
  CHIME_PACKS.length +
  AVATAR_FRAMES.length +
  RIPPLE_STYLES.length;
const APP_VERSION = '1.0.0';

interface ProfileModalProps {
  signedIn: boolean;
  currentUid: string | null;
  playerId: string;
  email: string | null;
  displayName: string;
  portraitId: PortraitId;
  frameId?: AvatarFrameId;
  orbBalance: number;
  bestClassic: number;
  bestZen: number;
  bestTail: number;
  ownedSkins: readonly DragonSkinId[];
  ownedSkinsCount: number;
  authBusy: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onDeleteAccount: () => Promise<void>;
  onSaveProfile: (displayName: string, portraitId: PortraitId) => Promise<void>;
  closing?: boolean;
  onClose: () => void;
  bannerOffsetPx?: number;
}

export function ProfileModal({
  signedIn,
  currentUid,
  playerId,
  email,
  displayName,
  portraitId,
  frameId = 'brass',
  orbBalance,
  bestClassic,
  bestZen,
  bestTail,
  ownedSkins,
  ownedSkinsCount,
  authBusy,
  authError,
  onSignIn,
  onSignOut,
  onDeleteAccount,
  onSaveProfile,
  closing = false,
  onClose,
  bannerOffsetPx = 0,
}: ProfileModalProps) {
  const [draftName, setDraftName] = useState(displayName);
  const [draftPortrait, setDraftPortrait] = useState<PortraitId>(portraitId);
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [nameStatus, setNameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showAbout, setShowAbout] = useState(false);
  const aboutPresence = useModalPresence(showAbout);
  const copiedTimerRef = useRef<number | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
      if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showAbout) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setShowAbout(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAbout]);

  // Keep draft inputs in sync when cloud profile finishes hydrating after sign-in
  useEffect(() => {
    setDraftName(displayName);
  }, [displayName]);

  useEffect(() => {
    setDraftPortrait(portraitId);
  }, [portraitId]);

  // Debounced live uniqueness check when a signed-in player edits their name
  useEffect(() => {
    if (!signedIn || !currentUid) {
      setNameStatus('idle');
      return;
    }
    const trimmed = draftName.trim().replace(/\s+/g, ' ');
    if (validateDisplayName(trimmed) !== null) {
      setNameStatus('idle');
      return;
    }
    if (normalizeNameKey(trimmed) === normalizeNameKey(displayName)) {
      setNameStatus('idle');
      return;
    }

    let cancelled = false;
    setNameStatus('checking');
    const timer = window.setTimeout(() => {
      void checkDisplayNameAvailability(trimmed, currentUid).then((result) => {
        if (cancelled) return;
        if (result === 'taken') setNameStatus('taken');
        else if (result === 'available') setNameStatus('available');
        else setNameStatus('idle');
      });
    }, 380);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draftName, displayName, signedIn, currentUid]);

  const handleCopyPlayerId = async () => {
    if (!playerId) return;
    try {
      await navigator.clipboard.writeText(playerId);
      setCopiedId(true);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedId(false);
        copiedTimerRef.current = null;
      }, 1600);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleSave = async () => {
    const err = validateDisplayName(draftName);
    if (err) {
      setValidationError(err);
      return;
    }
    if (nameStatus === 'taken') {
      setValidationError('That display name is already taken. Please choose another.');
      return;
    }
    setValidationError(null);
    setSaving(true);
    try {
      await onSaveProfile(draftName.trim().replace(/\s+/g, ' '), draftPortrait);
      setNameStatus('idle');
      setSavedToast(true);
      if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
      savedTimerRef.current = window.setTimeout(() => {
        setSavedToast(false);
        savedTimerRef.current = null;
      }, 1800);
    } catch (error) {
      if (error instanceof NameTakenError) {
        setNameStatus('taken');
        setValidationError(error.message);
      } else {
        setValidationError('Could not save profile to the cloud. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={`absolute inset-0 z-30 flex modal-backdrop modal-sheet-backdrop ${
        closing ? 'modal-backdrop-exit pointer-events-none' : 'modal-backdrop-enter'
      }`}
      style={{ paddingBottom: bannerOffsetPx > 0 ? `${bannerOffsetPx}px` : undefined }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
        className={`lacquer-panel modal-sheet-panel profile-panel px-4 pt-3 pb-4 flex flex-col ${
          closing ? 'sheet-exit' : 'sheet-enter'
        }`}
        style={{ paddingBottom: bannerOffsetPx > 0 ? '16px' : 'max(18px, var(--safe-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <PlaqueCorners />

        <div className="relative flex flex-col flex-1 min-h-0">
          <div className="sheet-handle" aria-hidden="true" />
          {/* Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <SealStamp label="印" className="w-8 h-8" />
              <div className="min-w-0">
                <h2
                  id="profile-title"
                  className="text-2xl font-bold text-[#fff6e5] leading-tight truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Player Profile
                </h2>
                <p className="text-xs font-medium text-[#ffe6bc]/72 mt-0.5 truncate">
                  {signedIn && email ? email : 'Customize your sky identity'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowAbout(true)}
                aria-label="About Dragon Drift"
                title="About Dragon Drift"
                className="lacquer-button w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer text-[#ffd98a] hover:text-[#fff6e5] transition-colors shrink-0"
              >
                <Info className="w-[17px] h-[17px]" strokeWidth={2.2} />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile"
                className="lacquer-button w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
              >
                <CloseIcon />
              </button>
            </div>
          </div>

          <ScrollDivider className="mt-3.5" />

          <div className="profile-body-layout mt-3.5 scroll-lacquer overflow-y-auto pr-1 space-y-4 flex-1 min-h-0">
            <div className="profile-left-col space-y-3.5">
            {/* Google Sign-In plaque for guests */}
            {!signedIn && (
              <div className="silk-well p-3.5 rounded-2xl flex flex-col gap-2.5 border-[#ffd98a]/28">
                <p className="text-xs text-[#ffe6bc]/88 leading-relaxed">
                  Sign in with Google to save your orbs, owned dragon coats, and post your scores to
                  the global leaderboard.
                </p>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onSignIn}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#fff8ec] text-[#1f1630] text-sm font-bold flex items-center justify-center gap-2.5 cursor-pointer border border-[#e5c27a] shadow-[0_4px_12px_rgba(6,3,18,0.45)] transition-transform active:scale-[0.98] hover:brightness-105 disabled:opacity-60"
                >
                  <GoogleMark className="w-4 h-4" />
                  {authBusy ? 'Signing in...' : 'Continue with Google'}
                </button>
                {authError && <p className="text-xs text-[#ffb3c6]">{authError}</p>}
              </div>
            )}

            {/* Unique Player ID plaque for signed-in accounts */}
            {signedIn && playerId && (
              <div className="silk-well px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-2 border-[#ffd98a]/22">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#ffe6bc]/62">
                    Unique Player ID
                  </div>
                  <div className="text-sm font-bold tracking-[0.06em] tabular-nums text-[#ffd98a] truncate">
                    {playerId}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyPlayerId()}
                  className="lacquer-button min-h-[34px] px-3 rounded-xl text-[11px] font-bold text-[#fff6e5] cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1"
                >
                  {copiedId ? (
                    <>
                      <CheckGlyph className="w-3 h-3" />
                      Copied
                    </>
                  ) : (
                    'Copy ID'
                  )}
                </button>
              </div>
            )}

            {/* Selected Portrait Preview & Custom Name Input */}
            <div className="flex items-center gap-3.5">
              <ProfileAvatar portraitId={draftPortrait} frameId={frameId} size="xl" highlighted />
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="profile-name-input"
                  className="block text-xs font-semibold text-[#ffe6bc]/84 mb-1.5"
                >
                  Unique Display Name
                </label>
                <input
                  id="profile-name-input"
                  type="text"
                  maxLength={DISPLAY_NAME_MAX}
                  value={draftName}
                  onChange={(e) => {
                    setDraftName(e.target.value);
                    setValidationError(null);
                  }}
                  placeholder="Sky Drifter"
                  className="ink-input w-full min-h-[44px] px-3 rounded-xl text-sm font-semibold text-[#fff8ec] placeholder:text-[#ffe6bc]/38"
                />
                <div className="mt-1 flex items-center justify-between text-[11px] text-[#ffe6bc]/60">
                  <span>
                    {nameStatus === 'checking' && 'Checking availability...'}
                    {nameStatus === 'available' && (
                      <span className="text-[#6ee7d8] font-semibold">Name available</span>
                    )}
                    {nameStatus === 'taken' && (
                      <span className="text-[#ffb3c6] font-semibold">Already taken</span>
                    )}
                    {nameStatus === 'idle' && 'Shown on rankings'}
                  </span>
                  <span className="tabular-nums">
                    {draftName.trim().length}/{DISPLAY_NAME_MAX}
                  </span>
                </div>
              </div>
            </div>

            {validationError && <p className="text-xs text-[#ffb3c6] -mt-2">{validationError}</p>}

            {/* Lifetime Stat Ledger */}
            <div className="pt-3 border-t border-[#ffd98a]/20 grid grid-cols-4 divide-x divide-[#ffd98a]/15 text-center">
              <div className="px-1">
                <div
                  className="text-base font-bold tabular-nums text-[#ffd98a] flex items-center justify-center gap-1"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  <OrbGlyph className="w-3.5 h-3.5" />
                  {orbBalance}
                </div>
                <div className="text-[10px] text-[#ffe6bc]/66 mt-0.5">Orbs</div>
              </div>
              <div className="px-1">
                <div
                  className="text-base font-bold tabular-nums text-[#fff8ec]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {bestClassic}
                </div>
                <div className="text-[10px] text-[#ffe6bc]/66 mt-0.5">Classic</div>
              </div>
              <div className="px-1">
                <div
                  className="text-base font-bold tabular-nums text-[#6ee7d8]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {bestZen}
                </div>
                <div className="text-[10px] text-[#ffe6bc]/66 mt-0.5">Zen</div>
              </div>
              <div className="px-1">
                <div
                  className="text-base font-bold tabular-nums text-[#ff9ebb]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {ownedSkinsCount}/{DRAGON_SKINS.length}
                </div>
                <div className="text-[10px] text-[#ffe6bc]/66 mt-0.5">Coats</div>
              </div>
            </div>
            <div
              data-testid="profile-best-tail"
              className="silk-well px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-2 border-[#6ee7d8]/28"
            >
              <span className="text-xs font-semibold text-[#ffe6bc]/86">
                Best Tail Record
              </span>
              <span
                className="text-base font-bold tabular-nums text-[#6ee7d8]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {bestTail} <span className="text-[11px] font-medium text-[#ffe6bc]/66">segments</span>
              </span>
            </div>
            </div>

            <div className="profile-right-col space-y-3">
            {/* Owned Dragon Head Avatar Picker */}
            <div>
              <div className="flex items-baseline justify-between gap-2 mb-2">
                <div className="text-xs font-semibold text-[#ffe6bc]/84">Choose Profile Picture</div>
                <span className="text-[11px] text-[#ffe6bc]/56 tabular-nums">
                  {DRAGON_SKINS.filter((skin) => isSkinOwned(skin.id, ownedSkins)).length} owned
                </span>
              </div>
              <div className="profile-avatar-grid grid grid-cols-3 gap-2.5">
                {DRAGON_SKINS.filter((skin) => isSkinOwned(skin.id, ownedSkins)).map((skin) => {
                  const skinPortraitId = toSkinPortraitId(skin.id);
                  const active = draftPortrait === skinPortraitId;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => setDraftPortrait(skinPortraitId)}
                      className="silk-well p-2.5 rounded-2xl flex flex-col items-center gap-1.5 transition-all cursor-pointer active:scale-95"
                      style={
                        active
                          ? {
                              background:
                                'radial-gradient(circle at 50% 35%, rgba(255, 217, 138, 0.22) 0%, rgba(18, 12, 38, 0.85) 85%)',
                              borderColor: '#ffd98a',
                              boxShadow:
                                '0 0 14px rgba(255, 217, 138, 0.22), inset 0 1px 0 rgba(255, 240, 208, 0.2)',
                            }
                          : undefined
                      }
                    >
                      <ProfileAvatar portraitId={skinPortraitId} size="lg" highlighted={active} />
                      <span
                        className={`text-[11px] font-semibold text-center leading-tight line-clamp-1 ${
                          active ? 'text-[#ffd98a]' : 'text-[#fff4de]/86'
                        }`}
                      >
                        {skin.name}
                      </span>
                    </button>
                  );
                })}
              </div>
              {ownedSkinsCount < DRAGON_SKINS.length && (
                <p className="text-[11px] text-[#ffe6bc]/56 mt-2 leading-snug">
                  Pick any owned dragon coat head as your profile picture—even if another coat is
                  equipped. Unlock more coats in the Shop.
                </p>
              )}
            </div>

            </div>
          </div>

          {/* Footer Buttons */}
          <div className="profile-footer-bar mt-4 pt-3 border-t border-[#ffd98a]/18 flex flex-col gap-2">
            <button
              type="button"
              disabled={saving || nameStatus === 'taken'}
              onClick={() => void handleSave()}
              className="vermilion-cta w-full min-h-[50px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {savedToast ? (
                <>
                  <CheckGlyph className="w-4 h-4" />
                  Profile Saved
                </>
              ) : saving ? (
                'Saving...'
              ) : (
                'Save Profile'
              )}
            </button>

            {signedIn && (
              <div className="flex flex-col gap-1.5">
                {!confirmDelete ? (
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={onSignOut}
                      className="flex-1 min-h-[38px] rounded-xl text-xs font-semibold text-[#ffe6bc]/74 hover:text-[#fff6e5] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <ExitGlyph className="w-3.5 h-3.5" />
                      Sign out
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => {
                        setDeleteError(null);
                        setConfirmDelete(true);
                      }}
                      className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[#ffb3c6]/75 hover:text-[#ffb3c6] cursor-pointer transition-colors"
                    >
                      Delete account
                    </button>
                  </div>
                ) : (
                  <div className="silk-well p-3 rounded-2xl border-[#ff8fa3]/45 flex flex-col gap-2">
                    <p className="text-[11px] text-[#ffe6bc]/90 leading-snug text-center">
                      Permanently delete your cloud profile, display name, and leaderboard scores?
                      You will be asked to confirm with Google.
                    </p>
                    {deleteError && (
                      <p className="text-[11px] text-[#ffb3c6] text-center">{deleteError}</p>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => {
                          setConfirmDelete(false);
                          setDeleteError(null);
                        }}
                        className="flex-1 min-h-[38px] lacquer-button rounded-xl text-xs font-bold text-[#fff2dc] cursor-pointer disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => {
                          setDeleting(true);
                          setDeleteError(null);
                          void onDeleteAccount()
                            .catch((error) => {
                              const msg = error instanceof Error ? error.message : '';
                              if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
                                setDeleteError('Deletion cancelled.');
                              } else {
                                setDeleteError('Could not delete account right now. Please try again.');
                              }
                            })
                            .finally(() => setDeleting(false));
                        }}
                        className="flex-1 min-h-[38px] rounded-xl text-xs font-bold text-[#fff8ec] bg-[#9b1c2c] hover:bg-[#b52236] border border-[#ffb3c6]/50 cursor-pointer disabled:opacity-60"
                      >
                        {deleting ? 'Deleting...' : 'Confirm Delete'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {aboutPresence.mounted && (
        <div
          className={`absolute inset-0 z-40 flex items-center justify-center p-4 modal-backdrop ${
            aboutPresence.closing ? 'modal-backdrop-exit pointer-events-none' : 'modal-backdrop-enter'
          }`}
          style={{ paddingBottom: bannerOffsetPx > 0 ? `${bannerOffsetPx + 16}px` : undefined }}
          onClick={(e) => {
            e.stopPropagation();
            setShowAbout(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="about-game-title"
            className={`lacquer-panel w-full max-w-[360px] rounded-3xl px-5 pt-4 pb-5 flex flex-col max-h-[85vh] ${
              aboutPresence.closing ? 'card-exit' : 'card-enter'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <PlaqueCorners />
            <div className="relative flex flex-col min-h-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3
                    id="about-game-title"
                    className="text-xl font-bold text-[#fff6e5] leading-tight"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    About Dragon Drift
                  </h3>
                  <p className="text-[11px] font-medium text-[#ffe6bc]/66 mt-0.5 tabular-nums">
                    Version {APP_VERSION} · One-button sky flight
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAbout(false)}
                  aria-label="Close about game"
                  className="lacquer-button w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
                >
                  <CloseIcon />
                </button>
              </div>

              <ScrollDivider className="mt-3" />

              <div className="mt-3 scroll-lacquer overflow-y-auto pr-1 space-y-3.5 text-xs text-[#ffe6bc]/86 leading-relaxed">
                <p>
                  Soar through shifting skies across cultural and natural realms. Hold anywhere to
                  rise on the wind, release to glide downward, and chain luminous spirit orbs to
                  grow your celestial dragon.
                </p>

                <div className="py-2.5 border-y border-[#ffd98a]/18 grid grid-cols-4 divide-x divide-[#ffd98a]/15 text-center tabular-nums">
                  <div className="px-1">
                    <div
                      className="text-base font-bold text-[#ffd98a]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {REALM_DEFS.length}
                    </div>
                    <div className="text-[10px] text-[#ffe6bc]/64 mt-0.5">Realms</div>
                  </div>
                  <div className="px-1">
                    <div
                      className="text-base font-bold text-[#fff8ec]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {DRAGON_SKINS.length}
                    </div>
                    <div className="text-[10px] text-[#ffe6bc]/64 mt-0.5">Coats</div>
                  </div>
                  <div className="px-1">
                    <div
                      className="text-base font-bold text-[#6ee7d8]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {TOTAL_COSMETICS}
                    </div>
                    <div className="text-[10px] text-[#ffe6bc]/64 mt-0.5">Cosmetics</div>
                  </div>
                  <div className="px-1">
                    <div
                      className="text-base font-bold text-[#ff9ebb]"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      2
                    </div>
                    <div className="text-[10px] text-[#ffe6bc]/64 mt-0.5">Modes</div>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-[#fff6e5] mb-1">How to Play</div>
                  <ul className="space-y-1 text-[#ffe6bc]/80">
                    <li>Hold or press Space to climb; release to drift downward.</li>
                    <li>Match 5 same-color orbs in a row for Harmony bonuses and tail growth; catch Sky Pearls to heal.</li>
                    <li>Every 50 lights collected unlocks an optional perk—play it or ignore it.</li>
                    <li>Dodge storm clouds in Classic, or unwind endlessly in Zen Flight.</li>
                  </ul>
                </div>

                <div className="pt-2 border-t border-[#ffd98a]/15 text-[11px] text-[#ffe6bc]/66">
                  Scores, orbs, and cosmetics save locally on your device. Signing in with Google
                  optionally syncs your profile and global leaderboard entries to the cloud.
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAbout(false)}
                className="vermilion-cta mt-4 w-full min-h-[44px] rounded-2xl text-sm font-bold flex items-center justify-center cursor-pointer"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
