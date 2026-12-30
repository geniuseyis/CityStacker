import { Canvas, Group, Paint, Picture, Skia, type SkPicture } from '@shopify/react-native-skia';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import {
  STEP,
  drop,
  makeGhost,
  predictOffset,
  step,
  stepGhost,
  type GameEvent,
  type GameState,
  type Ghost,
  type RunRecord,
} from '@/engine';
import { Scene } from './scene';
import type { SkyTheme } from './themes';

type Props = {
  game: React.RefObject<GameState>;
  theme: SkyTheme;
  skin?: string;
  crane?: { color: string | null; dark: string | null };
  paused?: boolean;
  reducedMotion?: boolean;
  // ana menüdeki vitrin modu: oyunu kendi oynar
  demo?: boolean;
  // ana menü: kule bitince ya da 16 kata gelince buradan yenisi istenir. Fonksiyon
  // değişirse (başka oyun türü seçildi) sahne yumuşakça yeni şantiyeye geçer.
  site?: () => GameState;
  // sahne ekranın bu oranına sığdırılır (ana menü: üst kısım)
  fit?: number;
  fitTop?: number;
  // vinç kirişi bu y'nin altında kalır, üst göstergelerle çakışmaz
  clear?: number;
  // oyun bitince kamera uzaklaşır, zemin ekranda bu y'ye oturur
  finaleY?: number | null;
  // nişan yardımı: tahmini iniş noktasını çiz
  guide?: boolean;
  // hayalet modu: bu kayıt oyuncuyla aynı adımda yeniden oynatılır
  ghost?: RunRecord | null;
  onGhostFloors?: (floors: number) => void;
  onEvents?: (events: GameEvent[]) => void;
};

const empty = (() => {
  const r = Skia.PictureRecorder();
  r.beginRecording(Skia.XYWHRect(0, 0, 1, 1));
  return r.finishRecordingAsPicture();
})();

export function GameCanvas({
  game,
  theme,
  skin = 'classic',
  crane,
  paused,
  reducedMotion,
  demo,
  site,
  fit = 1,
  fitTop = 0,
  clear = 0,
  finaleY = null,
  guide,
  ghost,
  onGhostFloors,
  onEvents,
}: Props) {
  const { width, height } = useWindowDimensions();
  const picture = useSharedValue<SkPicture>(empty);
  // Şantiye değişirken eski sahne yenisinin üstünde durup silinir. Katman yalnızca
  // o sırada kurulur, menü boştayken fazladan çizim olmaz.
  const [old, setOld] = useState<SkPicture | null>(null);
  const oldShown = useRef(false);
  const fade = useSharedValue(0);
  useLayoutEffect(() => {
    oldShown.current = !!old;
  }, [old]);
  const scene = useRef<Scene | null>(null);
  if (!scene.current) scene.current = new Scene(theme);

  const live = useRef({
    paused,
    onEvents,
    onGhostFloors,
    width,
    height,
    demo,
    site,
    fit,
    fitTop,
    clear,
    finaleY,
    guide,
    ghost,
  });
  live.current = {
    paused,
    onEvents,
    onGhostFloors,
    width,
    height,
    demo,
    site,
    fit,
    fitTop,
    clear,
    finaleY,
    guide,
    ghost,
  };

  useEffect(() => {
    scene.current!.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    scene.current!.setSkin(skin);
  }, [skin]);

  useEffect(() => {
    scene.current!.setCrane(crane?.color ?? null, crane?.dark ?? null);
  }, [crane?.color, crane?.dark]);

  useEffect(() => {
    scene.current!.reducedMotion = !!reducedMotion;
    scene.current!.showcase = !!site;
  }, [reducedMotion, site]);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    let acc = 0;
    const bot = { wait: 0, aim: 0, mine: false, rest: 0 };
    let ghostRun: Ghost | null = null;
    let ghostRec: RunRecord | null | undefined;
    let ghostFloors = -1;
    let lastGame: GameState | null = null;
    let lastSite: Props['site'];
    let covered = false; // eski sahnenin üste konması istendi mi

    const dropOld = () => setOld(null);
    const openSite = (make: () => GameState) => {
      lastSite = make;
      const s = make();
      bot.wait = bot.rest = 0;
      // boş arsayla açılmasın, ilk katlar hazır ve düzgün gelsin
      for (let i = 0; i < 3000 && s.blocks.length < 3 && s.phase !== 'over'; i++) {
        runBot(s, bot, true);
        step(s);
      }
      s.events.length = 0;
      bot.wait = 0;
      game.current = s;
      scene.current!.reset();
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const L = live.current;
      const { phase, blocks } = game.current;
      if (L.site && (L.site !== lastSite || phase === 'over' || blocks.length >= 16)) {
        if (!lastSite || (oldShown.current && !covered)) {
          openSite(L.site); // ilk açılış ya da geçiş sürerken yeni seçim
        } else if (!covered) {
          covered = true;
          fade.value = 1;
          setOld(picture.value);
        } else if (oldShown.current) {
          covered = false;
          openSite(L.site);
          fade.value = withTiming(0, { duration: 280 }, () => scheduleOnRN(dropOld));
        }
      }
      const s = game.current;
      if (!last) last = now;
      let dt = (now - last) / 1000;
      last = now;
      if (dt > 0.1) dt = 0.1; // arka plandan dönüş
      if (L.paused) return;

      // yeni oyun başladıysa ya da kayıt değiştiyse hayalet baştan başlar
      if (s !== lastGame || (L.ghost !== ghostRec && !covered)) {
        lastGame = s;
        ghostRec = L.ghost;
        ghostRun = L.ghost ? makeGhost(L.ghost) : null;
        ghostFloors = -1;
      }

      // hareket azaltıldıysa menü kendi oynamaz: kat düz asılı durur, dokununca düşer
      const still = L.site && scene.current!.reducedMotion && s.phase === 'swinging' && Math.abs(s.theta) < 0.015;

      if (!still) acc += dt;
      let n = 0;
      while (acc >= STEP && n < 12) {
        if (L.demo && !(L.site && scene.current!.reducedMotion)) runBot(s, bot);
        step(s);
        if (ghostRun && !L.site) stepGhost(ghostRun);
        acc -= STEP;
        n++;
      }
      if (n === 12) acc = 0;

      // menüde hayalet kaydın hızıyla değil, kulenin hep iki kat önünde yükselir
      if (ghostRun && L.site) {
        const { s: g, rec } = ghostRun;
        for (let i = 0; i < 300 && g.blocks.length < s.blocks.length + 2; i++) {
          if (g.phase === 'over' && ghostRun.i >= rec.inputs.length) break; // kayıt bitti
          stepGhost(ghostRun);
        }
      }

      if (ghostRun && ghostRun.s.blocks.length !== ghostFloors) {
        ghostFloors = ghostRun.s.blocks.length;
        L.onGhostFloors?.(ghostFloors);
      }

      if (s.events.length) {
        const evs = s.events.splice(0);
        for (const ev of evs) {
          scene.current!.onEvent(ev);
          // oyuncu menüde kendi dokunuyorsa vitrin botu bir süre karışmaz
          if (ev.type === 'drop' && L.site) {
            if (!bot.mine) bot.rest = s.tick + 6 / STEP;
            bot.mine = false;
          }
        }
        L.onEvents?.(evs);
      }

      picture.value = scene.current!.render(
        game.current!,
        dt,
        L.width,
        L.height,
        L.height * L.fit - L.fitTop,
        L.fitTop,
        !!L.guide,
        ghostRun?.s ?? null,
        L.clear,
        L.finaleY
      );
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [game, picture, fade]);

  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Picture picture={picture} />
      {old && (
        <Group layer={<Paint opacity={fade} />}>
          <Picture picture={old} />
        </Group>
      )}
    </Canvas>
  );
}

// vitrin botu: çoğunlukla iyi, arada kusursuz bırakır
function runBot(s: GameState, bot: { wait: number; aim: number; mine: boolean; rest: number }, exact = false) {
  if (s.tick < bot.rest) return;
  if (s.phase !== 'swinging' || !s.cur) {
    bot.wait = 0;
    return;
  }
  if (bot.wait === 0) {
    bot.wait = s.tick + 60 + Math.floor(Math.random() * 80);
    bot.aim = exact || Math.random() < 0.55 ? 2 : 5 + Math.random() * 9;
  }
  if (s.tick < bot.wait) return;
  // fizikle nereye ineceğini tahmin edip bırakır
  const d = predictOffset(s);
  if (d !== null && Math.abs(d) < bot.aim) {
    drop(s);
    bot.mine = true;
    bot.wait = 0;
  }
}
