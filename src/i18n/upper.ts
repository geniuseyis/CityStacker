import type { Lang } from '@/state/schema';

// Türkçede i'nin büyüğü İ'dir. textTransform ve toUpperCase bunu bilmediği için
// "Kat stili" başlığı "KAT STILI" görünüyordu; i harfleri önceden çevrilir.
export const dotted = (s: string, lang: Lang) => (lang === 'tr' ? s.replace(/i/g, 'İ') : s);

export const upper = (s: string, lang: Lang) => dotted(s, lang).toUpperCase();
