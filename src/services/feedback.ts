import * as Haptics from 'expo-haptics';
import type { GameEvent } from '@/engine';
import { getSettings } from '@/state/store';
import { playSfx } from './sound';

const swallow = (p: Promise<unknown>) => p.catch(() => {});

export function tapFeedback() {
  playSfx('click');
  if (getSettings().haptics) swallow(Haptics.selectionAsync());
}

// alttaki barda sürüklenen kapsül yeni bir sekmeye oturdu
export function notchFeedback() {
  if (getSettings().haptics) swallow(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
}

// vinç katı bıraktı
export function dropFeedback() {
  playSfx('drop');
  if (getSettings().haptics) swallow(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

// ödül toplanınca ya da mağazadan yeni bir şey alınınca
export function rewardFeedback() {
  playSfx('perfect');
  if (getSettings().haptics) swallow(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

// oyun olaylarına ses + titreşim
export function gameFeedback(ev: GameEvent) {
  const h = getSettings().haptics;
  switch (ev.type) {
    case 'drop':
      dropFeedback();
      break;
    case 'land':
      if (ev.grade === 'perfect') {
        playSfx('perfect');
        if (h) swallow(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
      } else {
        playSfx('place');
        if (h)
          swallow(
            Haptics.impactAsync(
              ev.grade === 'good' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Rigid
            )
          );
      }
      break;
    case 'miss':
      playSfx('crash');
      if (h) swallow(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
      break;
    case 'knock':
      if (h) swallow(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
      break;
    case 'over':
      if (h) swallow(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
      break;
    default:
      break;
  }
}
