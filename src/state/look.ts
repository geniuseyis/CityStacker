import { THEMES, getTheme, isUnlocked, type SkyTheme } from '@/render/themes';
import { CRANES, SKINS, craneByKey, isOwned, skinByKey, type CraneColor } from './cosmetics';
import { isProActive, type Progress, type Settings } from './schema';

export type Look = { theme: SkyTheme; skin: string; crane: CraneColor };

// Ayarda yazan görünüm, hâlâ hakkı varsa kullanılır. Pro biterse ya da kayıt elle
// değiştirilirse ücretli görünüm açık kalmaz, varsayılana döner.
export function allowedLook(s: Settings, p: Progress, now = Date.now()): Look {
  const pro = isProActive(p.pro, now);
  const theme = getTheme(s.theme);
  const skin = skinByKey(s.skin);
  const crane = craneByKey(s.crane);
  return {
    theme: pro || isUnlocked(theme, p.bestFloors) ? theme : THEMES[0],
    skin: (isOwned(skin, p.owned, pro, p.starter) ? skin : SKINS[0]).key,
    crane: isOwned(crane, p.owned, pro, p.starter) ? crane : CRANES[0],
  };
}
