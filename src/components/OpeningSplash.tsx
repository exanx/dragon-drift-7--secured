import { useCallback, useEffect, useRef, useState } from 'react';

interface OpeningSplashProps {
  onComplete: () => void;
}

const TOTAL_DURATION_MS = 1850;
const FADE_OUT_START_MS = 1350;
const SKIP_FADE_MS = 220;

export function OpeningSplash({ onComplete }: OpeningSplashProps) {
  const [exiting, setExiting] = useState(false);
  const exitingRef = useRef(false);
  const finishedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const exitTimerRef = useRef<number | null>(null);
  const doneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onCompleteRef.current();
  }, []);

  const handleSkip = useCallback(() => {
    if (finishedRef.current || exitingRef.current) return;
    exitingRef.current = true;
    setExiting(true);
    if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
    if (doneTimerRef.current !== null) window.clearTimeout(doneTimerRef.current);
    doneTimerRef.current = window.setTimeout(finish, SKIP_FADE_MS);
  }, [finish]);

  useEffect(() => {
    exitTimerRef.current = window.setTimeout(() => {
      if (exitingRef.current) return;
      exitingRef.current = true;
      setExiting(true);
    }, FADE_OUT_START_MS);

    doneTimerRef.current = window.setTimeout(finish, TOTAL_DURATION_MS);

    const onKeyDown = () => {
      handleSkip();
    };
    window.addEventListener('keydown', onKeyDown, { once: true });

    return () => {
      if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
      if (doneTimerRef.current !== null) window.clearTimeout(doneTimerRef.current);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [finish, handleSkip]);

  return (
    <div
      role="presentation"
      onClick={handleSkip}
      onTouchStart={handleSkip}
      className={`fixed inset-0 z-50 bg-black flex items-center justify-center p-8 cursor-pointer select-none opening-backdrop ${
        exiting ? 'opening-backdrop-exit pointer-events-none' : ''
      }`}
    >
      <img
        src="/assets/Brand/questwire.png"
        alt="Questwire Games"
        draggable={false}
        className={`w-[min(78vw,460px)] max-h-[42vh] object-contain opening-logo ${
          exiting ? 'opening-logo-exit' : ''
        }`}
      />
    </div>
  );
}
