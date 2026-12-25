import { DragonSkin } from '../game/types';

interface DragonHeadAvatarProps {
  skin: DragonSkin;
  className?: string;
}

/** Crisp inline SVG dragon head portrait matching the in-game renderer's 15 head silhouettes. */
export function DragonHeadAvatar({ skin, className = '' }: DragonHeadAvatarProps) {
  const { shape } = skin;

  return (
    <div
      className={`w-full h-full flex items-center justify-center relative overflow-hidden ${className}`}
      style={{
        background: `radial-gradient(circle at 54% 46%, ${skin.crest}28 0%, ${skin.bodyShade}66 48%, #100b24 100%)`,
      }}
      role="img"
      aria-label={`${skin.name} dragon head`}
    >
      <svg
        viewBox="-35 -41 68 70"
        className="w-[108%] h-[108%] select-none pointer-events-none"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {/* Horns / Crown Plumes & Mane by shape */}
        {shape === 'phoenix' && (
          <>
            <path d="M0 -10 Q-14 -28 -30 -22 Q-14 -14 -2 -6 Z" fill={skin.crest} />
            <path d="M-2.5 -8 Q-18 -23 -32 -15 Q-14 -11 -2 -4 Z" fill={skin.mane} />
            <path d="M-5 -6 Q-22 -18 -34 -8 Q-14 -8 -2 -2 Z" fill={skin.accent ?? skin.belly} />
            <ellipse cx="-9.5" cy="11" rx="8.5" ry="3.4" transform="rotate(132 -9.5 11)" fill={skin.mane} />
            <ellipse cx="-13.6" cy="5.8" rx="8.5" ry="3.4" transform="rotate(154 -13.6 5.8)" fill={skin.crest} />
            <ellipse cx="-14" cy="0.5" rx="8.5" ry="3.4" transform="rotate(176 -14 0.5)" fill={skin.mane} />
            <ellipse cx="-11.2" cy="-5.2" rx="8.5" ry="3.4" transform="rotate(198 -11.2 -5.2)" fill={skin.crest} />
          </>
        )}

        {shape === 'crystal' && (
          <>
            <polygon points="-4,-9 -22,-33 -8,-16 -1,-36 6,-10" fill={skin.horn} />
            <polygon points="-10,-12 -24,-12 -10,-4" fill={skin.mane} />
            <polygon points="-11,-4 -25,2 -11,4" fill={skin.mane} />
            <polygon points="-9,4 -22,14 -9,12" fill={skin.mane} />
            <polygon points="-3,8 -13,21 -3,16" fill={skin.mane} />
          </>
        )}

        {shape === 'kirin' && (
          <>
            <path
              d="M-2 -10 Q-8 -28 -22 -34 M-10 -24 L-4 -34 M4 -10 Q6 -29 -4 -37 M3 -24 L13 -30"
              stroke={skin.horn}
              strokeWidth="3.6"
            />
            <circle cx="-13" cy="-9" r="7.2" fill={skin.mane} />
            <circle cx="-17" cy="-1" r="6.8" fill={skin.mane} />
            <circle cx="-12" cy="9" r="6.8" fill={skin.mane} />
            <circle cx="-4" cy="13" r="5.6" fill={skin.mane} />
          </>
        )}

        {shape === 'eclipse' && (
          <>
            <path d="M-3 -11 Q-18 -28 -26 -18 Q-16 -20 -8 -9 Z" fill={skin.horn} />
            <path d="M2 -11 Q0 -34 -14 -38 Q-4 -27 -2 -11 Z" fill={skin.horn} />
            <path d="M-8 -11 Q-20 -12 -24 -6 Q-15 -4 -8 -5 Z" fill={skin.mane} />
            <path d="M-8 -4.5 Q-20 -5.5 -24 0.5 Q-15 2.5 -8 1.5 Z" fill={skin.mane} />
            <path d="M-8 2 Q-20 1 -24 7 Q-15 9 -8 8 Z" fill={skin.mane} />
            <path d="M-8 8.5 Q-20 7.5 -24 13.5 Q-15 15.5 -8 14.5 Z" fill={skin.mane} />
          </>
        )}

        {shape === 'tempest' && (
          <>
            <path
              d="M-2 -10 L-10 -22 L-4 -24 L-18 -36 M4 -10 L1 -22 L-7 -28"
              stroke={skin.horn}
              strokeWidth="3.2"
            />
            <polygon points="-8,-11 -22,-8 -8,-4.5" fill={skin.mane} />
            <polygon points="-8,-4.5 -22,-1.5 -8,2" fill={skin.mane} />
            <polygon points="-8,2 -22,5 -8,8.5" fill={skin.mane} />
            <polygon points="-8,8.5 -22,11.5 -8,15" fill={skin.mane} />
          </>
        )}

        {shape === 'sakura' && (
          <>
            <polygon points="-9,-9 -18,-30 1,-9" fill={skin.body} />
            <polygon points="-6.4,-10 -16,-24 -1.6,-10" fill={skin.crest} />
            <polygon points="-1,-9 -5,-35 9,-9" fill={skin.body} />
            <polygon points="1.6,-10 -3,-29 6.4,-10" fill={skin.crest} />
            <ellipse cx="-13" cy="-7" rx="6.2" ry="3.8" transform="rotate(-29 -13 -7)" fill={skin.mane} />
            <ellipse cx="-13" cy="-0.5" rx="6.2" ry="3.8" transform="rotate(-17 -13 -0.5)" fill={skin.mane} />
            <ellipse cx="-13" cy="6" rx="6.2" ry="3.8" transform="rotate(-6 -13 6)" fill={skin.mane} />
            <ellipse cx="-13" cy="12.5" rx="6.2" ry="3.8" transform="rotate(6 -13 12.5)" fill={skin.mane} />
          </>
        )}

        {shape === 'oni' && (
          <>
            <path d="M-3 -10 Q-15 -24 -2 -35 Q-3 -24 5 -11 Z" fill={skin.horn} />
            <path d="M4 -9 Q10 -24 21 -24 Q12 -16 8 -8 Z" fill={skin.horn} />
            <polygon points="-9,-13 -24,-9 -9,-5" fill={skin.mane} />
            <polygon points="-9,-6 -24,-2 -9,2" fill={skin.mane} />
            <polygon points="-9,1 -24,5 -9,9" fill={skin.mane} />
            <polygon points="-9,8 -24,12 -9,16" fill={skin.mane} />
          </>
        )}

        {shape === 'leviathan' && (
          <>
            <path
              d="M-2 -10 Q-10 -24 -22 -26 M-12 -21 L-10 -32 M3 -10 Q2 -25 -4 -34 M1 -22 L10 -28"
              stroke={skin.crest}
              strokeWidth="3.4"
            />
            <ellipse cx="-13" cy="-6" rx="8.2" ry="3.2" transform="rotate(-17 -13 -6)" fill={skin.mane} />
            <ellipse cx="-13" cy="1" rx="8.2" ry="3.2" transform="rotate(-3 -13 1)" fill={skin.mane} />
            <ellipse cx="-13" cy="8" rx="8.2" ry="3.2" transform="rotate(11 -13 8)" fill={skin.mane} />
          </>
        )}

        {shape === 'sphinx' && (
          <>
            <circle cx="0" cy="-24" r="6.5" fill={skin.horn} />
            <polygon points="-2,-12 -20,-14 -22,16 -5,14" fill={skin.crest} />
            <path d="M-19 -7 L-7 -6 M-19 -1 L-7 0 M-19 5 L-7 6 M-19 11 L-7 12" stroke={skin.horn} strokeWidth="2" />
          </>
        )}

        {shape === 'dryad' && (
          <>
            <path
              d="M-2 -10 Q-8 -28 -22 -32 M-11 -24 L-14 -34 M4 -10 Q6 -28 -4 -36 M3 -24 L13 -30"
              stroke={skin.horn}
              strokeWidth="3.4"
            />
            <circle cx="-22" cy="-32" r="3.2" fill={skin.crest} />
            <circle cx="-14" cy="-34" r="3.2" fill={skin.crest} />
            <circle cx="-4" cy="-36" r="3.2" fill={skin.crest} />
            <circle cx="13" cy="-30" r="3.2" fill={skin.crest} />
            <ellipse cx="-13" cy="-5" rx="7" ry="3.6" transform="rotate(-20 -13 -5)" fill={skin.mane} />
            <ellipse cx="-13" cy="2" rx="7" ry="3.6" transform="rotate(-3 -13 2)" fill={skin.mane} />
            <ellipse cx="-13" cy="9" rx="7" ry="3.6" transform="rotate(14 -13 9)" fill={skin.mane} />
          </>
        )}

        {shape === 'nebula' && (
          <>
            <polygon points="-3,-10 -22,-32 -10,-14 -2,-36 5,-10" fill={skin.horn} />
            <circle cx="-13" cy="-8" r="5.4" fill={skin.mane} />
            <circle cx="-13" cy="-1.5" r="5.4" fill={skin.mane} />
            <circle cx="-13" cy="5" r="5.4" fill={skin.mane} />
            <circle cx="-13" cy="11.5" r="5.4" fill={skin.mane} />
          </>
        )}

        {shape === 'clockwork' && (
          <>
            <polygon points="-4,-10 -20,-28 -14,-31 2,-12" fill={skin.horn} />
            <path d="M-11 -10.5 A11.5 11.5 0 0 0 -11 12.5 Z" fill={skin.mane} />
            <circle cx="-17" cy="-28" r="2.6" fill={skin.accent ?? '#ffaa33'} />
          </>
        )}

        {shape === 'origami' && (
          <>
            <polygon points="-2,-10 -18,-32 -6,-15 2,-34 7,-10" fill={skin.crest} />
            <polygon points="-8,-10 -22,0 -8,12" fill={skin.bodyShade} />
          </>
        )}

        {shape === 'prismatic' && (
          <>
            <path
              d="M-2 -10 Q-10 -28 -24 -30 M4 -10 Q6 -30 -8 -38"
              stroke={skin.horn}
              strokeWidth="3.2"
            />
            <circle cx="-13" cy="-8" r="5.8" fill="#ff9ebb" />
            <circle cx="-13" cy="-1.5" r="5.8" fill="#ffe08a" />
            <circle cx="-13" cy="5" r="5.8" fill="#8cefb8" />
            <circle cx="-13" cy="11.5" r="5.8" fill="#9bc4ff" />
          </>
        )}

        {shape === 'classic' && (
          <>
            <path
              d="M-2 -10 Q-7 -25 -19 -28 M4 -10 Q4 -25 -6 -32"
              stroke={skin.horn}
              strokeWidth="4"
            />
            <path d="M1 -21 L8 -26" stroke={skin.horn} strokeWidth="2.6" />
            <circle cx="-12" cy="-8" r="6.8" fill={skin.mane} />
            <circle cx="-15" cy="0" r="6.4" fill={skin.mane} />
            <circle cx="-11" cy="9" r="6.5" fill={skin.mane} />
            <circle cx="-4" cy="12" r="5.2" fill={skin.mane} />
          </>
        )}

        {/* Head silhouette & snout sculpted per dragon shape */}
        {shape === 'phoenix' ? (
          <>
            <ellipse cx="0" cy="1.2" rx="13.8" ry="12.2" transform="rotate(-3 0 1.2)" fill={skin.bodyShade} />
            <path d="M6 -5 Q22 -2 26 6 Q18 11 4 11 Z" fill={skin.bodyShade} />
            <ellipse cx="0" cy="0" rx="13.4" ry="11.8" transform="rotate(-3 0 0)" fill={skin.body} />
            <path d="M10 -3.5 Q23 -1 26.5 5.5 Q19 9.5 8 8.2 Z" fill={skin.crest} />
          </>
        ) : shape === 'crystal' ? (
          <>
            <polygon points="-14,-5 0,-13 25,2.5 19,12 -9,12" fill={skin.bodyShade} />
            <polygon points="-13.5,-5.8 0,-13.8 24.5,1.2 18,10.2 -9,10.5" fill={skin.body} />
            <polygon points="2,6 20,4.5 16,10.2 2,10" fill={skin.belly} />
          </>
        ) : shape === 'eclipse' ? (
          <>
            <circle cx="0" cy="0" r="14.8" fill={skin.crest} />
            <polygon points="6,-6 24.5,2.5 19,11.2 4,11.5" fill={skin.crest} />
            <circle cx="0" cy="0" r="13.4" fill={skin.body} />
            <polygon points="6,-4.8 23,2.5 18,9.8 4,10" fill={skin.body} />
            <ellipse cx="12" cy="8.8" rx="6.2" ry="2.8" fill={skin.belly} />
          </>
        ) : shape === 'origami' || shape === 'tempest' || shape === 'oni' ? (
          <>
            <polygon
              points="-13,-6 1,-13 24.5,2.5 18,11.5 -9,11.5"
              fill={shape === 'oni' ? skin.crest : skin.bodyShade}
            />
            <polygon points="-12.5,-5.5 1,-12.5 23.5,1.5 17,10 -8.5,10" fill={skin.body} />
            {shape === 'oni' && <polygon points="14,9 19,2 18,10.5" fill={skin.horn} />}
            {shape === 'origami' && (
              <path d="M-12.5 -5.5 L23.5 1.5" stroke={skin.crest} strokeWidth="1.2" />
            )}
          </>
        ) : (
          <>
            <circle cx="0" cy="1.4" r="14.2" fill={skin.bodyShade} />
            <ellipse cx="13" cy="4.4" rx="10" ry="8.2" transform="rotate(3 13 4.4)" fill={skin.bodyShade} />
            <circle cx="0" cy="0" r="13.8" fill={skin.body} />
            <ellipse cx="13" cy="3.2" rx="9.6" ry="8" transform="rotate(3 13 3.2)" fill={skin.body} />
            <ellipse cx="12" cy="9.2" rx="6.4" ry="3.4" fill={skin.belly} />
          </>
        )}

        {/* Brow ridge */}
        <path
          d={`M-2 -9.5 Q4 ${shape === 'crystal' ? -13.5 : -12} 9.5 -7.8`}
          stroke={skin.crest}
          strokeWidth={shape === 'classic' ? 2.4 : 2.6}
        />

        {/* Expressive eye */}
        {shape === 'eclipse' || shape === 'tempest' || shape === 'oni' || shape === 'clockwork' ? (
          <>
            <ellipse
              cx="4"
              cy="-4.2"
              rx="5.2"
              ry="3.4"
              transform="rotate(-9 4 -4.2)"
              fill={shape === 'clockwork' ? (skin.accent ?? '#ffaa33') : skin.crest}
            />
            {shape !== 'clockwork' && <ellipse cx="5" cy="-4.2" rx="1.5" ry="3" fill="#140c29" />}
            <circle cx="6.2" cy="-5.2" r="0.9" fill="#fff8dc" />
          </>
        ) : (
          <>
            <circle cx="3.5" cy="-4.4" r="4.9" fill={shape === 'phoenix' ? '#fff7d4' : '#ffffff'} />
            <circle
              cx="5"
              cy="-4.4"
              r="2.35"
              fill={shape === 'crystal' ? '#124070' : shape === 'kirin' ? '#1d5c50' : '#1b1030'}
            />
            <circle cx="5.9" cy="-5.6" r="0.95" fill="#ffffff" />
          </>
        )}

        {/* Nostril */}
        {shape !== 'phoenix' && (
          <circle cx="19.5" cy="0.4" r="1.7" fill={shape === 'eclipse' ? skin.crest : '#2a0f18'} />
        )}

        {/* Silk whiskers */}
        {shape !== 'phoenix' && (
          <path
            d="M18 5.2 Q30 3 25 18 M15 8.2 Q20 20 8 22"
            stroke={shape === 'eclipse' ? skin.crest : skin.belly}
            strokeWidth={shape === 'kirin' ? 2 : 1.7}
          />
        )}
      </svg>
    </div>
  );
}
