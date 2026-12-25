import cloudKirinImg from '../assets/images/portrait_cloud_kirin_1797931797215.jpg';
import eclipseSageImg from '../assets/images/portrait_eclipse_sage_1797931800083.jpg';
import jadeSpiritImg from '../assets/images/portrait_jade_spirit_1797931797433.jpg';
import lotusFoxImg from '../assets/images/portrait_lotus_fox_1797931798042.jpg';
import moonPhoenixImg from '../assets/images/portrait_moon_owl_1797931799450.jpg';
import vermilionDragonImg from '../assets/images/portrait_vermilion_dragon_1797931797525.jpg';
import { DRAGON_SKINS, DragonSkin, DragonSkinId } from './types';

export type LegacyPortraitId =
  | 'vermilion_dragon'
  | 'jade_spirit'
  | 'lotus_fox'
  | 'moon_phoenix'
  | 'cloud_kirin'
  | 'eclipse_sage';

export type SkinPortraitId = `skin_${DragonSkinId}`;

export type PortraitId = LegacyPortraitId | SkinPortraitId;

export interface PlayerPortrait {
  id: PortraitId;
  name: string;
  src: string;
  accent: string;
  cropScale: string;
  skinId?: DragonSkinId;
}

export const SKIN_PORTRAIT_PREFIX = 'skin_';

export const PLAYER_PORTRAITS: readonly PlayerPortrait[] = [
  {
    id: 'vermilion_dragon',
    name: 'Vermilion Dragon',
    src: vermilionDragonImg,
    accent: '#e04f44',
    cropScale: 'scale-[1.16]',
  },
  {
    id: 'jade_spirit',
    name: 'Jade River Spirit',
    src: jadeSpiritImg,
    accent: '#6ee7d8',
    cropScale: 'scale-[1.14]',
  },
  {
    id: 'lotus_fox',
    name: 'Sakura Kitsune',
    src: lotusFoxImg,
    accent: '#ff8fb3',
    cropScale: 'scale-105',
  },
  {
    id: 'moon_phoenix',
    name: 'Lantern Phoenix',
    src: moonPhoenixImg,
    accent: '#ffd166',
    cropScale: 'scale-[1.16]',
  },
  {
    id: 'cloud_kirin',
    name: 'Imperial Kirin',
    src: cloudKirinImg,
    accent: '#8cd8cf',
    cropScale: 'scale-105',
  },
  {
    id: 'eclipse_sage',
    name: 'Eclipse Sage',
    src: eclipseSageImg,
    accent: '#b48aff',
    cropScale: 'scale-[1.12]',
  },
];

const SKIN_BY_ID = new Map<string, DragonSkin>(DRAGON_SKINS.map((skin) => [skin.id, skin]));

export const DEFAULT_PORTRAIT_ID: PortraitId = 'skin_vermilion';

export function toSkinPortraitId(skinId: DragonSkinId): SkinPortraitId {
  return `skin_${skinId}`;
}

export function getSkinIdFromPortrait(id: string | null | undefined): DragonSkinId | null {
  if (typeof id !== 'string' || !id.startsWith(SKIN_PORTRAIT_PREFIX)) return null;
  const candidate = id.slice(SKIN_PORTRAIT_PREFIX.length);
  return SKIN_BY_ID.has(candidate) ? (candidate as DragonSkinId) : null;
}

export function isSkinPortraitId(id: string | null | undefined): id is SkinPortraitId {
  return getSkinIdFromPortrait(id) !== null;
}

export function getDragonSkinForPortrait(id: string | null | undefined): DragonSkin | null {
  const skinId = getSkinIdFromPortrait(id);
  return skinId ? (SKIN_BY_ID.get(skinId) ?? null) : null;
}

export function isValidPortraitId(value: string | null | undefined): value is PortraitId {
  if (typeof value !== 'string') return false;
  if (getSkinIdFromPortrait(value) !== null) return true;
  return PLAYER_PORTRAITS.some((p) => p.id === value);
}

export function getPortraitById(id: PortraitId | string | null | undefined): PlayerPortrait {
  const skin = getDragonSkinForPortrait(id);
  if (skin) {
    return {
      id: toSkinPortraitId(skin.id),
      name: skin.name,
      src: '',
      accent: skin.crest,
      cropScale: '',
      skinId: skin.id,
    };
  }
  const legacy = PLAYER_PORTRAITS.find((p) => p.id === id);
  if (legacy) return legacy;
  const fallbackSkin = DRAGON_SKINS[0];
  return {
    id: toSkinPortraitId(fallbackSkin.id),
    name: fallbackSkin.name,
    src: '',
    accent: fallbackSkin.crest,
    cropScale: '',
    skinId: fallbackSkin.id,
  };
}
