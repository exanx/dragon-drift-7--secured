import { useId } from 'react';
import { DragonSkin, OrbColor } from '../game/types';

/** Ornate antique-gold corner fretwork brackets framing handcrafted lacquer plaques. */
export function PlaqueCorners({ topOnly = false }: { topOnly?: boolean } = {}) {
  const cornerPath = 'M2 18 V5 Q2 2 5 2 H18 M6 13 V6 H13';
  return (
    <div className="pointer-events-none absolute inset-[6px]" aria-hidden="true">
      <svg
        viewBox="0 0 22 22"
        className="absolute top-0 left-0 w-4.5 h-4.5 text-[#ffd98a]/65"
        fill="none"
      >
        <path d={cornerPath} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="9.5" cy="9.5" r="1.2" fill="currentColor" />
      </svg>
      <svg
        viewBox="0 0 22 22"
        className="absolute top-0 right-0 w-4.5 h-4.5 text-[#ffd98a]/65 -scale-x-100"
        fill="none"
      >
        <path d={cornerPath} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="9.5" cy="9.5" r="1.2" fill="currentColor" />
      </svg>
      {!topOnly && (
        <>
          <svg
            viewBox="0 0 22 22"
            className="absolute bottom-0 left-0 w-4.5 h-4.5 text-[#ffd98a]/65 -scale-y-100"
            fill="none"
          >
            <path d={cornerPath} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="9.5" cy="9.5" r="1.2" fill="currentColor" />
          </svg>
          <svg
            viewBox="0 0 22 22"
            className="absolute bottom-0 right-0 w-4.5 h-4.5 text-[#ffd98a]/65 -scale-x-100 -scale-y-100"
            fill="none"
          >
            <path d={cornerPath} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="9.5" cy="9.5" r="1.2" fill="currentColor" />
          </svg>
        </>
      )}
    </div>
  );
}

/** Delicate horizontal gold rule with a central celestial cloud-diamond knot. */
export function ScrollDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`} aria-hidden="true">
      <span className="flex-1 h-px bg-gradient-to-r from-transparent via-[#ffd98a]/32 to-[#ffd98a]/52" />
      <svg viewBox="0 0 28 12" className="w-7 h-3 shrink-0" fill="none">
        <path d="M2 6 H8 M20 6 H26" stroke="#ffd98a" strokeWidth="1" strokeOpacity="0.65" strokeLinecap="round" />
        <path d="M14 1.2 L18.8 6 L14 10.8 L9.2 6 Z" stroke="#ffd98a" strokeWidth="1.1" fill="#23173d" />
        <circle cx="14" cy="6" r="1.5" fill="#ffd98a" />
      </svg>
      <span className="flex-1 h-px bg-gradient-to-l from-transparent via-[#ffd98a]/32 to-[#ffd98a]/52" />
    </div>
  );
}

/** Miniature vermilion carved wax seal stamp (hanko accent). */
export function SealStamp({ label = '龍', className = '' }: { label?: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center w-6 h-6 rounded-[5px] shrink-0 select-none ${className}`}
      style={{
        background: 'linear-gradient(180deg, #dc3438 0%, #a81820 100%)',
        border: '1px solid rgba(255, 224, 174, 0.72)',
        boxShadow: 'inset 0 0 0 1px rgba(80, 8, 14, 0.45), 0 2px 6px rgba(8, 3, 18, 0.5)',
        fontFamily: 'var(--font-display)',
        fontSize: '12px',
        lineHeight: 1,
        color: '#fff4dc',
        fontWeight: 700,
      }}
    >
      {label}
    </span>
  );
}

/** Glowing celestial Spirit Orb currency icon matching the in-game canvas orb. */
export function OrbGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  const gradId = useId();
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} aria-hidden="true">
      <defs>
        <radialGradient id={gradId} cx="38%" cy="34%" r="68%">
          <stop offset="0%" stopColor="#fff7d4" />
          <stop offset="48%" stopColor="#ffc857" />
          <stop offset="100%" stopColor="#d9771d" />
        </radialGradient>
      </defs>
      <circle cx="12" cy="12" r="9.4" fill={`url(#${gradId})`} stroke="#2a1428" strokeWidth="1.4" />
      <circle cx="12" cy="12" r="7.2" fill="none" stroke="#fff6d6" strokeOpacity="0.48" strokeWidth="0.9" />
      <path
        d="M12 6.2 L13.4 10.6 L17.8 12 L13.4 13.4 L12 17.8 L10.6 13.4 L6.2 12 L10.6 10.6 Z"
        fill="#fffdf4"
      />
    </svg>
  );
}

/** Handcrafted gilded celestial trophy chalice. */
export function TrophyGlyph({ className = 'w-4.5 h-4.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none" aria-hidden="true">
      <path
        d="M7 5 H17 V10.2 C17 13.2 14.8 15.2 12 15.2 C9.2 15.2 7 13.2 7 10.2 Z"
        fill="#f0bd62"
        stroke="#2a162c"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M7 7 H4.8 C4.2 7 4 7.5 4.2 8.4 C4.6 10.4 5.6 11.4 7.2 11.6 M17 7 H19.2 C19.8 7 20 7.5 19.8 8.4 C19.4 10.4 18.4 11.4 16.8 11.6"
        stroke="#ffd98a"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path d="M12 15.2 V18.5" stroke="#ffd98a" strokeWidth="2" strokeLinecap="round" />
      <path d="M8.5 19 H15.5" stroke="#ffd98a" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M10.2 7.2 C10.2 7.2 11 6.8 12 6.8" stroke="#fff6d6" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

/** Handcrafted silk lantern/coat satchel icon for the Dragon Shop. */
export function ShopGlyph({ className = 'w-4.5 h-4.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none" aria-hidden="true">
      <path
        d="M8.2 7.5 C8.2 5 9.9 3.6 12 3.6 C14.1 3.6 15.8 5 15.8 7.5"
        stroke="#ffd98a"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M5.5 8.5 H18.5 L19.6 18.4 C19.7 19.6 18.8 20.4 17.6 20.4 H6.4 C5.2 20.4 4.3 19.6 4.4 18.4 Z"
        fill="#d13235"
        stroke="#ffd98a"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path d="M12 11.4 L14.6 14 L12 16.6 L9.4 14 Z" fill="#fff2d0" />
    </svg>
  );
}

export function RefreshGlyph({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M19.2 12 A7.2 7.2 0 1 1 17.1 6.9"
        stroke="#ffe6bc"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M17.4 3.8 L17.3 7.3 L13.8 7.2"
        stroke="#ffd98a"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CalendarGlyph({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="4" y="5.5" width="16" height="14.5" rx="3" stroke="#ffd98a" strokeWidth="1.6" />
      <path d="M4 10 H20 M8.5 3.5 V7 M15.5 3.5 V7" stroke="#ffd98a" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="9.2" cy="14.2" r="1.15" fill="#fff2d0" />
      <circle cx="14.8" cy="14.2" r="1.15" fill="#fff2d0" />
    </svg>
  );
}

export function ChevronGlyph({ direction = 'left', className = 'w-4 h-4' }: { direction?: 'left' | 'right'; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d={direction === 'left' ? 'M14.5 6.5 L8.5 12 L14.5 17.5' : 'M9.5 6.5 L15.5 12 L9.5 17.5'}
        stroke="#ffd98a"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CheckGlyph({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M5.5 12.6 L10 17.2 L18.5 7.4"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ExitGlyph({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M14 5 H7 C5.8 5 5 5.8 5 7 V17 C5 18.2 5.8 19 7 19 H14"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M10.5 12 H19.5 M16.5 8.8 L19.8 12 L16.5 15.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function GoogleMark({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} aria-hidden="true">
      <path
        d="M21.8 12.23 c0-.7-.06-1.4-.18-2.05 H12 v3.88 h5.5 a4.7 4.7 0 0 1-2.04 3.08 v2.56 h3.3 c1.93-1.78 3.04-4.4 3.04-7.47 z"
        fill="#4285F4"
      />
      <path
        d="M12 22 c2.76 0 5.07-.91 6.76-2.47 l-3.3-2.56 c-.91.61-2.08.98-3.46.98 -2.66 0-4.91-1.8-5.71-4.21 H2.88 v2.64 A10 10 0 0 0 12 22 z"
        fill="#34A853"
      />
      <path
        d="M6.29 13.74 A6 6 0 0 1 5.98 12 c0-.6.11-1.19.31-1.74 V7.62 H2.88 A10 10 0 0 0 2 12 c0 1.61.39 3.14 1.08 4.38 l3.21-2.64 z"
        fill="#FBBC05"
      />
      <path
        d="M12 6.05 c1.5 0 2.85.52 3.91 1.53 l2.93-2.93 C17.06 2.99 14.76 2 12 2 A10 10 0 0 0 2.88 7.62 l3.41 2.64 c.8-2.41 3.05-4.21 5.71-4.21 z"
        fill="#EA4335"
      />
    </svg>
  );
}

/** Crisp miniature rank seal medallion for top 3 leaderboard entries. */
export function RankMedallion({ rank }: { rank: number }) {
  if (rank > 3) {
    return (
      <span
        className="w-7 text-center text-sm font-bold tabular-nums text-[#ffe6bc]/62 shrink-0"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        {rank}
      </span>
    );
  }
  const palette =
    rank === 1
      ? { bg: 'linear-gradient(180deg, #ffe294 0%, #d49438 100%)', border: '#fff4cf', text: '#241321', glow: '0 0 12px rgba(255, 210, 102, 0.35)' }
      : rank === 2
      ? { bg: 'linear-gradient(180deg, #eef4fc 0%, #a2b2c8 100%)', border: '#ffffff', text: '#1b1d30', glow: '0 0 10px rgba(210, 224, 248, 0.25)' }
      : { bg: 'linear-gradient(180deg, #ebb283 0%, #a8643a 100%)', border: '#ffe0c0', text: '#241214', glow: '0 0 10px rgba(220, 148, 92, 0.22)' };

  return (
    <span
      className="inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold tabular-nums shrink-0"
      style={{
        background: palette.bg,
        border: `1.5px solid ${palette.border}`,
        color: palette.text,
        boxShadow: palette.glow,
        fontFamily: 'var(--font-display)',
      }}
    >
      {rank}
    </span>
  );
}

export function TitleCrest() {
  return (
    <div className="flex flex-col items-center select-none animate-float">
      {/* Handcrafted cloud-scroll emblem with vermilion sun seal */}
      <svg
        viewBox="0 0 220 68"
        className="title-crest-svg sm:w-52 drop-shadow-[0_6px_16px_rgba(12,6,26,0.58)]"
        aria-hidden="true"
        fill="none"
      >
        <path
          d="M12 36 H62 C70 36 74 23 85 23 C91 23 95 28 100 31 L120 31 C125 28 129 23 135 23 C146 23 150 36 158 36 H208"
          stroke="#ffd98a"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeOpacity="0.78"
        />
        <path
          d="M34 42 C46 42 52 36 64 36 M156 36 C168 36 174 42 186 42"
          stroke="#ffd98a"
          strokeWidth="1.1"
          strokeLinecap="round"
          strokeOpacity="0.52"
        />
        <circle cx="110" cy="31" r="21" stroke="#ffd98a" strokeWidth="1" strokeOpacity="0.34" strokeDasharray="3 3" />
        <circle cx="110" cy="31" r="15.5" fill="#1b1234" stroke="#ffd98a" strokeWidth="1.2" strokeOpacity="0.78" />
        <circle cx="110" cy="31" r="12" fill="#c92329" stroke="#ffd98a" strokeWidth="1.4" />
        <path
          d="M110 21.4 L112.8 28.2 L119.6 31 L112.8 33.8 L110 40.6 L107.2 33.8 L100.4 31 L107.2 28.2 Z"
          fill="#fff6dc"
        />
        <path d="M110 4 V9 M110 53 V58" stroke="#ffd98a" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.65" />
        <circle cx="8" cy="36" r="1.9" fill="#ffd98a" fillOpacity="0.78" />
        <circle cx="212" cy="36" r="1.9" fill="#ffd98a" fillOpacity="0.78" />
      </svg>

      <h1
        className="text-center font-bold tracking-tight title-wordmark title-crest-wordmark"
        style={{
          fontFamily: 'var(--font-display)',
          textWrap: 'balance',
        }}
      >
        Dragon Drift
      </h1>

      <div className="title-crest-tagline flex items-center gap-3 text-[#ffeac4] hud-text-shadow" aria-hidden="true">
        <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#ffd98a]/75" />
        <span className="text-xs font-semibold tracking-[0.04em]">
          Celestial flight across ancient skies
        </span>
        <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#ffd98a]/75" />
      </div>
    </div>
  );
}

export function HeartSocket({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-[23px] h-[23px] drop-shadow-[0_2px_4px_rgba(8,4,20,0.65)]" aria-hidden="true">
      <path
        d="M12 20.6 C11.4 20.6 3.2 15.1 3.2 8.7 C3.2 5.7 5.5 3.6 8.3 3.6 C10 3.6 11.4 4.5 12 5.8 C12.6 4.5 14 3.6 15.7 3.6 C18.5 3.6 20.8 5.7 20.8 8.7 C20.8 15.1 12.6 20.6 12 20.6 Z"
        fill={filled ? '#e84c72' : 'rgba(14, 10, 30, 0.58)'}
        stroke={filled ? '#ffd98a' : 'rgba(242, 204, 150, 0.42)'}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {filled && (
        <path
          d="M6.6 8.1 C6.6 6.8 7.6 5.9 8.8 5.9"
          stroke="#ffe5ec"
          strokeWidth="1.45"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </svg>
  );
}

export function ComboOrbIcon({ color }: { color: OrbColor | null }) {
  return (
    <svg viewBox="0 0 24 24" className="w-[22px] h-[22px] drop-shadow-[0_2px_4px_rgba(8,4,20,0.58)]" aria-hidden="true">
      <circle
        cx="12"
        cy="12"
        r="9.2"
        fill={color ?? 'rgba(14, 10, 30, 0.54)'}
        stroke={color ? '#ffd98a' : 'rgba(242, 204, 150, 0.4)'}
        strokeWidth={color ? '1.6' : '1.3'}
      />
      {color === '#ffb347' && (
        <path
          d="M12 6.4 L13.5 10.5 L17.6 12 L13.5 13.5 L12 17.6 L10.5 13.5 L6.4 12 L10.5 10.5 Z"
          fill="#fffdf4"
        />
      )}
      {color === '#ff6f91' && (
        <g fill="#fffdf4">
          <circle cx="12" cy="10.2" r="2.6" />
          <circle cx="9.4" cy="13.7" r="2.1" />
          <circle cx="14.6" cy="13.7" r="2.1" />
        </g>
      )}
      {color === '#6ee7d8' && (
        <path d="M12 6.7 L16.1 12 L12 17.3 L7.9 12 Z" fill="#fffdf4" />
      )}
    </svg>
  );
}

export function DragonSwatch({ skin }: { skin: DragonSkin }) {
  if (skin.shape === 'phoenix') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M12 20 Q5 15 1 13 Q7 19 10 22 Z" fill={skin.mane} />
        <path d="M12 20 Q4 20 0 21 Q6 24 11 22 Z" fill={skin.crest} />
        <path d="M30 16 Q21 3 10 6 Q18 13 24 17 Z" fill={skin.mane} />
        <path d="M31 15 Q24 6 16 8 Q22 14 26 17 Z" fill={skin.crest} />
        <ellipse cx="14" cy="21" rx="6.2" ry="4.5" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <ellipse cx="23" cy="18" rx="7.2" ry="5.4" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <ellipse cx="33" cy="18" rx="8.4" ry="6.4" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <path d="M40 12 Q30 4 21 8 Q32 10 38 14 Z" fill={skin.crest} />
        <ellipse cx="44" cy="18" rx="8.6" ry="7.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <path d="M49 15 Q58 17 61 21 Q55 24 47 22 Z" fill={skin.crest} />
        <circle cx="46.8" cy="15.6" r="2.8" fill="#fff7d4" />
        <circle cx="47.8" cy="15.6" r="1.3" fill="#1b1030" />
      </svg>
    );
  }
  if (skin.shape === 'crystal') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <polygon points="10,20 3,15 0,20 3,25" fill={skin.crest} />
        <polygon points="10,15 12,8 15,15" fill={skin.crest} />
        <polygon points="20,13 22,5 25,13" fill={skin.crest} />
        <polygon points="30,12 32,4 35,12" fill={skin.crest} />
        <polygon points="8,20 12,15 19,17 20,21 15,25 10,24" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <polygon points="17,18 22,12 30,15 31,19 25,24 19,23" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <polygon points="27,18 32,11 40,14 41,19 35,25 29,24" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <polygon points="39,14 31,2 37,11 43,1 46,12" fill={skin.horn} />
        <polygon points="36,16 44,10 59,19 55,26 39,26" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <polygon points="44,21 55,21 52,25 44,25" fill={skin.belly} opacity="0.82" />
        <circle cx="47" cy="15.8" r="2.7" fill="#fff" />
        <circle cx="48" cy="15.8" r="1.3" fill="#124070" />
      </svg>
    );
  }
  if (skin.shape === 'kirin') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M32 16 Q21 7 12 20 Q7 25 2 18" stroke={skin.accent ?? '#f087a6'} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        <circle cx="42" cy="17.5" r="12.5" stroke={skin.crest} strokeWidth="1.6" fill="none" />
        <circle cx="6" cy="20" r="4.5" fill={skin.mane} />
        <circle cx="13" cy="20" r="5.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="22" cy="18" r="6.9" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="32" cy="18" r="8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="38" cy="16" r="5.2" fill={skin.mane} />
        <path d="M40 12 Q37 4 29 3 M44 12 Q45 4 38 1" stroke={skin.horn} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        <circle cx="44" cy="18" r="8.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <ellipse cx="52" cy="20" rx="6.2" ry="5" fill={skin.body} />
        <ellipse cx="52" cy="23.2" rx="4" ry="2.1" fill={skin.belly} />
        <circle cx="47" cy="15.5" r="2.8" fill="#fff" />
        <circle cx="48" cy="15.5" r="1.3" fill="#1d5c50" />
      </svg>
    );
  }
  if (skin.shape === 'eclipse') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M8 14 A6 6 0 1 0 8 26 A4.5 4.5 0 1 1 8 14 Z" fill={skin.crest} />
        <circle cx="43" cy="17.5" r="12" fill={skin.crest} />
        <circle cx="41.8" cy="17.2" r="10.4" fill={skin.bodyShade} />
        <polygon points="15,12 17,9 19,12 17,15" fill={skin.crest} />
        <polygon points="24,10 26,7 28,10 26,13" fill={skin.crest} />
        <circle cx="15" cy="20" r="6" fill={skin.body} stroke={skin.crest} strokeWidth="1.3" />
        <circle cx="24" cy="18" r="7.1" fill={skin.body} stroke={skin.crest} strokeWidth="1.3" />
        <circle cx="33" cy="18" r="8" fill={skin.body} stroke={skin.crest} strokeWidth="1.3" />
        <path d="M40 12 Q32 4 27 8 Q34 9 37 13 Z" fill={skin.horn} />
        <path d="M42 11 Q41 2 34 1 Q39 5 40 11 Z" fill={skin.horn} />
        <path d="M38 11 L49 12 L59 19 L54 25 L41 26 Z" fill={skin.body} stroke={skin.crest} strokeWidth="1.2" />
        <ellipse cx="47.5" cy="16" rx="3.2" ry="2" fill={skin.crest} />
        <ellipse cx="48" cy="16" rx="0.9" ry="1.8" fill="#140c29" />
      </svg>
    );
  }
  if (skin.shape === 'tempest') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M12 20 L6 15 L1 22 M6 20 L1 27" stroke={skin.crest} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <polygon points="10,14 14,7 13,12 17,9 15,15" fill={skin.crest} />
        <polygon points="21,12 25,4 24,10 28,7 26,14" fill={skin.crest} />
        <ellipse cx="15" cy="20" rx="6.5" ry="5" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <ellipse cx="25" cy="18" rx="7.6" ry="5.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <ellipse cx="35" cy="18" rx="8.2" ry="6.2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <path d="M42 11 L35 3 L38 5 L29 1" stroke={skin.horn} strokeWidth="2" strokeLinecap="round" fill="none" />
        <polygon points="36,16 44,10 59,19 54,25 40,25" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <ellipse cx="47.5" cy="15.8" rx="3.2" ry="2" fill={skin.crest} />
        <ellipse cx="48" cy="15.8" rx="0.9" ry="1.8" fill="#140c29" />
      </svg>
    );
  }
  if (skin.shape === 'sakura') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M13 20 Q5 12 1 15 Q7 20 11 22 Z" fill={skin.body} stroke={skin.bodyShade} strokeWidth="0.8" />
        <path d="M13 20 Q4 19 0 21 Q6 24 12 22 Z" fill={skin.crest} />
        <path d="M13 20 Q6 27 2 26 Q8 26 12 22 Z" fill={skin.mane} />
        <circle cx="15" cy="20" r="6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="24" cy="18" r="7" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="33" cy="18" r="7.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <polygon points="38,13 33,2 44,12" fill={skin.body} stroke={skin.bodyShade} strokeWidth="0.9" />
        <polygon points="42,12 40,1 48,12" fill={skin.body} stroke={skin.bodyShade} strokeWidth="0.9" />
        <polygon points="40,11 36,4 43,11" fill={skin.crest} />
        <circle cx="44" cy="18" r="8.6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <ellipse cx="52" cy="20" rx="6.2" ry="4.8" fill={skin.body} />
        <circle cx="47" cy="15.5" r="2.7" fill="#fff" />
        <circle cx="48" cy="15.5" r="1.3" fill="#521d33" />
      </svg>
    );
  }
  if (skin.shape === 'oni') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M12 20 Q4 11 0 19 Q5 19 6 24 Z" fill={skin.crest} />
        <polygon points="10,14 14,7 17,15" fill={skin.crest} />
        <polygon points="21,12 25,4 28,13" fill={skin.crest} />
        <polygon points="30,12 34,4 37,13" fill={skin.crest} />
        <polygon points="9,20 12,14 20,15 21,21 16,25 10,24" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <polygon points="18,18 22,12 31,13 32,20 26,25 19,24" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <polygon points="28,18 32,11 40,13 41,20 35,25 29,24" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <path d="M40 12 Q33 4 40 1 Q41 7 44 12 Z" fill={skin.horn} />
        <path d="M44 12 Q50 5 57 6 Q51 11 47 13 Z" fill={skin.horn} />
        <polygon points="36,15 44,10 59,19 54,26 39,26" fill={skin.body} stroke={skin.crest} strokeWidth="1.2" />
        <polygon points="50,24 54,19 53,25" fill={skin.horn} />
        <ellipse cx="47.5" cy="15.8" rx="3.1" ry="1.9" fill={skin.crest} />
        <ellipse cx="48" cy="15.8" rx="0.9" ry="1.7" fill="#140c29" />
      </svg>
    );
  }
  if (skin.shape === 'leviathan') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M12 20 Q5 10 0 13 Q6 20 0 27 Q5 30 12 20 Z" fill={skin.mane} />
        <path d="M31 16 Q22 3 12 8 Q19 14 25 18 Z" fill={skin.mane} opacity="0.88" />
        <circle cx="15" cy="20" r="6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="24" cy="18" r="7" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="33" cy="18" r="7.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <path d="M40 12 Q34 5 27 6 M44 12 Q42 4 38 1" stroke={skin.crest} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        <circle cx="44" cy="18" r="8.6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <ellipse cx="52" cy="20" rx="6.2" ry="4.8" fill={skin.body} />
        <circle cx="24" cy="17" r="1.4" fill={skin.mane} />
        <circle cx="33" cy="17" r="1.6" fill={skin.mane} />
        <circle cx="47" cy="15.4" r="2.8" fill="#fff" />
        <circle cx="48" cy="15.4" r="1.3" fill="#083a47" />
      </svg>
    );
  }
  if (skin.shape === 'sphinx') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <polygon points="10,20 3,15 0,20 3,25" fill={skin.horn} />
        <rect x="9" y="14" width="11" height="12" rx="2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <rect x="13" y="14" width="3" height="12" fill={skin.crest} />
        <rect x="19" y="12" width="12" height="14" rx="2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <rect x="23.5" y="12" width="3" height="14" fill={skin.crest} />
        <rect x="30" y="11" width="11" height="15" rx="2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <circle cx="44" cy="5.5" r="3.6" fill={skin.horn} />
        <polygon points="44,10 31,9 30,27 41,26" fill={skin.crest} />
        <line x1="32" y1="14" x2="40" y2="14" stroke={skin.horn} strokeWidth="1.4" />
        <line x1="31.5" y1="20" x2="40" y2="20" stroke={skin.horn} strokeWidth="1.4" />
        <circle cx="45" cy="18" r="8.2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <ellipse cx="52" cy="20" rx="5.8" ry="4.5" fill={skin.body} />
        <circle cx="47.5" cy="15.5" r="2.7" fill="#fff" />
        <circle cx="48.5" cy="15.5" r="1.3" fill="#1d458a" />
      </svg>
    );
  }
  if (skin.shape === 'dryad') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M12 20 Q5 20 1 18" stroke={skin.horn} strokeWidth="1.8" fill="none" />
        <ellipse cx="5" cy="16" rx="4" ry="2.2" transform="rotate(-28 5 16)" fill={skin.crest} />
        <ellipse cx="4" cy="23" rx="4" ry="2.2" transform="rotate(24 4 23)" fill={skin.crest} />
        <circle cx="15" cy="20" r="6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="24" cy="18" r="7" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="33" cy="18" r="7.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="24" cy="16.5" r="1.6" fill={skin.accent ?? '#ffe680'} />
        <circle cx="33" cy="16.5" r="1.6" fill={skin.accent ?? '#ffe680'} />
        <path d="M40 12 Q34 5 27 5 M43 12 Q43 4 38 1" stroke={skin.horn} strokeWidth="2" strokeLinecap="round" fill="none" />
        <circle cx="27" cy="5" r="2.2" fill={skin.crest} />
        <circle cx="38" cy="1.8" r="2.2" fill={skin.crest} />
        <circle cx="44" cy="18" r="8.6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <ellipse cx="52" cy="20" rx="6.2" ry="4.8" fill={skin.body} />
        <circle cx="47" cy="15.5" r="2.7" fill="#fff" />
        <circle cx="48" cy="15.5" r="1.3" fill="#19402a" />
      </svg>
    );
  }
  if (skin.shape === 'nebula') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M12 20 Q4 12 0 16 M12 20 Q4 28 0 24" stroke={skin.crest} strokeWidth="2" strokeLinecap="round" fill="none" />
        <ellipse cx="22" cy="18" rx="11" ry="3.2" transform="rotate(-18 22 18)" stroke={skin.crest} strokeWidth="1.2" fill="none" />
        <circle cx="15" cy="20" r="5.6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <circle cx="24" cy="18" r="6.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <circle cx="33" cy="18" r="7.5" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <circle cx="24" cy="17.5" r="1.5" fill={skin.accent ?? '#fff5b8'} />
        <circle cx="33" cy="17.5" r="1.5" fill={skin.accent ?? '#fff5b8'} />
        <ellipse cx="43" cy="17" rx="14" ry="4.8" transform="rotate(-16 43 17)" stroke={skin.crest} strokeWidth="1.4" fill="none" />
        <polygon points="39,12 31,2 37,10 43,1 46,12" fill={skin.horn} />
        <circle cx="44" cy="18" r="8.2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <ellipse cx="52" cy="20" rx="6" ry="4.5" fill={skin.body} />
        <circle cx="47" cy="15.5" r="2.7" fill="#fff" />
        <circle cx="48" cy="15.5" r="1.3" fill="#201040" />
      </svg>
    );
  }
  if (skin.shape === 'clockwork') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <line x1="10" y1="20" x2="5" y2="20" stroke={skin.horn} strokeWidth="2" />
        <circle cx="3.5" cy="17" r="2.4" stroke={skin.horn} strokeWidth="1.4" fill="none" />
        <circle cx="3.5" cy="23" r="2.4" stroke={skin.horn} strokeWidth="1.4" fill="none" />
        <circle cx="15" cy="12" r="3" fill={skin.crest} />
        <circle cx="25" cy="10" r="3" fill={skin.crest} />
        <rect x="10" y="14" width="11" height="12" rx="2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <rect x="19" y="12" width="12" height="14" rx="2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <rect x="29" y="12" width="12" height="14" rx="2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <polygon points="39,13 31,3 35,2 44,12" fill={skin.horn} />
        <circle cx="44" cy="18" r="8.4" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <ellipse cx="52" cy="20" rx="6" ry="4.5" fill={skin.body} />
        <circle cx="47.2" cy="15.8" r="2.9" fill={skin.accent ?? '#ffaa33'} />
        <circle cx="48" cy="14.9" r="0.9" fill="#fff8dc" />
      </svg>
    );
  }
  if (skin.shape === 'origami') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <polygon points="10,20 1,14 5,20 1,26" fill={skin.body} stroke={skin.crest} strokeWidth="1" />
        <polygon points="30,17 17,3 25,18" fill={skin.body} stroke={skin.crest} strokeWidth="1" />
        <polygon points="8,20 14,12 21,20 14,25" fill={skin.body} stroke={skin.crest} strokeWidth="0.9" />
        <polygon points="18,18 24,9 32,18 24,25" fill={skin.body} stroke={skin.crest} strokeWidth="0.9" />
        <polygon points="28,18 34,9 41,18 34,25" fill={skin.body} stroke={skin.crest} strokeWidth="0.9" />
        <polygon points="39,13 32,2 38,10 43,1 46,12" fill={skin.crest} />
        <polygon points="36,16 44,10 59,19 54,25 39,25" fill={skin.body} stroke={skin.crest} strokeWidth="1" />
        <circle cx="47" cy="15.8" r="2.5" fill="#fff" />
        <circle cx="48" cy="15.8" r="1.2" fill="#2c3545" />
      </svg>
    );
  }
  if (skin.shape === 'prismatic') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M12 20 Q4 12 0 15" stroke="#ff94c8" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <path d="M12 20 Q4 20 0 21" stroke="#ffd866" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <path d="M12 20 Q4 28 0 26" stroke="#78e8ff" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <polygon points="43,4 45,14 55,10 47,17 55,24 45,20 43,30 41,20 31,24 39,17 31,10 41,14" fill="#ffe899" opacity="0.72" />
        <circle cx="15" cy="20" r="6" fill="#ff9ec8" stroke={skin.crest} strokeWidth="1.2" />
        <circle cx="24" cy="18" r="7" fill="#ffe28c" stroke={skin.crest} strokeWidth="1.2" />
        <circle cx="33" cy="18" r="8" fill="#8cf5e8" stroke={skin.crest} strokeWidth="1.2" />
        <circle cx="44" cy="18" r="8.6" fill={skin.body} stroke={skin.crest} strokeWidth="1.2" />
        <ellipse cx="52" cy="20" rx="6" ry="4.6" fill={skin.body} />
        <circle cx="47" cy="15.5" r="2.8" fill="#fff" />
        <circle cx="48" cy="15.5" r="1.3" fill="#3b266e" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
      <circle cx="12" cy="20" r="6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.2" />
      <circle cx="21" cy="17" r="7.2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.2" />
      <circle cx="31" cy="18" r="8.4" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.2" />
      <polygon points="10,13 12,8 15,13" fill={skin.crest} />
      <polygon points="19,9 21,4 24,9" fill={skin.crest} />
      <polygon points="29,9 31,4 34,9" fill={skin.crest} />
      <circle cx="38" cy="16" r="5" fill={skin.mane} />
      <path d="M40 12 Q37 4 30 3" stroke={skin.horn} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <circle cx="44" cy="18" r="9.2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.2" />
      <ellipse cx="52" cy="20" rx="6.4" ry="5.2" fill={skin.body} />
      <ellipse cx="52" cy="23.5" rx="4.2" ry="2.2" fill={skin.belly} />
      <circle cx="47" cy="15.4" r="3" fill="#fff" />
      <circle cx="48" cy="15.4" r="1.4" fill="#1b1030" />
    </svg>
  );
}

export function MuteIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
      <path
        d="M4.5 9.5 H8.2 L13.5 5 V19 L8.2 14.5 H4.5 Z"
        fill="rgba(255, 244, 224, 0.92)"
        stroke="#241536"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {muted ? (
        <path
          d="M16.5 9.5 L20.5 14.5 M20.5 9.5 L16.5 14.5"
          stroke="#ff8fab"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M16.5 9.2 C18 10.6 18 13.4 16.5 14.8 M19 6.8 C21.8 9.6 21.8 14.4 19 17.2"
          stroke="#ffd98a"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
      <rect x="6.2" y="5" width="4.2" height="14" rx="1.4" fill="#fff4e0" stroke="#241536" strokeWidth="1.1" />
      <rect x="13.6" y="5" width="4.2" height="14" rx="1.4" fill="#fff4e0" stroke="#241536" strokeWidth="1.1" />
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
      <path
        d="M6.5 6.5 L17.5 17.5 M17.5 6.5 L6.5 17.5"
        stroke="#ffe6bc"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HelpIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
      <path
        d="M9.3 9.2 C9.3 7.5 10.6 6.4 12.2 6.4 C13.9 6.4 15.1 7.4 15.1 8.9 C15.1 10.2 14.3 10.9 13.1 11.6 C12.2 12.2 11.9 12.8 11.9 13.9"
        stroke="#ffe6bc"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="11.9" cy="17.2" r="1.25" fill="#ffd98a" />
    </svg>
  );
}

export function StoryIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
      <path
        d="M7 5.5 H16.5 A2 2 0 0 1 18.5 7.5 V15.5 A2 2 0 0 1 16.5 17.5 H7 A2 2 0 0 1 5 15.5 V7.5 A2 2 0 0 1 7 5.5 Z"
        stroke="#ffe6bc"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M5 15.5 C5 17.2 6.2 18.5 7.9 18.5 H17.4 C18.6 18.5 19.5 17.6 19.5 16.4 V15"
        stroke="#ffd98a"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M8.5 9.5 H15 M8.5 12.5 H13.2"
        stroke="#ffd98a"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <circle cx="14.9" cy="12.5" r="0.9" fill="#ffe6bc" />
    </svg>
  );
}
