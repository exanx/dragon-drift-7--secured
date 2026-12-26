import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { renderStoryScene, STORY_SLIDES } from '../game/storyScenes';
import { MuteIcon, PlaqueCorners } from './DragonEmblem';

interface StoryPrologueModalProps {
  mode: 'onboarding' | 'replay';
  muted: boolean;
  closing?: boolean;
  onToggleMute: () => void;
  onSlideCue: (slideIndex: number) => void;
  onComplete: () => void;
  onClose: () => void;
}

const FADE_DURATION_SEC = 0.48;

export function StoryPrologueModal({
  mode,
  muted,
  closing = false,
  onToggleMute,
  onSlideCue,
  onComplete,
  onClose,
}: StoryPrologueModalProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [outgoingIndex, setOutgoingIndex] = useState<number | null>(null);
  const [textFadeKey, setTextFadeKey] = useState(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasARef = useRef<HTMLCanvasElement | null>(null);
  const canvasBRef = useRef<HTMLCanvasElement | null>(null);

  const slideIndexRef = useRef(0);
  const outgoingIndexRef = useRef<number | null>(null);
  const slideStartedAtRef = useRef(0);
  const outgoingSlideTimeRef = useRef(0);
  const crossfadeStartRef = useRef(-10);
  const elapsedRef = useRef(0);
  const activeSlotRef = useRef<'a' | 'b'>('a');
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const onCloseRef = useRef(onClose);
  const onSlideCueRef = useRef(onSlideCue);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    onSlideCueRef.current = onSlideCue;
  }, [onSlideCue]);

  const finishStory = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current();
  }, []);

  const goToSlide = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(STORY_SLIDES.length - 1, nextIdx));
      if (clamped === slideIndexRef.current) return;
      const nowSec = elapsedRef.current;
      outgoingIndexRef.current = slideIndexRef.current;
      outgoingSlideTimeRef.current = Math.max(0, nowSec - slideStartedAtRef.current);
      activeSlotRef.current = activeSlotRef.current === 'a' ? 'b' : 'a';
      slideIndexRef.current = clamped;
      slideStartedAtRef.current = nowSec;
      crossfadeStartRef.current = nowSec;
      setOutgoingIndex(outgoingIndexRef.current);
      setSlideIndex(clamped);
      setTextFadeKey((k) => k + 1);
      onSlideCueRef.current(clamped);
    },
    []
  );

  const handleNext = useCallback(() => {
    if (slideIndexRef.current >= STORY_SLIDES.length - 1) {
      finishStory();
    } else {
      goToSlide(slideIndexRef.current + 1);
    }
  }, [finishStory, goToSlide]);

  const handlePrev = useCallback(() => {
    if (slideIndexRef.current > 0) {
      goToSlide(slideIndexRef.current - 1);
    }
  }, [goToSlide]);

  // Initial slide sound cue
  useEffect(() => {
    onSlideCueRef.current(0);
  }, []);

  // Keyboard navigation (Escape closes only during replay)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'Escape' && mode === 'replay') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, mode]);

  // Single 60 FPS animation loop with dual-canvas true cross-dissolve (manual progression only)
  useEffect(() => {
    const stage = stageRef.current;
    const canvasA = canvasARef.current;
    const canvasB = canvasBRef.current;
    if (!stage || !canvasA || !canvasB) return;

    const ctxA = canvasA.getContext('2d');
    const ctxB = canvasB.getContext('2d');
    if (!ctxA || !ctxB) return;

    const mediaQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reducedMotion = mediaQuery?.matches ?? false;
    const onMotionChange = (ev: MediaQueryListEvent) => {
      reducedMotion = ev.matches;
    };
    mediaQuery?.addEventListener?.('change', onMotionChange);

    let width = 1;
    let height = 1;
    const resize = () => {
      const rect = stage.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      for (const c of [canvasA, canvasB]) {
        c.width = Math.round(width * dpr);
        c.height = Math.round(height * dpr);
        c.style.width = `${width}px`;
        c.style.height = `${height}px`;
      }
      ctxA.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctxB.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(stage);
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastMs = performance.now();

    const tick = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      elapsedRef.current += dt;

      const curIdx = slideIndexRef.current;
      const slideElapsed = Math.max(0, elapsedRef.current - slideStartedAtRef.current);

      // Draw active canvas
      const activeCanvas = activeSlotRef.current === 'a' ? canvasA : canvasB;
      const activeCtx = activeSlotRef.current === 'a' ? ctxA : ctxB;
      const outCanvas = activeSlotRef.current === 'a' ? canvasB : canvasA;
      const outCtx = activeSlotRef.current === 'a' ? ctxB : ctxA;

      renderStoryScene(activeCtx, width, height, curIdx, elapsedRef.current, slideElapsed, reducedMotion);

      // True cross-dissolve between outgoing and incoming scenes
      const fadeProgress = Math.min(1, (elapsedRef.current - crossfadeStartRef.current) / FADE_DURATION_SEC);
      if (outgoingIndexRef.current !== null && fadeProgress < 1) {
        outgoingSlideTimeRef.current += dt;
        renderStoryScene(
          outCtx,
          width,
          height,
          outgoingIndexRef.current,
          elapsedRef.current,
          outgoingSlideTimeRef.current,
          reducedMotion
        );
        const eased = fadeProgress * fadeProgress * (3 - 2 * fadeProgress);
        outCanvas.style.opacity = '1';
        outCanvas.style.zIndex = '1';
        activeCanvas.style.opacity = `${eased}`;
        activeCanvas.style.zIndex = '2';
      } else {
        if (outgoingIndexRef.current !== null) {
          outgoingIndexRef.current = null;
          setOutgoingIndex(null);
        }
        activeCanvas.style.opacity = '1';
        activeCanvas.style.zIndex = '2';
        outCanvas.style.opacity = '0';
        outCanvas.style.zIndex = '1';
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      mediaQuery?.removeEventListener?.('change', onMotionChange);
    };
  }, []);

  const slide = STORY_SLIDES[slideIndex];
  const isFirst = slideIndex === 0;
  const isLast = slideIndex === STORY_SLIDES.length - 1;

  return (
    <div
      ref={stageRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="story-slide-title"
      data-testid="story-prologue"
      className={`absolute inset-0 z-40 overflow-hidden bg-[#120d26] flex flex-col justify-between select-none transition-opacity duration-300 ${
        closing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Dual stacked live game-art canvases for smooth true cross-dissolves */}
      <canvas
        ref={canvasARef}
        className="absolute inset-0 block w-full h-full pointer-events-none"
        aria-hidden="true"
      />
      <canvas
        ref={canvasBRef}
        className="absolute inset-0 block w-full h-full pointer-events-none"
        style={{ opacity: 0 }}
        aria-hidden="true"
      />

      {/* Soft edge vignette so foreground narration reads effortlessly */}
      <div
        className="absolute inset-0 pointer-events-none z-[3]"
        aria-hidden="true"
        style={{
          background:
            'linear-gradient(180deg, rgba(10, 6, 22, 0.36) 0%, rgba(10, 6, 22, 0) 24%, rgba(10, 6, 22, 0.14) 54%, rgba(10, 6, 22, 0.72) 100%)',
        }}
      />

      {/* Hidden status hook for assistive tech when crossfade settles */}
      <span className="sr-only" data-outgoing={outgoingIndex ?? ''}>
        Slide {slideIndex + 1} of {STORY_SLIDES.length}
      </span>

      {/* Top minimal chrome: quiet chapter label + Skip (replay only) + Audio toggle */}
      <div
        className="relative z-[5] flex items-center justify-between gap-3 w-full max-w-[1160px] mx-auto"
        style={{
          paddingTop: 'max(14px, var(--safe-top))',
          paddingLeft: 'max(16px, var(--safe-left))',
          paddingRight: 'max(16px, var(--safe-right))',
        }}
      >
        <span className="text-xs font-bold tracking-[0.14em] uppercase text-[#ffe6bc]/90 hud-text-shadow">
          {slide.chapter}
        </span>

        <div className="flex items-center gap-2">
          {mode === 'replay' && (
            <button
              type="button"
              data-testid="story-skip-btn"
              onClick={onClose}
              className="lacquer-button min-h-[40px] px-3.5 rounded-xl text-xs font-bold text-[#fff2dc] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#ffd98a]"
            >
              Skip
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="lacquer-button w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#ffd98a]"
          >
            <MuteIcon muted={muted} />
          </button>
        </div>
      </div>

      {/* Bottom lacquered legend card */}
      <div
        className="story-card-wrap relative z-[5] w-full max-w-[540px] mx-auto"
        style={{
          paddingBottom: 'max(18px, var(--safe-bottom))',
          paddingLeft: 'max(14px, var(--safe-left))',
          paddingRight: 'max(14px, var(--safe-right))',
        }}
      >
        <div className="story-card-panel lacquer-panel relative rounded-3xl px-5 pt-4 pb-4">
          <PlaqueCorners />

          <div
            key={textFadeKey}
            className="relative title-enter"
          >
            <h2
              id="story-slide-title"
              className="text-xl sm:text-2xl font-bold text-[#fff6e5] leading-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {slide.title}
            </h2>
            <p className="story-card-body mt-1.5 text-sm sm:text-[15px] leading-relaxed text-[#ffe9cc]/90 min-h-[66px] sm:min-h-[54px]">
              {slide.body}
            </p>
          </div>

          {/* Slide controls: Back, progress pips, Next / Begin */}
          <div className="mt-3 pt-3 border-t border-[#ffe0ae]/14 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={isFirst}
              aria-label="Previous story slide"
              onClick={handlePrev}
              className="lacquer-button w-11 h-11 rounded-2xl flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed shrink-0 focus-visible:outline-2 focus-visible:outline-[#ffd98a]"
            >
              <ChevronLeft className="w-5 h-5 text-[#ffe6bc]" />
            </button>

            <div className="flex items-center gap-2" aria-label={`Slide ${slideIndex + 1} of ${STORY_SLIDES.length}`}>
              {STORY_SLIDES.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Go to ${item.title}`}
                  onClick={() => goToSlide(idx)}
                  className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                    idx === slideIndex
                      ? 'w-6 bg-[#ffd98a] shadow-[0_0_8px_rgba(255,217,138,0.6)]'
                      : idx < slideIndex
                        ? 'w-2 bg-[#ffd98a]/65'
                        : 'w-2 bg-[#ffe6bc]/28 hover:bg-[#ffe6bc]/50'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              data-testid="story-next-btn"
              onClick={handleNext}
              className="brass-cta min-h-[44px] px-4 sm:px-5 rounded-2xl text-sm font-bold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#fff6e5]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              <span>{isLast ? 'Begin' : 'Next'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
