import { Clock, Shield, Sparkles, Star, Zap } from 'lucide-react';
import { formatTaskProgress } from '../game/tasks';
import { HudState, MAX_LIVES, STARS_PER_TAIL_SEGMENT } from '../game/types';
import { ComboOrbIcon, HeartSocket, MuteIcon, PauseIcon } from './DragonEmblem';

interface HudOverlayProps {
  hud: HudState;
  bannerOffsetPx?: number;
  onToggleMute: () => void;
  onPause: () => void;
}

export function HudOverlay({
  hud,
  bannerOffsetPx = 0,
  onToggleMute,
  onPause,
}: HudOverlayProps) {
  const tailProgress = hud.gotForTail / STARS_PER_TAIL_SEGMENT;
  const magnetPct = Math.round(hud.magnetRatio * 100);
  const task = hud.activeTask;
  const isTrial = task?.tier === 'trial';
  const taskRatio = task ? Math.max(0, Math.min(1, task.progress / Math.max(1, task.target))) : 0;
  const isAvoidTask = task?.id === 'cold_streak' || task?.id === 'pure_flight';
  const hasModifierBar =
    hud.magnetRatio > 0 ||
    hud.slowMoRatio > 0 ||
    Boolean(hud.activeSparkBuff) ||
    Boolean(hud.activeTrialMod);

  return (
    <div
      className="absolute inset-x-0 top-0 pointer-events-none z-20 flex flex-col justify-between items-center"
      style={{
        bottom: bannerOffsetPx > 0 ? `calc(${bannerOffsetPx}px + var(--safe-bottom))` : '0px',
        paddingTop: 'max(10px, var(--safe-top))',
        paddingBottom: bannerOffsetPx > 0 ? '10px' : 'max(14px, var(--safe-bottom))',
        paddingLeft: 'max(12px, var(--safe-left))',
        paddingRight: 'max(12px, var(--safe-right))',
      }}
    >
      {/* Top Perimeter Clusters + Task Pill */}
      <div className="w-full max-w-[1240px] flex flex-col gap-2">
        <div className="hud-top-row w-full flex items-start justify-between gap-3">
          {/* Left: Light score, Best, Hearts / Zen Flight & Harmony sockets */}
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex flex-col gap-0.5">
              <div className="flex items-baseline gap-2">
                <span
                  data-testid="hud-score"
                  className="font-bold tabular-nums hud-stroke leading-none hud-score-num"
                  style={{
                    fontFamily: 'var(--font-display)',
                    color: '#fff9ec',
                  }}
                >
                  {Math.round(hud.score)}
                </span>
                <span className="text-xs font-semibold tracking-[0.02em] text-[#ffd98a] hud-text-shadow">
                  Light
                </span>
              </div>
              <span className="text-[11px] font-medium tabular-nums leading-tight text-[#ffe9cc]/76 hud-text-shadow whitespace-nowrap">
                Best {Math.round(hud.bestScore)}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {hud.mode === 'classic' ? (
                <div className="flex items-center gap-1.5">
                  <div
                    className="flex items-center gap-0.5"
                    role="img"
                    aria-label={`${hud.lives} of ${MAX_LIVES} hearts remaining`}
                  >
                    {Array.from({ length: MAX_LIVES }, (_, idx) => (
                      <HeartSocket key={idx} filled={idx < hud.lives} />
                    ))}
                  </div>
                  {hud.shieldCharges > 0 && (
                    <span
                      data-testid="hud-shield"
                      aria-label={`${hud.shieldCharges} shield charm${hud.shieldCharges > 1 ? 's' : ''}`}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums text-[#fff3bf]"
                      style={{
                        background: 'rgba(255, 212, 102, 0.2)',
                        border: '1px solid rgba(255, 224, 130, 0.7)',
                        boxShadow: '0 0 10px rgba(255, 212, 102, 0.3)',
                      }}
                    >
                      <Shield className="w-2.5 h-2.5 fill-[#ffd978]/60 text-[#ffe89a]" />
                      {hud.shieldCharges > 1 ? hud.shieldCharges : ''}
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-xs font-semibold text-[#c7f9ee] hud-text-shadow whitespace-nowrap">
                  Zen Flight
                </span>
              )}

              {/* Active 3-orb Harmony chain sockets separated by antique-gold hairline */}
              <div
                className="flex items-center gap-1 pl-2.5 border-l border-[#ffd98a]/34"
                aria-label={`Harmony chain ${hud.combo.length} of 3`}
              >
                {[0, 1, 2].map((slot) => (
                  <ComboOrbIcon key={slot} color={hud.combo[slot] ?? null} />
                ))}
              </div>
            </div>
          </div>

          {/* Center inline slot shown in short landscape to keep playable sky tall */}
          <div className="hud-perk-desktop hidden flex-col items-center gap-1 pt-0.5 min-w-0 justify-self-center">
            {task && (
              <div
                className="relative overflow-hidden rounded-full px-2.5 py-1 flex items-center gap-1.5 max-w-[320px] transition-all duration-200"
                style={
                  isTrial
                    ? {
                        background:
                          'linear-gradient(180deg, rgba(58, 38, 16, 0.92) 0%, rgba(28, 18, 38, 0.94) 100%)',
                        border: task.resetFlashTicks
                          ? '1px solid rgba(255, 138, 152, 0.9)'
                          : '1.25px solid rgba(255, 217, 120, 0.84)',
                        opacity: Math.max(0.55, Math.min(1, task.expiresTicks / 120)),
                      }
                    : {
                        background:
                          'linear-gradient(180deg, rgba(28, 34, 56, 0.88) 0%, rgba(15, 19, 36, 0.92) 100%)',
                        border: task.resetFlashTicks
                          ? '1px solid rgba(255, 146, 160, 0.82)'
                          : '1px solid rgba(226, 236, 250, 0.56)',
                        opacity: Math.max(0.55, Math.min(1, task.expiresTicks / 120)),
                      }
                }
              >
                {isTrial ? (
                  <Star className="w-3 h-3 shrink-0 fill-[#ffd978] text-[#fff2c2]" />
                ) : (
                  <Zap className="w-3 h-3 shrink-0 fill-[#f1f6ff] text-[#ffffff]" />
                )}
                <span className={`text-[11px] font-semibold leading-none whitespace-nowrap truncate ${isTrial ? 'text-[#fff0c2]' : 'text-[#f2f6ff]'}`}>
                  {task.shortPrompt}
                </span>
                <span className={`text-[11px] font-bold tabular-nums leading-none pl-1.5 border-l ${isTrial ? 'text-[#ffd978] border-[#ffd98a]/35' : 'text-[#ffffff] border-white/25'}`}>
                  {formatTaskProgress(task)}
                </span>
                <span className={`inline-flex items-center gap-0.5 text-[10px] font-medium tabular-nums leading-none pl-1 border-l ${isTrial ? 'text-[#ffe6a8]/70 border-[#ffd98a]/25' : 'text-white/60 border-white/20'}`}>
                  {Math.max(1, Math.ceil(task.expiresTicks / 60))}s
                </span>
                <span aria-hidden="true" className="absolute left-0 right-0 bottom-0 h-[2px] bg-white/10">
                  <span
                    className="block h-full origin-left transition-transform duration-150"
                    style={{
                      transform: `scaleX(${taskRatio})`,
                      background: isTrial
                        ? 'linear-gradient(90deg, #e5a93c 0%, #fff0b3 100%)'
                        : 'linear-gradient(90deg, #b8cce6 0%, #ffffff 100%)',
                    }}
                  />
                </span>
              </div>
            )}
            {hud.taskToast && (
              <div
                className="rounded-full px-2.5 py-0.5 flex items-center gap-1 text-[10px] font-semibold hud-text-shadow whitespace-nowrap"
                style={
                  hud.taskToast.tier === 'trial'
                    ? { background: 'rgba(56, 36, 12, 0.78)', border: '1px solid rgba(255, 217, 120, 0.65)', color: '#ffe9a8' }
                    : { background: 'rgba(28, 36, 58, 0.76)', border: '1px solid rgba(226, 236, 250, 0.5)', color: '#f2f7ff' }
                }
              >
                <Sparkles className="w-2.5 h-2.5 shrink-0" />
                <span>{hud.taskToast.title} · {hud.taskToast.reward}</span>
              </div>
            )}
            {hud.tierToast && (
              <div
                className="rounded-full px-2.5 py-0.5 flex items-center gap-1 text-[10px] font-semibold tabular-nums hud-text-shadow whitespace-nowrap"
                style={{ background: 'rgba(38, 16, 22, 0.8)', border: '1px solid rgba(235, 132, 92, 0.62)', color: '#ffe8cc' }}
              >
                <span className="text-[#ffd98a]">{hud.tierToast.score.toLocaleString()}</span>
                <span aria-hidden="true" className="text-[#ffe6bc]/45">·</span>
                <span>{hud.tierToast.label}</span>
              </div>
            )}
          </div>

          {/* Right: Tail counter with sculpted brass gauge + 44x44px lacquer medallions */}
          <div className="flex items-start gap-2 shrink-0">
            <div className="flex flex-col items-end justify-center pt-0.5 pr-1.5">
              <div className="flex items-baseline gap-1.5">
                <span className="text-xs font-medium text-[#ffe6bc]/86 hud-text-shadow">
                  Tail
                </span>
                <span
                  data-testid="hud-tail"
                  className="text-lg font-bold tabular-nums leading-none text-[#fff9ec] hud-stroke"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {hud.tailLength}
                </span>
              </div>
              <span className="mt-0.5 text-[10px] font-medium tabular-nums leading-tight text-[#9ef0e4]/78 hud-text-shadow whitespace-nowrap">
                Best {hud.bestTail}
              </span>
              <div className="mt-1 flex items-center gap-1" aria-hidden="true">
                <div className="silk-well w-14 h-[5px] rounded-full overflow-hidden p-[0.5px]">
                  <div
                    className="h-full rounded-full transition-transform duration-150 origin-left"
                    style={{
                      background: 'linear-gradient(90deg, #e2a442 0%, #fff0c2 100%)',
                      transform: `scaleX(${Math.max(0.06, tailProgress)})`,
                    }}
                  />
                </div>
                <span className="w-1 h-1 rotate-45 bg-[#ffd98a]/85 shrink-0" />
              </div>
            </div>

            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="pointer-events-auto lacquer-button w-11 h-11 rounded-2xl flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#ffd98a] cursor-pointer"
            >
              <MuteIcon muted={hud.muted} />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="pointer-events-auto lacquer-button w-11 h-11 rounded-2xl flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#ffd98a] cursor-pointer"
            >
              <PauseIcon />
            </button>
          </div>
        </div>

        {/* Active Optional Perk Pill — Silver/White for 50-light Spark perks, Glowing Gold for 100-light Trial perks */}
        <div className="hud-perk-stacked w-full flex flex-col items-center gap-1.5 min-h-[28px]">
          {task && (
            <div
              data-testid={isTrial ? 'hud-trial-pill' : 'hud-spark-pill'}
              className="relative overflow-hidden rounded-full px-3 py-1 flex items-center gap-2 max-w-[356px] transition-all duration-200"
              style={
                isTrial
                  ? {
                      background:
                        'linear-gradient(180deg, rgba(58, 38, 16, 0.92) 0%, rgba(28, 18, 38, 0.94) 100%)',
                      border: task.resetFlashTicks
                        ? '1px solid rgba(255, 138, 152, 0.9)'
                        : '1.25px solid rgba(255, 217, 120, 0.84)',
                      boxShadow: task.resetFlashTicks
                        ? '0 0 12px rgba(255, 108, 128, 0.35)'
                        : '0 4px 14px rgba(10, 6, 20, 0.48), 0 0 12px rgba(255, 206, 86, 0.28), inset 0 1px 0 rgba(255, 244, 204, 0.3)',
                      opacity: Math.max(0.55, Math.min(1, task.expiresTicks / 120)),
                    }
                  : {
                      background:
                        'linear-gradient(180deg, rgba(28, 34, 56, 0.88) 0%, rgba(15, 19, 36, 0.92) 100%)',
                      border: task.resetFlashTicks
                        ? '1px solid rgba(255, 146, 160, 0.82)'
                        : hud.highFlyerActive
                        ? '1px solid rgba(238, 248, 255, 0.96)'
                        : '1px solid rgba(226, 236, 250, 0.56)',
                      boxShadow: hud.highFlyerActive
                        ? '0 0 12px rgba(212, 238, 255, 0.38)'
                        : '0 3px 12px rgba(8, 10, 24, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.18)',
                      opacity: Math.max(0.55, Math.min(1, task.expiresTicks / 120)),
                    }
              }
            >
              {isTrial ? (
                <Star className="w-3.5 h-3.5 shrink-0 fill-[#ffd978] text-[#fff2c2]" />
              ) : (
                <Zap className="w-3.5 h-3.5 shrink-0 fill-[#f1f6ff] text-[#ffffff]" />
              )}

              {task.targetCol && (
                <span className="relative inline-flex items-center justify-center w-2.5 h-2.5 shrink-0" aria-hidden="true">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{
                      backgroundColor: task.targetCol,
                      boxShadow: `0 0 6px ${task.targetCol}`,
                      border: task.id === 'featherlight' ? '1px solid rgba(148, 198, 255, 0.9)' : '1px solid rgba(20, 12, 34, 0.6)',
                    }}
                  />
                  {isAvoidTask && (
                    <span className="absolute w-3.5 h-[1.5px] bg-[#ff6f91] rotate-45 rounded-full" />
                  )}
                </span>
              )}

              <span
                className={`text-[11px] font-semibold leading-none whitespace-nowrap ${
                  isTrial ? 'text-[#fff0c2]' : 'text-[#f2f6ff]'
                }`}
              >
                {task.shortPrompt}
              </span>

              <span
                className={`text-[11px] font-bold tabular-nums leading-none pl-1.5 border-l ${
                  isTrial
                    ? 'text-[#ffd978] border-[#ffd98a]/35'
                    : 'text-[#ffffff] border-white/25'
                }`}
              >
                {formatTaskProgress(task)}
              </span>

              <span
                aria-label="Optional perk time remaining"
                className={`inline-flex items-center gap-0.5 text-[10px] font-medium tabular-nums leading-none pl-1.5 border-l ${
                  isTrial
                    ? 'text-[#ffe6a8]/70 border-[#ffd98a]/25'
                    : 'text-white/60 border-white/20'
                }`}
              >
                <Clock className="w-2.5 h-2.5 opacity-75 shrink-0" />
                {Math.max(1, Math.ceil(task.expiresTicks / 60))}s
              </span>

              {/* Sleek bottom hairline progress fill */}
              <span
                aria-hidden="true"
                className="absolute left-0 right-0 bottom-0 h-[2px] bg-white/10"
              >
                <span
                  className="block h-full origin-left transition-transform duration-150"
                  style={{
                    transform: `scaleX(${taskRatio})`,
                    background: isTrial
                      ? 'linear-gradient(90deg, #e5a93c 0%, #fff0b3 100%)'
                      : 'linear-gradient(90deg, #b8cce6 0%, #ffffff 100%)',
                  }}
                />
              </span>
            </div>
          )}

          {hud.taskToast && (
            <div
              data-testid="hud-task-toast"
              className="rounded-full px-2.5 py-0.5 flex items-center gap-1.5 text-[11px] font-semibold hud-text-shadow"
              style={
                hud.taskToast.tier === 'trial'
                  ? {
                      background: 'rgba(56, 36, 12, 0.78)',
                      border: '1px solid rgba(255, 217, 120, 0.65)',
                      color: '#ffe9a8',
                    }
                  : {
                      background: 'rgba(28, 36, 58, 0.76)',
                      border: '1px solid rgba(226, 236, 250, 0.5)',
                      color: '#f2f7ff',
                    }
              }
            >
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>
                {hud.taskToast.title} · {hud.taskToast.reward}
              </span>
            </div>
          )}

          {hud.tierToast && (
            <div
              data-testid="hud-tier-toast"
              role="status"
              aria-live="polite"
              className="rounded-full px-3 py-0.5 flex items-center gap-1.5 text-[11px] font-semibold tabular-nums hud-text-shadow"
              style={{
                background: 'rgba(38, 16, 22, 0.8)',
                border: '1px solid rgba(235, 132, 92, 0.62)',
                color: '#ffe8cc',
              }}
            >
              <span className="text-[#ffd98a]">{hud.tierToast.score.toLocaleString()}</span>
              <span aria-hidden="true" className="text-[#ffe6bc]/45">
                ·
              </span>
              <span>{hud.tierToast.label}</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom slim unboxed active-modifier strip (Pearl Magnet, Slow-Mo, Spark Buff, Trial Modifier) */}
      <div className="flex flex-wrap items-center justify-center gap-2 min-h-[24px]">
        {hasModifierBar && (
          <>
            {hud.activeTrialMod && (
              <div
                data-testid="hud-trial-mod"
                className="flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums"
                style={{
                  background: 'rgba(28, 18, 36, 0.72)',
                  border: `1px solid ${hud.activeTrialMod.accentColor}99`,
                  color: hud.activeTrialMod.accentColor,
                  boxShadow: `0 0 10px ${hud.activeTrialMod.accentColor}30`,
                }}
              >
                <Star className="w-3 h-3 shrink-0 fill-current" />
                <span>{hud.activeTrialMod.label}</span>
                <span className="opacity-80">{hud.activeTrialMod.badgeText}</span>
                <span className="pl-1 border-l border-white/20 text-white/90">
                  {Math.max(0, Math.ceil(hud.activeTrialMod.endScore - hud.score))}p
                </span>
              </div>
            )}

            {hud.activeSparkBuff && (
              <div
                data-testid="hud-spark-buff"
                className="flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums"
                style={{
                  background: 'rgba(22, 28, 48, 0.72)',
                  border: `1px solid ${hud.activeSparkBuff.accentColor}88`,
                  color: hud.activeSparkBuff.accentColor,
                }}
              >
                <Zap className="w-3 h-3 shrink-0 fill-current" />
                <span>{hud.activeSparkBuff.badgeText}</span>
                <span className="pl-1 border-l border-white/20 text-white/90">
                  {Math.max(0, Math.ceil(hud.activeSparkBuff.endScore - hud.score))}p
                </span>
              </div>
            )}

            {hud.slowMoRatio > 0 && (
              <div
                className="flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[#dff4ff]"
                style={{
                  background: 'rgba(18, 30, 52, 0.72)',
                  border: '1px solid rgba(186, 232, 255, 0.65)',
                }}
              >
                <span>Slow-Mo</span>
                <span>{(hud.slowMoRatio * 2).toFixed(1)}s</span>
              </div>
            )}

            {hud.magnetRatio > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#d4f7ff] hud-text-shadow">
                  Magnet
                </span>
                <div className="silk-well w-24 h-[5px] rounded-full overflow-hidden p-[0.5px]">
                  <div
                    className="h-full rounded-full origin-left"
                    style={{
                      background: 'linear-gradient(90deg, #56d7cf 0%, #dcfaff 100%)',
                      transform: `scaleX(${hud.magnetRatio})`,
                    }}
                  />
                </div>
                <span className="text-xs font-semibold tabular-nums text-[#d4f7ff] hud-text-shadow">
                  {magnetPct}%
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
