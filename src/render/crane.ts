import { PaintStyle, Skia, type SkCanvas } from '@shopify/react-native-skia';
import { R, paint } from './draw';

// Küçük sahnelerin vinci (günlük, mağaza, ayarlar). Oyunun kendi vinci scene.ts'te.

const BEAM_Y = 13;
const BEAM_H = 11;
export const TROLLEY_Y = BEAM_Y + BEAM_H + 6; // ipin asıldığı nokta

export function drawBeam(c: SkCanvas, width: number, main: string) {
  const st = paint(main);
  st.setStyle(PaintStyle.Stroke);
  st.setStrokeWidth(2.2);
  c.drawLine(0, BEAM_Y, width, BEAM_Y, st);
  c.drawLine(0, BEAM_Y + BEAM_H, width, BEAM_Y + BEAM_H, st);
  st.setStrokeWidth(1.2);
  for (let x = 0; x < width; x += 12) {
    c.drawLine(x, BEAM_Y + BEAM_H, x + 6, BEAM_Y, st);
    c.drawLine(x + 6, BEAM_Y, x + 12, BEAM_Y + BEAM_H, st);
  }
}

export function drawTrolley(c: SkCanvas, x: number, dark: string) {
  c.drawRRect(Skia.RRectXY(R(x - 12, BEAM_Y + BEAM_H - 2, 24, 9), 2.5, 2.5), paint(dark));
}

const HOOK = 13; // kanca, asılı katın üst kenarından bu kadar yukarıda

const cablePaint = (cable: string) => {
  const st = paint(cable);
  st.setStyle(PaintStyle.Stroke);
  st.setStrokeWidth(1.3);
  return st;
};

// ip ve kanca; top: asılı katın üst kenarı
export function drawRope(c: SkCanvas, x: number, top: number, main: string, cable: string) {
  c.drawLine(x, 0, x, top - HOOK, cablePaint(cable));
  drawHook(c, x, top, main);
}

export function drawHook(c: SkCanvas, x: number, top: number, main: string) {
  c.drawRRect(Skia.RRectXY(R(x - 5, top - HOOK - 3, 10, 8), 2, 2), paint(main));
}

// kancadan katın iki köşesine inen sapanlar
export function drawSlings(c: SkCanvas, x: number, top: number, size: number, cable: string) {
  const half = size / 2 - Math.min(6, size * 0.15);
  const st = cablePaint(cable);
  c.drawLine(x, top - HOOK + 5, x - half, top, st);
  c.drawLine(x, top - HOOK + 5, x + half, top, st);
}
