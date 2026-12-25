import { AvatarFrameId, getAvatarFrameStyle } from '../game/cosmetics';
import { getDragonSkinForPortrait, getPortraitById, PortraitId } from '../game/portraits';
import { DragonHeadAvatar } from './DragonHeadAvatar';

interface ProfileAvatarProps {
  portraitId: PortraitId | string | null | undefined;
  frameId?: AvatarFrameId;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  highlighted?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ProfileAvatarProps['size']>, string> = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-11 h-11',
  lg: 'w-14 h-14',
  xl: 'w-20 h-20',
};

/** Ornate ringed celestial portrait medallion supporting dragon skin heads & unlockable frames. */
export function ProfileAvatar({
  portraitId,
  frameId = 'brass',
  size = 'md',
  highlighted = false,
  className = '',
}: ProfileAvatarProps) {
  const dragonSkin = getDragonSkinForPortrait(portraitId);
  const portrait = getPortraitById(portraitId);
  const frameStyle =
    frameId !== 'brass'
      ? getAvatarFrameStyle(frameId, highlighted)
      : {
          background: highlighted
            ? 'linear-gradient(145deg, #fff1c2 0%, #d49d46 52%, #7d531d 100%)'
            : `linear-gradient(145deg, ${portrait.accent}cc 0%, rgba(212, 164, 90, 0.45) 58%, rgba(26, 18, 44, 0.9) 100%)`,
          boxShadow: highlighted
            ? '0 0 16px rgba(255, 217, 138, 0.34), 0 3px 8px rgba(6, 3, 18, 0.65)'
            : '0 2px 6px rgba(6, 3, 18, 0.55)',
        };

  return (
    <div
      className={`${SIZE_CLASSES[size]} rounded-full shrink-0 relative p-[2.5px] ${className}`}
      style={frameStyle}
    >
      <div className="w-full h-full rounded-full overflow-hidden relative bg-[#120d26] ring-1 ring-[#120d26]/80">
        {dragonSkin ? (
          <DragonHeadAvatar skin={dragonSkin} />
        ) : (
          <img
            src={portrait.src}
            alt={portrait.name}
            className={`w-full h-full object-cover ${portrait.cropScale} select-none pointer-events-none`}
            draggable={false}
            referrerPolicy="no-referrer"
          />
        )}
        <span
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            boxShadow: 'inset 0 1px 2px rgba(255, 244, 216, 0.28), inset 0 -2px 5px rgba(8, 4, 20, 0.55)',
          }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
