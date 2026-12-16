import React, { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { useFonts } from 'expo-font';
import {
  Fraunces_400Regular,
  Fraunces_400Regular_Italic,
  Fraunces_500Medium,
  Fraunces_600SemiBold,
} from '@expo-google-fonts/fraunces';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { NightFireflies, SoundBars, TouchRipple, WishSparkleBurst } from './src/Atmosphere';
import { BirdsCanvas, type BirdsCanvasHandle } from './src/BirdsCanvas';
import {
  addNote,
  clearReleased,
  deleteNote,
  fulfillWish,
  getNoteVessel,
  getNoteVesselId,
  getPref,
  getRandomKeep,
  getStats,
  listActive,
  releaseWorry,
  restoreNote,
  setPref,
  togglePin,
  unreleaseNote,
  updateNote,
  updateNoteVessel,
  type Note,
  type Stats,
} from './src/db';
import { ComposeModal, JournalModal, NoteModal } from './src/Modals';
import { soundscape } from './src/sound';
import {
  COVE_BG,
  KINDS,
  MOODS,
  MOOD_ORDER,
  RELEASE_WHISPERS,
  USE_NATIVE,
  VESSELS,
  colors,
  fonts,
  normalizeSkyMood,
  webStyle,
  type NoteKind,
  type SkyMood,
  type VesselId,
} from './src/theme';
import { WaterCanvas, type GlowPoint, type WaterCanvasHandle } from './src/WaterCanvas';

const EMPTY_STATS: Stats = {
  active: 0,
  total: 0,
  wishes: 0,
  joys: 0,
  worries: 0,
  fulfilled: 0,
  released: 0,
};

const webGlassBlur = webStyle({
  backdropFilter: 'blur(14px) saturate(1.28)',
  WebkitBackdropFilter: 'blur(14px) saturate(1.28)',
});

const webReflectionMask = webStyle({
  maskImage:
    'linear-gradient(to bottom, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.34) 48%, rgba(0,0,0,0.08) 82%, rgba(0,0,0,0) 100%)',
  WebkitMaskImage:
    'linear-gradient(to bottom, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.34) 48%, rgba(0,0,0,0.08) 82%, rgba(0,0,0,0) 100%)',
  filter: 'url(#pb-water-reflect) blur(0.45px)',
});

const webGlowReflectionMask = webStyle({
  maskImage:
    'linear-gradient(to bottom, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.44) 52%, rgba(0,0,0,0.12) 84%, rgba(0,0,0,0) 100%)',
  WebkitMaskImage:
    'linear-gradient(to bottom, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.44) 52%, rgba(0,0,0,0.12) 84%, rgba(0,0,0,0) 100%)',
  filter: 'url(#pb-water-reflect) blur(0.5px) brightness(1.16)',
});

const webCtaGrad = webStyle({
  backgroundImage: 'linear-gradient(180deg, #E37751 0%, #CE5B38 100%)',
});

const webCursorPointer = webStyle({ cursor: 'pointer', touchAction: 'manipulation' });
const webNoOutline = webStyle({ outline: 'none', outlineStyle: 'none', outlineWidth: 0 });
const webWillTransform = webStyle({ willChange: 'transform' });
const webWillMotion = webStyle({ willChange: 'transform, opacity' });
const webMoodText = webStyle({ transition: 'color 0.65s ease, text-shadow 0.65s ease' });
const webGlassTransition = webStyle({
  transition:
    'background-color 0.42s ease, border-color 0.35s ease, box-shadow 0.3s ease, filter 0.2s ease, transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease',
});

function MoodIcon({ mood, color, size = 16 }: { mood: SkyMood; color: string; size?: number }) {
  if (mood === 'morning') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 16 A4 4 0 1 0 12 8 A4 4 0 0 0 12 16 Z M12 3 V5 M12 19 V21 M3 12 H5 M19 12 H21 M5.6 5.6 L7.1 7.1 M16.9 16.9 L18.4 18.4 M18.4 5.6 L16.9 7.1 M7.1 16.9 L5.6 18.4"
          stroke={color}
          strokeWidth={1.85}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
  if (mood === 'golden') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M3 17 H21 M7 17 A5 5 0 0 1 17 17 M12 5 V8 M6 9 L8 11 M18 9 L16 11"
          stroke={color}
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M16 4.5 A7.5 7.5 0 1 0 19.5 16.2 A6 6 0 1 1 16 4.5 Z"
        stroke={color}
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function SpeakerIcon({ muted, color, size = 16 }: { muted: boolean; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={
          muted
            ? 'M4 9.5 H8 L13 5.5 V18.5 L8 14.5 H4 Z M16.5 9.5 L20.5 13.5 M20.5 9.5 L16.5 13.5'
            : 'M4 9.5 H8 L13 5.5 V18.5 L8 14.5 H4 Z M16.2 9 A4.2 4.2 0 0 1 16.2 15 M18.8 6.5 A7.8 7.8 0 0 1 18.8 17.5'
        }
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

interface PlacedSlot {
  left: number;
  top: number;
  width: number;
  height: number;
  maxVisibleH: number;
  baseSprite: number;
  tagMaxW: number;
  depthScale: number;
  bobAmp: number;
  driftAmp: number;
  delay: number;
  zIndex: number;
}

interface LagoonLayout {
  isWide: boolean;
  isShort: boolean;
  bgLeft: number;
  bgTop: number;
  bgW: number;
  bgH: number;
  horizonY: number;
  waterTop: number;
  waterBottom: number;
  slots: PlacedSlot[];
}

/**
 * Computes the exact cover-cropped cove frame and strictly non-overlapping,
 * depth-staggered cells inside the visible lagoon for any viewport size.
 */
function computeLagoonLayout(count: number, viewW: number, viewH: number): LagoonLayout {
  const safeW = Math.max(280, viewW);
  const safeH = Math.max(300, viewH);
  const viewAspect = safeW / safeH;
  const isWide = viewAspect > 1.02;
  const isShort = safeH < 540;
  const bg = isWide ? COVE_BG.wide : COVE_BG.tall;

  // Exact pixel-locked cover crop (no bleed, no background motion, zero screen shift)
  const lift = isWide && safeH < 640 ? 1 + ((640 - safeH) / 640) * 0.44 : 1;
  const targetH = safeH * Math.min(1.22, lift);
  let bgW: number;
  let bgH: number;
  if (safeW / targetH > bg.aspect) {
    bgW = safeW;
    bgH = safeW / bg.aspect;
  } else {
    bgH = targetH;
    bgW = targetH * bg.aspect;
  }
  const bgLeft = (safeW - bgW) / 2;
  const bgTop = lift > 1 ? Math.max(safeH - bgH, (safeH - bgH) * 0.86) : (safeH - bgH) / 2;
  const horizonY = bgTop + bgH * bg.horizon;

  const headerReserve = isShort ? 58 : isWide ? 80 : 74;
  const dockReserve = isShort ? 62 : 86;
  const waterTop = Math.max(headerReserve + 8, horizonY - (isWide ? 4 : 0));
  const waterBottom = Math.max(waterTop + 92, safeH - dockReserve - 10);
  const waterH = waterBottom - waterTop;

  const padX = Math.max(12, Math.min(36, safeW * 0.028));
  const waterW = Math.max(220, safeW - padX * 2);

  const slots: PlacedSlot[] = [];
  if (count <= 0) {
    return { isWide, isShort, bgLeft, bgTop, bgW, bgH, horizonY, waterTop, waterBottom, slots };
  }

  const n = Math.min(count, 6);
  const waterRatio = waterW / Math.max(1, waterH);
  let rowCounts: number[];
  if (n === 1) {
    rowCounts = [1];
  } else if (waterRatio >= 1.95) {
    const canTwoRows = waterH >= 152;
    if (n === 2) rowCounts = [2];
    else if (n === 3) rowCounts = canTwoRows && waterH >= 200 ? [2, 1] : [3];
    else if (n === 4) rowCounts = canTwoRows ? [2, 2] : [4];
    else if (n === 5) rowCounts = canTwoRows ? [2, 3] : [5];
    else rowCounts = canTwoRows ? [3, 3] : [6];
  } else if (n === 2) {
    rowCounts = [1, 1];
  } else if (n === 3) {
    rowCounts = [2, 1];
  } else if (n === 4) {
    rowCounts = [2, 2];
  } else if (n === 5) {
    rowCounts = waterW >= 500 && waterH < 270 ? [2, 3] : [2, 2, 1];
  } else {
    rowCounts = waterW >= 500 && waterH < 300 ? [3, 3] : [2, 2, 2];
  }

  const numRows = rowCounts.length;
  const rowGapY = numRows > 1 ? Math.max(10, Math.min(20, waterH * 0.045)) : 0;
  const colGapX = Math.max(12, Math.min(26, waterW * 0.028));
  const tagH = isShort ? 23 : 27;
  const tagGap = isShort ? 6 : 16;
  const bobAmp = isShort ? 2.1 : 3.4;
  // Subtle lateral drift inside colGapX/2 so floats feel calm and never touch
  const driftAmp = Math.max(1.5, Math.min(isShort ? 2.2 : 3.8, colGapX * 0.22));

  const rowWeights = rowCounts.map((_, r) =>
    numRows === 1 ? 1 : 0.94 + (0.12 * r) / (numRows - 1)
  );
  const totalWeight = rowWeights.reduce((a, b) => a + b, 0);
  const usableH = waterH - rowGapY * (numRows - 1);

  const delays = [0, 920, 1840, 480, 1420, 2320];
  let cursorY = waterTop;
  let idx = 0;

  for (let r = 0; r < numRows; r++) {
    const cols = rowCounts[r];
    const rowH = (usableH * rowWeights[r]) / totalWeight;
    const depthScale = numRows === 1 ? 1 : 0.88 + (0.15 * r) / (numRows - 1);

    const isBrick = isWide && numRows === 2 && rowCounts[0] === rowCounts[1] && cols >= 2;
    const staggerX = isBrick
      ? Math.min(cols === 2 ? 64 : 36, waterW * (cols === 2 ? 0.065 : 0.036))
      : 0;
    const usableRowW = Math.max(cols * 76, waterW - staggerX * 2);
    const maxRowSpan =
      isWide && cols <= 2 ? Math.min(usableRowW, safeW * (r === 0 ? 0.62 : 0.78)) : usableRowW;
    const rowShift = isBrick ? (r === 0 ? -staggerX : staggerX) : 0;
    const rowLeft = padX + (waterW - maxRowSpan) / 2 + rowShift;
    const cellW = (maxRowSpan - colGapX * (cols - 1)) / cols;

    const maxVisibleH = Math.max(28, rowH - tagH - tagGap - bobAmp * 2 - 4);
    const maxBase = isWide ? 114 : 96;
    const baseSprite = Math.max(36, Math.min(maxBase * depthScale, cellW * 0.84, maxVisibleH * 1.06));
    const tagMaxW = Math.max(68, Math.min(isShort ? 152 : 196, Math.floor(cellW - 2)));

    for (let c = 0; c < cols; c++) {
      const left = rowLeft + c * (cellW + colGapX);
      const portraitNudge = !isWide && cols === 2 ? (c === 1 ? 3 : -2) : 0;
      slots.push({
        left,
        top: cursorY + portraitNudge,
        width: cellW,
        height: rowH - Math.abs(portraitNudge),
        maxVisibleH: Math.max(26, maxVisibleH - Math.abs(portraitNudge)),
        baseSprite,
        tagMaxW,
        depthScale,
        bobAmp,
        driftAmp,
        delay: delays[idx % delays.length],
        zIndex: 10 + r * 10 + c,
      });
      idx++;
    }
    cursorY += rowH + rowGapY;
  }

  return { isWide, isShort, bgLeft, bgTop, bgW, bgH, horizonY, waterTop, waterBottom, slots };
}

/* ── Floating keepsake with 3-axis buoyancy & mirrored water reflection ── */

interface FloatingNoteProps {
  note: Note;
  index: number;
  slot: PlacedSlot;
  viewKey: string;
  horizonX: number;
  horizonY: number;
  isShort: boolean;
  mood: SkyMood;
  isReleasing: boolean;
  freshToken: number;
  burstToken: number;
  onPress: (note: Note) => void;
  onRipple?: (x: number, y: number, strength?: number) => void;
  onReleaseDone: (id: number) => void;
}

interface FloatingNoteHandle {
  rock: (dir: number, strength: number) => void;
}

const REFLECT_SCALE = 0.52;

const FloatingNote = memo(
  forwardRef<FloatingNoteHandle, FloatingNoteProps>(function FloatingNote(
  {
    note,
    index,
    slot,
    viewKey,
    horizonX,
    horizonY,
    isShort,
    mood,
    isReleasing,
    freshToken,
    burstToken,
    onPress,
    onRipple,
    onReleaseDone,
  },
  ref
) {
  // JS-driven smooth slot-to-slot glide (snaps on mount or viewport resize)
  const posX = useRef(new Animated.Value(slot.left)).current;
  const posY = useRef(new Animated.Value(slot.top)).current;
  const lastViewKey = useRef(viewKey);
  const mountedRef = useRef(false);

  // Native-driven buoyancy, drop-in, interaction & release animations
  const enter = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;
  const sway = useRef(new Animated.Value(0)).current;
  const dropY = useRef(new Animated.Value(0)).current;
  const squashX = useRef(new Animated.Value(1)).current;
  const squashY = useRef(new Animated.Value(1)).current;
  const interact = useRef(new Animated.Value(0)).current; // -1 pressed dip, 0 idle, +1 hover lift
  const sail = useRef(new Animated.Value(0)).current;
  const rockTilt = useRef(new Animated.Value(0)).current; // -1..+1 damped tilt from nearby ripples
  const rockDip = useRef(new Animated.Value(0)).current;
  const rockAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const [hovered, setHovered] = useState(false);

  useImperativeHandle(
    ref,
    () => ({
      rock: (dir: number, strength: number) => {
        const amp = Math.max(0.12, Math.min(1, strength));
        const sign = dir >= 0 ? 1 : -1;
        rockAnimRef.current?.stop();
        rockAnimRef.current = Animated.parallel([
          Animated.sequence([
            Animated.timing(rockTilt, {
              toValue: sign * amp,
              duration: 185,
              easing: Easing.out(Easing.quad),
              useNativeDriver: USE_NATIVE,
            }),
            Animated.timing(rockTilt, {
              toValue: -sign * amp * 0.45,
              duration: 280,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: USE_NATIVE,
            }),
            Animated.timing(rockTilt, {
              toValue: 0,
              duration: 390,
              easing: Easing.out(Easing.sin),
              useNativeDriver: USE_NATIVE,
            }),
          ]),
          Animated.sequence([
            Animated.timing(rockDip, {
              toValue: amp * 2.8,
              duration: 170,
              easing: Easing.out(Easing.quad),
              useNativeDriver: USE_NATIVE,
            }),
            Animated.spring(rockDip, {
              toValue: 0,
              speed: 10,
              bounciness: 7,
              useNativeDriver: USE_NATIVE,
            }),
          ]),
        ]);
        rockAnimRef.current.start();
      },
    }),
    [rockTilt, rockDip]
  );

  const onDoneRef = useRef(onReleaseDone);
  onDoneRef.current = onReleaseDone;

  // Prime-ratio wave periods per note id so keepsakes drift organically out of sync
  const seed = note.id % 7;
  const bobMs = 2300 + seed * 140;
  const driftMs = 4600 + ((seed * 3) % 7) * 310;
  const swayMs = 3300 + ((seed * 5) % 7) * 210;

  // Gentle staggered entrance on first appear
  useEffect(() => {
    Animated.parallel([
      Animated.timing(enter, {
        toValue: 1,
        duration: 520,
        delay: Math.min(index, 5) * 65,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
  }, [enter, index]);

  // Smooth GPU-accelerated slot-to-slot glide (snaps to crisp integers on mount or viewport resize)
  const targetX = Math.round(slot.left);
  const targetY = Math.round(slot.top);
  useEffect(() => {
    if (!mountedRef.current || lastViewKey.current !== viewKey) {
      mountedRef.current = true;
      lastViewKey.current = viewKey;
      posX.stopAnimation();
      posY.stopAnimation();
      posX.setValue(targetX);
      posY.setValue(targetY);
      return;
    }
    Animated.parallel([
      Animated.timing(posX, {
        toValue: targetX,
        duration: 520,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: USE_NATIVE,
      }),
      Animated.timing(posY, {
        toValue: targetY,
        duration: 520,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
  }, [targetX, targetY, viewKey, posX, posY]);

  // Continuous 3-axis buoyancy starting mid-phase (zero frozen pauses between wave cycles)
  const initPhaseRef = useRef((slot.delay % 2800) / 2800);
  useEffect(() => {
    let alive = true;
    const running: Animated.CompositeAnimation[] = [];
    const startWave = (val: Animated.Value, ms: number, phase: number) => {
      const p = 0.08 + (phase % 1) * 0.84;
      val.setValue(p);
      const intro = Animated.timing(val, {
        toValue: 1,
        duration: Math.max(160, Math.round(ms * (1 - p))),
        easing: Easing.out(Easing.sin),
        useNativeDriver: USE_NATIVE,
      });
      running.push(intro);
      intro.start(({ finished }) => {
        if (!finished || !alive) return;
        const loop = Animated.loop(
          Animated.sequence([
            Animated.timing(val, {
              toValue: 0,
              duration: ms,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: USE_NATIVE,
            }),
            Animated.timing(val, {
              toValue: 1,
              duration: ms,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: USE_NATIVE,
            }),
          ])
        );
        running.push(loop);
        loop.start();
      });
    };

    const base = initPhaseRef.current;
    startWave(bob, bobMs, base);
    startWave(drift, driftMs, base + 0.37);
    startWave(sway, swayMs, base + 0.69);
    return () => {
      alive = false;
      running.forEach((a) => a.stop());
    };
  }, [bob, drift, sway, bobMs, driftMs, swayMs]);

  // Buoyant plop when newly added or float-swapped
  const lastFresh = useRef(0);
  useEffect(() => {
    if (freshToken <= 0 || freshToken === lastFresh.current) return;
    lastFresh.current = freshToken;
    dropY.setValue(-18);
    squashX.setValue(0.9);
    squashY.setValue(1.1);

    Animated.parallel([
      Animated.sequence([
        Animated.timing(dropY, {
          toValue: 4,
          duration: 190,
          easing: Easing.in(Easing.quad),
          useNativeDriver: USE_NATIVE,
        }),
        Animated.spring(dropY, {
          toValue: 0,
          speed: 14,
          bounciness: 10,
          useNativeDriver: USE_NATIVE,
        }),
      ]),
      Animated.sequence([
        Animated.delay(165),
        Animated.parallel([
          Animated.timing(squashX, { toValue: 1.09, duration: 100, useNativeDriver: USE_NATIVE }),
          Animated.timing(squashY, { toValue: 0.92, duration: 100, useNativeDriver: USE_NATIVE }),
        ]),
        Animated.parallel([
          Animated.spring(squashX, { toValue: 1, speed: 16, bounciness: 9, useNativeDriver: USE_NATIVE }),
          Animated.spring(squashY, { toValue: 1, speed: 16, bounciness: 9, useNativeDriver: USE_NATIVE }),
        ]),
      ]),
    ]).start();
  }, [freshToken, dropY, squashX, squashY]);

  // Curved S-wave horizon drift when releasing a worry
  useEffect(() => {
    if (!isReleasing) {
      sail.setValue(0);
      return;
    }
    const anim = Animated.timing(sail, {
      toValue: 1,
      duration: 1650,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    });
    anim.start(({ finished }) => {
      if (finished) onDoneRef.current(note.id);
    });
    return () => anim.stop();
  }, [isReleasing, sail, note.id]);

  const springInteract = (toValue: number) => {
    Animated.spring(interact, {
      toValue,
      damping: 18,
      stiffness: 260,
      mass: 0.85,
      useNativeDriver: USE_NATIVE,
    }).start();
  };

  const meta = KINDS[note.kind] ?? KINDS.wish;
  const vessel = getNoteVessel(note);
  const moodMeta = MOODS[mood];
  const isDark = !moodMeta.darkText;
  const isNight = mood === 'night';
  const isGolden = mood === 'golden';
  const isFulfilled = note.kind === 'wish' && note.fulfilled_at !== null;
  const isPinned = Boolean(note.pinned);
  const isLuminous = Boolean(vessel.glows) || isFulfilled;
  const spriteFilter = isLuminous ? moodMeta.luminousFilter : moodMeta.spriteFilter;
  const dotColor = isFulfilled
    ? '#F5B547'
    : isNight && note.kind === 'worry'
      ? '#7FA4E0'
      : isNight && note.kind === 'wish'
        ? '#55B5C9'
        : meta.color;

  const contentH = Math.max(0.35, 1 - vessel.topPad - vessel.bottomPad);
  const spriteSize = Math.max(
    32,
    Math.min(slot.maxVisibleH / contentH, slot.baseSprite * vessel.boost, slot.width * 0.9)
  );
  const visibleH = spriteSize * contentH;
  const stageH = visibleH + slot.bobAmp * 2;
  const reflectH = visibleH * REFLECT_SCALE;
  const shadowW = spriteSize * vessel.baseW * 1.15;
  const shadowH = Math.max(10, visibleH * 0.23);
  const cx = slot.left + slot.width / 2;
  const cy = slot.top + slot.height / 2;
  const waterlineY = slot.top + slot.height - (isShort ? 29 : 43) - slot.bobAmp;
  const curveSign = cx < horizonX ? -1 : 1;
  const dx = horizonX - cx;
  const dy = horizonY - cy;

  const fadeEnd = Math.min(100, Math.round((1 - vessel.bottomPad) * 1000) / 10);
  const fadeStart = Math.max(0, Math.round((fadeEnd - 2.6) * 10) / 10);
  const webWaterlineMask = webStyle({
    maskImage: `linear-gradient(to bottom, #000 0%, #000 ${fadeStart}%, rgba(0,0,0,0.58) ${fadeEnd}%, rgba(0,0,0,0) 100%)`,
    WebkitMaskImage: `linear-gradient(to bottom, #000 0%, #000 ${fadeStart}%, rgba(0,0,0,0.58) ${fadeEnd}%, rgba(0,0,0,0) 100%)`,
  });

  const heaveY = bob.interpolate({
    inputRange: [0, 1],
    outputRange: [-slot.bobAmp, slot.bobAmp],
  });
  const reflectHeaveY = bob.interpolate({
    inputRange: [0, 1],
    outputRange: [-slot.bobAmp, slot.bobAmp],
  });
  const currentX = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [-slot.driftAmp, slot.driftAmp],
  });
  const tiltDeg = sway.interpolate({
    inputRange: [0, 1],
    outputRange: ['-2.5deg', '2.5deg'],
  });
  const reflectSkew = sway.interpolate({
    inputRange: [0, 1],
    outputRange: ['-6deg', '6deg'],
  });

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.floatCell,
        {
          left: 0,
          top: 0,
          width: slot.width,
          height: slot.height,
          zIndex: isReleasing ? 5 : hovered ? 65 : slot.zIndex,
          transform: [{ translateX: posX }, { translateY: posY }],
        },
      ]}
    >
      <Animated.View
        pointerEvents="box-none"
        style={{
          alignItems: 'center',
          opacity: Animated.multiply(
            enter,
            sail.interpolate({ inputRange: [0, 0.72, 1], outputRange: [1, 0.72, 0] })
          ),
          transform: [
            {
              translateX: Animated.add(
                currentX,
                sail.interpolate({
                  inputRange: [0, 0.35, 0.7, 1],
                  outputRange: [0, dx * 0.28 + curveSign * 28, dx * 0.72 - curveSign * 14, dx],
                })
              ),
            },
            {
              translateY: Animated.add(
                enter.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }),
                sail.interpolate({ inputRange: [0, 1], outputRange: [0, dy] })
              ),
            },
            {
              rotate: sail.interpolate({
                inputRange: [0, 0.35, 0.7, 1],
                outputRange: ['0deg', `${curveSign * -6}deg`, `${curveSign * 4}deg`, '0deg'],
              }),
            },
            { scale: sail.interpolate({ inputRange: [0, 1], outputRange: [1, 0.22] }) },
          ],
        }}
      >
        <Pressable
          testID="float-item"
          onPress={() => onPress(note)}
          onPressIn={() => {
            springInteract(-1);
            onRipple?.(cx, waterlineY, 0.56);
          }}
          onPressOut={() => springInteract(hovered ? 1 : 0)}
          onHoverIn={() => {
            setHovered(true);
            springInteract(1);
          }}
          onHoverOut={() => {
            setHovered(false);
            springInteract(0);
          }}
          disabled={isReleasing}
          style={[styles.floatBtn, webCursorPointer, webNoOutline]}
          accessibilityRole="button"
          accessibilityLabel={`${note.title}, ${meta.label} (${vessel.label})`}
        >
          {/* Soft mirrored water reflection directly beneath the waterline (non-layout-affecting) */}
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                top: slot.bobAmp + visibleH - 5.5,
                width: spriteSize + 28,
                height: reflectH + 10,
                alignItems: 'center',
                overflow: 'hidden',
                zIndex: 0,
                opacity: bob.interpolate({
                  inputRange: [0, 1],
                  outputRange: [
                    Platform.OS === 'web' ? (isNight ? 0.64 : 0.72) : 0.24,
                    Platform.OS === 'web' ? (isNight ? 0.82 : 0.9) : 0.34,
                  ],
                }),
              },
              isLuminous ? webGlowReflectionMask : webReflectionMask,
            ]}
          >
            <Animated.View
              style={{
                width: spriteSize,
                height: visibleH,
                overflow: 'hidden',
                transform: [
                  { translateY: -visibleH * ((1 - REFLECT_SCALE) / 2) },
                  { translateY: reflectHeaveY },
                  { scaleY: -REFLECT_SCALE },
                  { skewX: reflectSkew },
                ],
              }}
            >
              <Image
                source={vessel.sprite}
                resizeMode="contain"
                style={[
                  {
                    position: 'absolute',
                    top: -spriteSize * vessel.topPad,
                    width: spriteSize,
                    height: spriteSize,
                  },
                  webStyle({
                    filter: spriteFilter,
                    transition: 'filter 0.9s cubic-bezier(0.4, 0, 0.2, 1)',
                  }),
                ]}
              />
            </Animated.View>
          </Animated.View>

          <View style={{ width: spriteSize, height: stageH, alignItems: 'center', zIndex: 1 }}>
            <WishSparkleBurst trigger={burstToken} />

            {/* Soft feathered waterline contact shadow synced to buoyancy dip (warm only for luminous floats) */}
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                bottom: slot.bobAmp - shadowH * 0.82,
                opacity: bob.interpolate({ inputRange: [0, 1], outputRange: [0.74, 1] }),
                transform: [
                  { scaleX: bob.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.05] }) },
                  { scaleY: bob.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.06] }) },
                ],
              }}
            >
              <Svg width={shadowW * 1.5} height={shadowH * 2} viewBox="0 0 160 56">
                <Defs>
                  <RadialGradient id={`sh_${note.id}_${vessel.id}_${mood}`} cx="50%" cy="50%" r="50%">
                    <Stop
                      offset="0%"
                      stopColor={isLuminous ? '#FFE09A' : moodMeta.shadowColor}
                      stopOpacity={isLuminous ? (isNight ? '0.68' : '0.44') : isNight ? '0.52' : '0.38'}
                    />
                    <Stop
                      offset="55%"
                      stopColor={isLuminous ? '#FFD072' : moodMeta.shadowColor}
                      stopOpacity={isLuminous ? (isNight ? '0.24' : '0.15') : '0.13'}
                    />
                    <Stop
                      offset="100%"
                      stopColor={isLuminous ? '#FFD072' : moodMeta.shadowColor}
                      stopOpacity="0"
                    />
                  </RadialGradient>
                  <RadialGradient id={`ao_${note.id}_${vessel.id}_${mood}`} cx="50%" cy="50%" r="50%">
                    <Stop offset="0%" stopColor={moodMeta.shadowColor} stopOpacity="0.58" />
                    <Stop offset="68%" stopColor={moodMeta.shadowColor} stopOpacity="0.2" />
                    <Stop offset="100%" stopColor={moodMeta.shadowColor} stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Ellipse cx={80} cy={28} rx={76} ry={24} fill={`url(#sh_${note.id}_${vessel.id}_${mood})`} />
                <Ellipse cx={80} cy={26} rx={54} ry={8.5} fill={`url(#ao_${note.id}_${vessel.id}_${mood})`} />
              </Svg>
            </Animated.View>

            {/* Bobbing, gently tilting sprite color-matched to the cove painting's lighting */}
            <Animated.Image
              source={vessel.sprite}
              resizeMode="contain"
              style={[
                {
                  position: 'absolute',
                  top: slot.bobAmp - spriteSize * vessel.topPad,
                  width: spriteSize,
                  height: spriteSize,
                  transform: [
                    { translateY: heaveY },
                    { translateY: dropY },
                    { translateY: rockDip },
                    {
                      translateY: interact.interpolate({
                        inputRange: [-1, 0, 1],
                        outputRange: [3.5, 0, -3],
                      }),
                    },
                    { rotate: tiltDeg },
                    {
                      rotate: rockTilt.interpolate({
                        inputRange: [-1, 1],
                        outputRange: ['-5.5deg', '5.5deg'],
                      }),
                    },
                    { scaleX: squashX },
                    { scaleY: squashY },
                    {
                      scale: interact.interpolate({
                        inputRange: [-1, 0, 1],
                        outputRange: [0.95, 1, 1.04],
                      }),
                    },
                  ],
                },
                webWaterlineMask,
                webWillTransform,
                webStyle({
                  filter: spriteFilter,
                  transition: 'filter 0.9s cubic-bezier(0.4, 0, 0.2, 1)',
                }),
              ]}
            />
          </View>

          {/* Subtle frosted-glass label pill tucked right below the waterline */}
          <Animated.View
            style={[
              styles.floatTag,
              webGlassBlur,
              webGlassTransition,
              isGolden && styles.floatTagGolden,
              isNight && styles.floatTagDark,
              isShort && styles.floatTagShort,
              hovered && (isNight ? styles.floatTagDarkHover : styles.floatTagHover),
              hovered && { borderColor: isNight ? `${dotColor}99` : `${dotColor}80` },
              {
                maxWidth: slot.tagMaxW,
                opacity: sail.interpolate({ inputRange: [0, 0.25, 1], outputRange: [1, 0, 0] }),
              },
            ]}
          >
            {isFulfilled ? (
              <Text style={[styles.tagStar, isShort && styles.tagStarShort]}>✦</Text>
            ) : isPinned ? (
              <Svg width={isShort ? 9 : 10} height={isShort ? 9 : 10} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M9 4 H15 L14 10 L17 13 V15 H12.8 V20.5 L12 21.5 L11.2 20.5 V15 H7 V13 L10 10 L9 4 Z"
                  fill={isNight ? '#F5B547' : colors.gold}
                  stroke={isNight ? '#F5B547' : colors.gold}
                  strokeWidth={1.2}
                  strokeLinejoin="round"
                />
              </Svg>
            ) : (
              <View
                style={[styles.tagDot, isShort && styles.tagDotShort, { backgroundColor: dotColor }]}
              />
            )}
            <Text
              style={[styles.tagText, isNight && styles.tagTextDark, isShort && styles.tagTextShort]}
              numberOfLines={1}
            >
              {note.title}
            </Text>
          </Animated.View>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
  })
);

/* ── Main sunlit cove screen ───────────────────────────────────────────── */

interface ToastState {
  message: string;
  canUndo?: boolean;
}

interface WaterTap {
  id: number;
  x: number;
  y: number;
}

function CoveScreen() {
  const { width, height } = useWindowDimensions();
  const [active, setActive] = useState<Note[]>([]);
  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [page, setPage] = useState(0);
  const [mood, setMood] = useState<SkyMood>('morning');
  const [soundOn, setSoundOn] = useState(false);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Note | null>(null);
  const [composing, setComposing] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [releasingId, setReleasingId] = useState<number | null>(null);
  const [freshEvent, setFreshEvent] = useState<{ id: number; token: number }>({ id: -1, token: 0 });
  const [burstEvent, setBurstEvent] = useState<{ id: number; token: number }>({ id: -1, token: 0 });
  const [toast, setToast] = useState<ToastState | null>(null);
  const [lastDeleted, setLastDeleted] = useState<Note | null>(null);
  const [taps, setTaps] = useState<WaterTap[]>([]);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastAnim = useRef(new Animated.Value(0)).current;
  const hudEnter = useRef(new Animated.Value(0)).current;
  const waterRef = useRef<WaterCanvasHandle | null>(null);
  const birdsRef = useRef<BirdsCanvasHandle | null>(null);
  const tapSeq = useRef(1);
  const whisperSeq = useRef(0);
  const floatRefs = useRef<Map<number, FloatingNoteHandle>>(new Map());
  const rockTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pageRef = useRef(0);
  pageRef.current = page;

  const layout = useMemo(
    () => computeLagoonLayout(active.length, width, height),
    [active.length, width, height]
  );
  const viewKey = `${Math.round(width)}x${Math.round(height)}`;
  const moodMeta = MOODS[mood];
  const isDark = !moodMeta.darkText;
  const isNight = mood === 'night';
  const isGolden = mood === 'golden';
  const isNarrow = width < 480;
  const showMoodLabel = width >= 720;
  const bgSpec = layout.isWide ? COVE_BG.wide : COVE_BG.tall;
  const pageCount = Math.max(1, Math.ceil(stats.active / 6));

  // Rippled warm candlelight reflection cast ONLY beneath genuinely luminous vessels
  const glows = useMemo<GlowPoint[]>(() => {
    const out: GlowPoint[] = [];
    const tagReserve = layout.isShort ? 31 : 46;
    active.forEach((note, idx) => {
      const slot = layout.slots[idx];
      if (!slot || releasingId === note.id) return;
      const vessel = getNoteVessel(note);
      const isLuminous = Boolean(vessel.glows) || note.fulfilled_at !== null;
      if (!isLuminous) return;
      out.push({
        x: slot.left + slot.width / 2,
        y: slot.top + slot.height - tagReserve,
        radius: slot.baseSprite * (isNight ? 1.05 : mood === 'golden' ? 0.85 : 0.7),
        strength: isNight ? 1.0 : mood === 'golden' ? 0.68 : 0.44,
      });
    });
    return out;
  }, [active, layout.slots, layout.isShort, releasingId, isNight, mood]);

  const spawnRippleAt = useCallback((x: number, y: number, strength = 0.7) => {
    if (Platform.OS === 'web') {
      waterRef.current?.spawnRipple(x, y, strength);
    }
  }, []);

  const activeRef = useRef(active);
  activeRef.current = active;
  const slotsRef = useRef(layout.slots);
  slotsRef.current = layout.slots;
  const shortRef = useRef(layout.isShort);
  shortRef.current = layout.isShort;

  const getSlotWaterline = useCallback((noteId: number): { x: number; y: number } | null => {
    const idx = activeRef.current.findIndex((n) => n.id === noteId);
    const slot = idx >= 0 ? slotsRef.current[idx] : undefined;
    if (!slot) return null;
    return {
      x: slot.left + slot.width / 2,
      y: slot.top + slot.height - (shortRef.current ? 31 : 46),
    };
  }, []);

  // Gentle HUD fade-in (cove backdrop stays strictly pixel-locked — zero screen shift)
  useEffect(() => {
    Animated.timing(hudEnter, {
      toValue: 1,
      duration: 500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    }).start();
  }, [hudEnter]);

  // Occasional whisper-soft refractive ripple from a resting keepsake on web
  // Send a gentle delayed tilt/dip wave to keepsakes near a tap or drag splash (no layout shift)
  const nudgeNearbyFloats = useCallback((x: number, y: number, strength = 0.9) => {
    const notes = activeRef.current;
    const slots = slotsRef.current;
    const tagReserve = shortRef.current ? 31 : 46;
    const maxDist = 300;
    for (let i = 0; i < notes.length; i++) {
      const s = slots[i];
      if (!s) continue;
      const fx = s.left + s.width / 2;
      const fy = s.top + s.height - tagReserve;
      const dx = fx - x;
      const dy = (fy - y) * 1.45; // foreshortened water plane
      const dist = Math.hypot(dx, dy);
      if (dist >= maxDist) continue;
      const falloff = Math.pow(1 - dist / maxDist, 1.35) * strength;
      if (falloff < 0.14) continue;
      const dir = dx === 0 ? 1 : dx > 0 ? 1 : -1;
      const noteId = notes[i].id;
      const delay = Math.min(340, Math.round(dist * 1.05));
      const t = setTimeout(() => {
        floatRefs.current.get(noteId)?.rock(dir, falloff);
      }, delay);
      rockTimersRef.current.push(t);
    }
    if (rockTimersRef.current.length > 48) {
      rockTimersRef.current = rockTimersRef.current.slice(-24);
    }
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let idx = 0;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const slots = slotsRef.current;
      if (slots.length === 0) return;
      const s = slots[idx % slots.length];
      idx++;
      waterRef.current?.spawnRipple(
        s.left + s.width / 2,
        s.top + s.height - (shortRef.current ? 31 : 46),
        0.4
      );
    }, 3400);
    return () => clearInterval(timer);
  }, []);

  // Single shared hidden SVG turbulence filter for live rippled mirrored reflections on web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (document.getElementById('pb-water-reflect')) return;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    svg.style.pointerEvents = 'none';
    svg.innerHTML =
      '<defs><filter id="pb-water-reflect" x="-16%" y="-4%" width="132%" height="112%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.014 0.20" numOctaves="1" seed="3" result="raw"/>' +
      '<feColorMatrix in="raw" type="matrix" values="1 0 0 0 0  0 0 0 0 0.5  0 0 0 0 0  0 0 0 1 0" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G"/>' +
      '</filter></defs>';
    document.body.appendChild(svg);
    document.title = 'Paperboat — Keep wishes, gather joys, float worries away';
    const style = document.createElement('style');
    style.id = 'pb-focus-style';
    style.textContent =
      'html,body,#root{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility;user-select:none;-webkit-user-select:none;}' +
      'input,textarea{user-select:text;-webkit-user-select:text;}' +
      '::-webkit-scrollbar{width:5px;height:5px;}' +
      '::-webkit-scrollbar-track{background:transparent;}' +
      '::-webkit-scrollbar-thumb{background:rgba(24,48,70,0.16);border-radius:999px;}' +
      '::-webkit-scrollbar-thumb:hover{background:rgba(24,48,70,0.28);}' +
      '[data-testid="float-item"]:focus,[data-testid="float-item"]:focus-visible{outline:none!important;}' +
      '[role="button"]:focus:not(:focus-visible),[role="tab"]:focus:not(:focus-visible){outline:none!important;}' +
      '[role="button"]:focus-visible,[role="tab"]:focus-visible,[role="radio"]:focus-visible{outline:none!important;box-shadow:0 0 0 2.5px rgba(222,141,42,0.72),0 6px 18px rgba(12,48,70,0.18)!important;}' +
      '[data-testid="float-item"]:focus-visible{box-shadow:none!important;}' +
      '[data-testid="float-item"]:focus-visible>div:last-child{box-shadow:0 0 0 2px rgba(245,181,71,0.88),0 8px 20px rgba(12,48,70,0.22)!important;}' +
      '@media (hover:hover){' +
      '[data-testid="pb-glass"]:hover{transform:translateY(-1px);filter:brightness(1.07);}' +
      '[data-testid="pb-cta"]:hover{transform:translateY(-1.5px);box-shadow:0 16px 34px rgba(135,50,24,0.40),inset 0 1px 0 rgba(255,246,238,0.58)!important;filter:brightness(1.04);}' +
      '[data-testid="pb-primary"]:hover{transform:translateY(-1px);filter:brightness(1.06);box-shadow:0 11px 26px rgba(24,48,70,0.22),inset 0 1px 0 rgba(255,255,255,0.34)!important;}' +
      '[data-testid="pb-icon"]:hover{background-color:rgba(24,48,70,0.11)!important;}' +
      '[data-testid="pb-tab"]:hover{background-color:#EDE3D0!important;}' +
      '[data-testid="pb-trash"]:hover{opacity:1!important;background-color:rgba(190,74,58,0.10)!important;}' +
      '}';
    document.head.appendChild(style);
    return () => {
      if (svg.parentNode === document.body) document.body.removeChild(svg);
      if (style.parentNode === document.head) document.head.removeChild(style);
    };
  }, []);

  const dismissToast = useCallback(() => {
    toastTimer.current = null;
    Animated.timing(toastAnim, {
      toValue: 0,
      duration: 180,
      easing: Easing.in(Easing.quad),
      useNativeDriver: USE_NATIVE,
    }).start(({ finished }) => {
      if (finished) {
        setToast(null);
        setLastDeleted(null);
      }
    });
  }, [toastAnim]);

  const showToast = useCallback(
    (message: string, deletedNote?: Note) => {
      const wasOpen = Boolean(toastTimer.current);
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setLastDeleted(deletedNote ?? null);
      setToast({ message, canUndo: Boolean(deletedNote) });
      toastAnim.stopAnimation();
      toastAnim.setValue(wasOpen ? 0.72 : 0);
      Animated.spring(toastAnim, {
        toValue: 1,
        damping: 24,
        stiffness: 290,
        mass: 0.85,
        useNativeDriver: USE_NATIVE,
      }).start();
      toastTimer.current = setTimeout(dismissToast, deletedNote ? 4800 : 2600);
    },
    [toastAnim, dismissToast]
  );

  const markFresh = (id: number) => setFreshEvent((prev) => ({ id, token: prev.token + 1 }));

  const refresh = useCallback(async (targetPage?: number) => {
    try {
      const nextStats = await getStats();
      const maxPage = Math.max(0, Math.ceil(nextStats.active / 6) - 1);
      const resolvedPage = Math.max(0, Math.min(targetPage ?? pageRef.current, maxPage));
      const rows = await listActive(6, resolvedPage * 6);
      setPage(resolvedPage);
      setActive(rows);
      setStats(nextStats);
      setVersion((v) => v + 1);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open local SQLite database.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh(0);
    getPref('mood')
      .then((saved) => {
        const normalized = normalizeSkyMood(saved);
        if (normalized) {
          setMood(normalized);
          soundscape.setMood(normalized);
        }
      })
      .catch(() => {});
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      rockTimersRef.current.forEach(clearTimeout);
      rockTimersRef.current = [];
      soundscape.dispose();
    };
  }, [refresh]);

  useEffect(() => {
    soundscape.setMood(mood);
  }, [mood]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.style.overflow = 'hidden';
    document.documentElement.style.margin = '0';
    document.documentElement.style.padding = '0';
    document.body.style.overflow = 'hidden';
    document.body.style.margin = '0';
    document.body.style.padding = '0';
    window.scrollTo(0, 0);
  }, [width, height]);

  const handleSceneTap = (e: GestureResponderEvent) => {
    const x = e.nativeEvent.locationX ?? e.nativeEvent.pageX;
    const y = e.nativeEvent.locationY ?? e.nativeEvent.pageY;
    const pan = width > 0 ? Math.max(-0.85, Math.min(0.85, (x / width - 0.5) * 1.6)) : 0;

    if (y < layout.horizonY + 4) {
      if (mood !== 'night') {
        const dir: 1 | -1 = x < width * 0.5 ? 1 : -1;
        birdsRef.current?.spawnPair(x, y, dir);
        soundscape.playBirdChirp(0.75, pan);
      } else {
        birdsRef.current?.spawnShootingStar(x, y);
        soundscape.playStarChime(pan);
      }
      return;
    }

    if (Platform.OS === 'web') {
      waterRef.current?.spawnRipple(x, y, 0.95);
    } else {
      const id = tapSeq.current++;
      setTaps((prev) => [...prev.slice(-3), { id, x, y }]);
    }
    nudgeNearbyFloats(x, y, 0.95);
    soundscape.playWaterPlop(0.85, pan);
  };

  const handleCycleMood = useCallback(async () => {
    const next = MOOD_ORDER[(MOOD_ORDER.indexOf(mood) + 1) % MOOD_ORDER.length];
    setMood(next);
    soundscape.playSoftPop(next === 'night' ? 0.85 : next === 'morning' ? 1.15 : 1);
    showToast(`${MOODS[next].label} · ${MOODS[next].tagline}`);
    await setPref('mood', next).catch(() => {});
  }, [mood, showToast]);

  const handleToggleSound = useCallback(async () => {
    const enabled = await soundscape.toggle();
    setSoundOn(enabled);
    if (enabled) {
      soundscape.playSoftPop(1.1);
      showToast('Coastal sound on');
    } else {
      showToast('Sound muted');
    }
  }, [showToast]);

  // Quiet keyboard shortcuts (N compose, J journal, M mood, S sound) & pointer-drag water wake on web
  const modalOpen = composing || journalOpen || selected !== null;
  const horizonRef = useRef(layout.horizonY);
  horizonRef.current = layout.horizonY;
  const viewWRef = useRef(width);
  viewWRef.current = width;
  const viewHRef = useRef(height);
  viewHRef.current = height;
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || modalOpen) return;
    let lastWake = 0;
    let lastDragSfx = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement | null)?.isContentEditable) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'n') {
        e.preventDefault();
        setComposing(true);
      } else if (k === 'j') {
        e.preventDefault();
        setJournalOpen(true);
      } else if (k === 'm') {
        e.preventDefault();
        handleCycleMood();
      } else if (k === 's') {
        e.preventDefault();
        handleToggleSound();
      }
    };
    const onMove = (e: PointerEvent) => {
      if (e.buttons !== 1) return;
      const now = performance.now();
      if (now - lastWake < 140) return;
      if (e.clientY <= horizonRef.current + 12 || e.clientY >= viewHRef.current - 68) return;
      lastWake = now;
      waterRef.current?.spawnRipple(e.clientX, e.clientY, 0.42);
      nudgeNearbyFloats(e.clientX, e.clientY, 0.4);
      if (now - lastDragSfx > 380) {
        lastDragSfx = now;
        const pan = viewWRef.current > 0 ? Math.max(-0.8, Math.min(0.8, (e.clientX / viewWRef.current - 0.5) * 1.5)) : 0;
        soundscape.playWaterDrag(pan);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointermove', onMove);
    };
  }, [modalOpen, handleCycleMood, handleToggleSound, nudgeNearbyFloats]);

  const handlePageShift = (delta: number) => {
    const next = Math.max(0, Math.min(pageCount - 1, page + delta));
    if (next === page) return;
    soundscape.playSoftPop(delta > 0 ? 1.08 : 0.94);
    refresh(next);
  };

  const spawnReleaseWake = useCallback(
    (sx: number, sy: number) => {
      if (Platform.OS !== 'web') return;
      const hx = width * 0.49;
      const hy = layout.horizonY + 8;
      const curveSign = sx < hx ? -1 : 1;
      const dx = hx - sx;
      const dy = hy - sy;
      // 6 ripples tracing the exact curved S-wave sail trajectory toward the horizon
      const stops: [number, number, number][] = [
        [0.14, 0.11, curveSign * 11],
        [0.30, 0.24, curveSign * 24],
        [0.46, 0.41, curveSign * 15],
        [0.62, 0.61, curveSign * -4],
        [0.76, 0.77, curveSign * -11],
        [0.89, 0.90, curveSign * -5],
      ];
      stops.forEach(([t, xFrac, xOff], i) => {
        setTimeout(() => {
          waterRef.current?.spawnRipple(sx + dx * xFrac + xOff, sy + dy * t, 0.58 - i * 0.068);
        }, 170 + i * 215);
      });
    },
    [width, layout.horizonY]
  );

  const nextReleaseWhisper = useCallback(() => {
    const msg = RELEASE_WHISPERS[whisperSeq.current % RELEASE_WHISPERS.length];
    whisperSeq.current += 1;
    return msg;
  }, []);

  const startRelease = useCallback(
    async (note: Note) => {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
      setJournalOpen(false);
      const slotIdx = active.findIndex((n) => n.id === note.id);
      if (slotIdx >= 0) {
        soundscape.playSailBreeze();
        const slot = layout.slots[slotIdx];
        if (slot) {
          spawnReleaseWake(slot.left + slot.width / 2, slot.top + slot.height - (layout.isShort ? 28 : 40));
        }
        setReleasingId(note.id);
      } else {
        await releaseWorry(note.id);
        await refresh();
        showToast(nextReleaseWhisper());
      }
    },
    [active, layout.slots, layout.isShort, spawnReleaseWake, nextReleaseWhisper, refresh, showToast]
  );

  const finishRelease = useCallback(
    async (id: number) => {
      await releaseWorry(id);
      setReleasingId(null);
      await refresh();
      showToast(nextReleaseWhisper());
    },
    [refresh, showToast, nextReleaseWhisper]
  );

  const handleSave = async (
    kind: NoteKind,
    title: string,
    body: string,
    vessel: VesselId,
    releaseNow: boolean
  ) => {
    const newId = await addNote(kind, title, body, vessel);
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    soundscape.playWaterPlop(0.8);
    markFresh(newId);
    await refresh(0);
    if (Platform.OS === 'web') {
      const nextLayout = computeLagoonLayout(Math.min(6, stats.active + 1), width, height);
      const firstSlot = nextLayout.slots[0];
      if (firstSlot) {
        const sx = firstSlot.left + firstSlot.width / 2;
        const sy = firstSlot.top + firstSlot.height - (nextLayout.isShort ? 31 : 46);
        setTimeout(() => spawnRippleAt(sx, sy, 0.92), 180);
      }
    }
    if (releaseNow && kind === 'worry') {
      setTimeout(() => {
        soundscape.playSailBreeze();
        const pt = getSlotWaterline(newId);
        if (pt) spawnReleaseWake(pt.x, pt.y);
        setReleasingId(newId);
      }, 420);
    }
  };

  const handleFulfill = async (note: Note) => {
    const wasBottle = getNoteVesselId(note) === 'bottle';
    const updated = await fulfillWish(note.id);
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    soundscape.playWishChime();
    markFresh(note.id);
    setBurstEvent((prev) => ({ id: note.id, token: prev.token + 1 }));
    const pt = getSlotWaterline(note.id);
    if (pt) {
      spawnRippleAt(pt.x, pt.y, 0.85);
      setTimeout(() => spawnRippleAt(pt.x, pt.y, 0.55), 320);
    }
    setSelected(updated);
    await refresh();
    showToast(wasBottle ? '✦ Your wish bloomed into a lantern.' : '✦ Your wish came true!');
  };

  const handleUpdate = async (note: Note, title: string, body: string, kind: NoteKind) => {
    const updated = await updateNote(note.id, title, body, kind);
    soundscape.playSoftPop(1.06);
    setSelected(updated);
    await refresh();
    showToast('Saved changes.');
  };

  const handleTogglePin = async (note: Note) => {
    const updated = await togglePin(note.id);
    if (!updated) return;
    const pinned = Boolean(updated.pinned);
    soundscape.playSoftPop(pinned ? 1.18 : 0.9);
    setSelected(updated);
    await refresh(pinned ? 0 : undefined);
    showToast(pinned ? 'Pinned to front wave.' : 'Unpinned.');
  };

  const handleUnrelease = async (note: Note) => {
    await unreleaseNote(note.id);
    soundscape.playWaterPlop(0.75);
    markFresh(note.id);
    await refresh(0);
    if (Platform.OS === 'web') {
      const nextLayout = computeLagoonLayout(Math.min(6, stats.active + 1), width, height);
      const firstSlot = nextLayout.slots[0];
      if (firstSlot) {
        setTimeout(
          () =>
            spawnRippleAt(
              firstSlot.left + firstSlot.width / 2,
              firstSlot.top + firstSlot.height - (nextLayout.isShort ? 31 : 46),
              0.82
            ),
          180
        );
      }
    }
    showToast(`Returned “${note.title}” to the cove.`);
  };

  const handleChangeVessel = async (note: Note, vessel: VesselId) => {
    const updated = await updateNoteVessel(note.id, vessel);
    soundscape.playWaterPlop(0.65);
    markFresh(note.id);
    const pt = getSlotWaterline(note.id);
    if (pt) spawnRippleAt(pt.x, pt.y, 0.72);
    setSelected(updated);
    await refresh();
    showToast(`Switched to ${VESSELS[vessel].label.toLowerCase()}.`);
  };

  const handleDelete = async (note: Note) => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    soundscape.playSoftPop(0.74);
    await deleteNote(note.id);
    if (selected?.id === note.id) setSelected(null);
    await refresh();
    showToast(`Deleted “${note.title}”`, note);
  };

  const handleUndoDelete = async () => {
    if (!lastDeleted) return;
    const toRestore = lastDeleted;
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setLastDeleted(null);
    setToast(null);
    const restoredId = await restoreNote(toRestore);
    soundscape.playSoftPop(1.12);
    markFresh(restoredId);
    await refresh(0);
    showToast(`Restored “${toRestore.title}”`);
  };

  const handleClearReleased = async () => {
    const removed = await clearReleased();
    soundscape.playSoftPop(0.72);
    await refresh();
    if (removed > 0) {
      showToast(`Cleared ${removed} released ${removed === 1 ? 'note' : 'notes'}.`);
    }
  };

  const handleSurprise = async () => {
    const pick = await getRandomKeep(selected?.id);
    if (pick) {
      soundscape.playSoftPop(1.1);
      setSelected(pick);
    }
  };

  const handleSelectNote = useCallback((note: Note) => {
    soundscape.playSoftPop(1);
    setSelected(note);
  }, []);

  const subtitle =
    stats.released > 0
      ? `${stats.active} adrift · ${stats.released} let go`
      : `${stats.active} ${stats.active === 1 ? 'note' : 'notes'} adrift`;

  const canSurprise = stats.joys + stats.wishes > 0;
  const selectedIdx =
    selected && selected.released_at === null ? active.findIndex((n) => n.id === selected.id) : -1;
  const glassIconColor = isNight ? '#FFFBF3' : colors.ink;
  const webRootFixed = webStyle({
    position: 'fixed',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  });

  return (
    <View style={[styles.root, webRootFixed, { backgroundColor: moodMeta.skyBg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Pixel-locked hand-painted cove artworks cross-fading smoothly by mood (zero screen shift) */}
      <View testID="cove-backdrop" pointerEvents="none" style={StyleSheet.absoluteFill}>
        {MOOD_ORDER.map((m) => (
          <Image
            key={`${layout.isWide ? 'w' : 't'}_${m}`}
            source={bgSpec.sources[m]}
            style={[
              {
                position: 'absolute',
                left: layout.bgLeft,
                top: layout.bgTop,
                width: layout.bgW,
                height: layout.bgH,
                opacity: m === mood ? 1 : 0,
              },
              webStyle({
                transition: 'opacity 0.9s cubic-bezier(0.4, 0, 0.2, 1)',
                willChange: 'opacity',
              }),
            ]}
            resizeMode="cover"
          />
        ))}
      </View>

      {/* Optical WebGL refractive water displacing the real painted lagoon pixels */}
      {Platform.OS === 'web' && (
        <WaterCanvas
          ref={waterRef}
          width={width}
          height={height}
          bgLeft={layout.bgLeft}
          bgTop={layout.bgTop}
          bgW={layout.bgW}
          bgH={layout.bgH}
          isWide={layout.isWide}
          mood={mood}
          glows={glows}
          dimmed={modalOpen}
        />
      )}

      {/* Subtle painterly 3/4-profile coastal gulls with articulated wings */}
      {Platform.OS === 'web' && (
        <BirdsCanvas
          ref={birdsRef}
          width={width}
          horizonY={layout.horizonY}
          mood={mood}
          dimmed={modalOpen}
        />
      )}

      {/* Tiny firefly specks near the dark grassy banks at night */}
      {isNight && <NightFireflies width={width} horizonY={layout.horizonY} />}

      {/* Tap sky to send up a quiet pair of gulls, or tap water for optical ripples */}
      <Pressable
        testID="scene-canvas"
        onPress={handleSceneTap}
        style={[StyleSheet.absoluteFill, { zIndex: 4 }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      {taps.map((t) => (
        <TouchRipple
          key={t.id}
          x={t.x}
          y={t.y}
          onDone={() => setTaps((prev) => prev.filter((item) => item.id !== t.id))}
        />
      ))}

      {/* Bobbing SQLite keepsakes in guaranteed non-overlapping water slots */}
      {!loading &&
        !error &&
        active.map((note, idx) => {
          const slot = layout.slots[idx];
          if (!slot) return null;
          return (
            <FloatingNote
              key={note.id}
              ref={(h) => {
                if (h) floatRefs.current.set(note.id, h);
                else floatRefs.current.delete(note.id);
              }}
              note={note}
              index={idx}
              slot={slot}
              viewKey={viewKey}
              horizonX={width * 0.49}
              horizonY={layout.horizonY}
              isShort={layout.isShort}
              mood={mood}
              isReleasing={releasingId === note.id}
              freshToken={freshEvent.id === note.id ? freshEvent.token : 0}
              burstToken={burstEvent.id === note.id ? burstEvent.token : 0}
              onPress={handleSelectNote}
              onRipple={spawnRippleAt}
              onReleaseDone={finishRelease}
            />
          );
        })}

      {/* Header & Bottom Dock overlay */}
      <SafeAreaView pointerEvents="box-none" style={styles.hud} edges={['top', 'bottom']}>
        <Animated.View
          testID="hud-header"
          pointerEvents="box-none"
          style={[
            styles.header,
            layout.isWide && styles.headerWide,
            layout.isShort && styles.headerShort,
            isNarrow && styles.headerNarrow,
            {
              opacity: hudEnter,
              transform: [
                { translateY: hudEnter.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) },
              ],
            },
          ]}
        >
          <View testID="hud-brand" style={styles.brandCol}>
            <Text
              style={[
                styles.brand,
                webMoodText,
                layout.isShort && styles.brandShort,
                isNarrow && styles.brandNarrow,
                isDark && styles.brandDark,
              ]}
              numberOfLines={1}
            >
              Paperboat
            </Text>
            <View
              style={[
                styles.subRow,
                webStyle({ transition: 'opacity 0.35s ease' }),
                loading && { opacity: 0 },
              ]}
            >
              <Text
                style={[
                  styles.subtitle,
                  webMoodText,
                  layout.isShort && styles.subtitleShort,
                  isNarrow && styles.subtitleNarrow,
                  isDark && styles.subtitleDark,
                ]}
                numberOfLines={1}
              >
                {pageCount > 1 && isNarrow ? `${stats.active} kept` : subtitle}
              </Text>
              {pageCount > 1 && (
                <View style={[styles.pagerPill, isDark && styles.pagerPillDark]}>
                  <Pressable
                    onPress={() => handlePageShift(-1)}
                    disabled={page === 0}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="Previous wave of notes"
                    style={[styles.pagerBtn, page === 0 && { opacity: 0.32 }]}
                  >
                    <Text style={[styles.pagerArrow, isDark && styles.pagerTextDark]}>‹</Text>
                  </Pressable>
                  <Text style={[styles.pagerCount, isDark && styles.pagerTextDark]}>
                    {page + 1}/{pageCount}
                  </Text>
                  <Pressable
                    onPress={() => handlePageShift(1)}
                    disabled={page >= pageCount - 1}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="Next wave of notes"
                    style={[styles.pagerBtn, page >= pageCount - 1 && { opacity: 0.32 }]}
                  >
                    <Text style={[styles.pagerArrow, isDark && styles.pagerTextDark]}>›</Text>
                  </Pressable>
                </View>
              )}
            </View>
          </View>

          <View testID="hud-actions" style={[styles.headerActions, isNarrow && styles.headerActionsNarrow]}>
            {/* Sky mood cycle button (Morning → Golden hour → Starlight) */}
            <Pressable
              testID="pb-glass"
              onPress={handleCycleMood}
              style={({ pressed }) => [
                styles.glassBtn,
                styles.iconPill,
                showMoodLabel && styles.moodPillLabeled,
                isGolden && styles.glassBtnGolden,
                isNight && styles.glassBtnDark,
                webGlassBlur,
                webGlassTransition,
                webCursorPointer,
                (layout.isShort || isNarrow) && !showMoodLabel && styles.iconPillCompact,
                showMoodLabel && layout.isShort && styles.glassBtnShort,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Sky mood: ${moodMeta.label}. Tap to change`}
            >
              <MoodIcon mood={mood} color={glassIconColor} size={layout.isShort || isNarrow ? 15 : 16} />
              {showMoodLabel && (
                <Text
                  style={[
                    styles.glassBtnText,
                    isNight && styles.glassBtnTextDark,
                    layout.isShort && styles.glassBtnTextShort,
                  ]}
                >
                  {moodMeta.label}
                </Text>
              )}
            </Pressable>

            {/* Ambient coastal soundscape toggle (fixed circle — zero header width shift) */}
            {Platform.OS === 'web' && (
              <Pressable
                testID="pb-glass"
                onPress={handleToggleSound}
                style={({ pressed }) => [
                  styles.glassBtn,
                  styles.iconPill,
                  isGolden && styles.glassBtnGolden,
                  isNight && styles.glassBtnDark,
                  soundOn && (isNight ? styles.soundBtnActiveDark : styles.soundBtnActive),
                  webGlassBlur,
                  webGlassTransition,
                  webCursorPointer,
                  (layout.isShort || isNarrow) && styles.iconPillCompact,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={soundOn ? 'Mute ambient sound' : 'Play ambient ocean and bird sound'}
              >
                {soundOn ? (
                  <SoundBars color={colors.coral} />
                ) : (
                  <SpeakerIcon
                    muted
                    color={glassIconColor}
                    size={layout.isShort || isNarrow ? 15 : 16}
                  />
                )}
              </Pressable>
            )}

            {/* Shoreline Journal button */}
            <Pressable
              testID="pb-glass"
              onPress={() => {
                soundscape.playSoftPop(1);
                setJournalOpen(true);
              }}
              style={({ pressed }) => [
                styles.glassBtn,
                isGolden && styles.glassBtnGolden,
                isNight && styles.glassBtnDark,
                webGlassBlur,
                webGlassTransition,
                webCursorPointer,
                (layout.isShort || isNarrow) && styles.glassBtnShort,
                isNarrow && styles.journalBtnNarrow,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Open journal"
            >
              <Svg
                width={layout.isShort || isNarrow ? 14 : 16}
                height={layout.isShort || isNarrow ? 14 : 16}
                viewBox="0 0 24 24"
                fill="none"
              >
                <Path
                  d="M4 5.5 C4 4.7 4.7 4 5.5 4 H12 V19.5 H5.5 C4.7 19.5 4 18.8 4 18 V5.5 Z M20 5.5 C20 4.7 19.3 4 18.5 4 H12 V19.5 H18.5 C19.3 19.5 20 18.8 20 18 V5.5 Z"
                  stroke={glassIconColor}
                  strokeWidth={1.8}
                  strokeLinejoin="round"
                />
              </Svg>
              <Text
                style={[
                  styles.glassBtnText,
                  isNight && styles.glassBtnTextDark,
                  (layout.isShort || isNarrow) && styles.glassBtnTextShort,
                ]}
              >
                Journal
              </Text>
              <Text style={[styles.countChip, isNight && styles.countChipDark]}>{stats.total}</Text>
            </Pressable>
          </View>
        </Animated.View>

        {/* Animated top-center sky toast (hidden while JournalModal displays its inline Undo bar) */}
        {toast && !(journalOpen && toast.canUndo) && (
          <Animated.View
            pointerEvents="box-none"
            style={[
              styles.toastWrap,
              webWillMotion,
              {
                top: width < 520 ? 74 : width < 1080 ? (layout.isShort ? 56 : 70) : layout.isShort ? 12 : 24,
                opacity: toastAnim,
                transform: [
                  {
                    translateY: toastAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-14, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={[styles.toast, webGlassBlur]}>
              <Text style={styles.toastText} numberOfLines={1}>
                {toast.message}
              </Text>
              {toast.canUndo && (
                <Pressable
                  onPress={handleUndoDelete}
                  style={({ pressed }) => [styles.toastUndoBtn, pressed && { opacity: 0.78 }]}
                >
                  <Text style={styles.toastUndoText}>Undo</Text>
                </Pressable>
              )}
            </View>
          </Animated.View>
        )}

        {/* Loading / error / calm empty water pill */}
        <View pointerEvents="box-none" style={styles.center}>
          {loading ? (
            <View style={[styles.statusPill, webGlassBlur]}>
              <ActivityIndicator color={colors.ink} size="small" />
            </View>
          ) : error ? (
            <View style={[styles.statusPill, webGlassBlur]}>
              <Text style={styles.statusText}>{error}</Text>
            </View>
          ) : active.length === 0 ? (
            <Pressable
              onPress={() => setComposing(true)}
              style={({ pressed }) => [
                styles.statusPill,
                isNight && styles.glassBtnDark,
                webGlassBlur,
                webCursorPointer,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Calm water — float a wish, joy, or worry"
            >
              <Text style={[styles.statusText, isNight && styles.glassBtnTextDark]}>
                Calm water — float a wish, joy, or worry.
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Bottom primary dock (hidden until SQLite loads so Surprise never causes a jump) */}
        <Animated.View
          pointerEvents={loading ? 'none' : 'box-none'}
          style={[
            styles.dockWrap,
            layout.isShort && styles.dockWrapShort,
            {
              opacity: loading ? 0 : hudEnter,
              transform: [
                { translateY: hudEnter.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
              ],
            },
          ]}
        >
          <View testID="hud-dock" style={styles.dockRow}>
            <Pressable
              testID="pb-cta"
              onPress={() => setComposing(true)}
              style={({ pressed }) => [
                styles.ctaBtn,
                webCtaGrad,
                webGlassTransition,
                webCursorPointer,
                layout.isShort && styles.ctaBtnShort,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Float a thought"
            >
              <Svg
                width={layout.isShort ? 15 : 17}
                height={layout.isShort ? 15 : 17}
                viewBox="0 0 24 24"
                fill="none"
              >
                <Path
                  d="M12 5 V19 M5 12 H19"
                  stroke="#FFFFFF"
                  strokeWidth={2.3}
                  strokeLinecap="round"
                />
              </Svg>
              <Text style={[styles.ctaText, layout.isShort && styles.ctaTextShort]}>
                Float a thought
              </Text>
            </Pressable>

            {canSurprise && (
              <Pressable
                testID="pb-glass"
                onPress={handleSurprise}
                style={({ pressed }) => [
                  styles.glassBtn,
                  styles.surpriseBtn,
                  isGolden && styles.glassBtnGolden,
                  isNight && styles.glassBtnDark,
                  webGlassBlur,
                  webGlassTransition,
                  webCursorPointer,
                  layout.isShort && styles.surpriseBtnShort,
                  pressed && styles.pressed,
                ]}
                accessibilityLabel="Pull a random wish or joy"
              >
                <Text style={styles.surpriseStar}>✦</Text>
                <Text
                  style={[
                    styles.glassBtnText,
                    isNight && styles.glassBtnTextDark,
                    layout.isShort && styles.glassBtnTextShort,
                  ]}
                >
                  Surprise
                </Text>
              </Pressable>
            )}
          </View>
        </Animated.View>
      </SafeAreaView>

      <ComposeModal
        visible={composing}
        mood={mood}
        onClose={() => setComposing(false)}
        onSave={handleSave}
      />
      <JournalModal
        visible={journalOpen}
        mood={mood}
        stats={stats}
        version={version}
        undoNote={lastDeleted}
        onUndo={handleUndoDelete}
        onClose={() => setJournalOpen(false)}
        onSelect={(n) => {
          setJournalOpen(false);
          setSelected(n);
        }}
        onDelete={handleDelete}
        onClearReleased={handleClearReleased}
      />
      <NoteModal
        note={selected}
        mood={mood}
        hasPrev={selectedIdx > 0}
        hasNext={selectedIdx >= 0 && selectedIdx < active.length - 1}
        onPrev={() => {
          if (selectedIdx > 0) {
            soundscape.playSoftPop(0.94);
            setSelected(active[selectedIdx - 1]);
          }
        }}
        onNext={() => {
          if (selectedIdx >= 0 && selectedIdx < active.length - 1) {
            soundscape.playSoftPop(1.06);
            setSelected(active[selectedIdx + 1]);
          }
        }}
        onClose={() => setSelected(null)}
        onRelease={startRelease}
        onUnrelease={handleUnrelease}
        onFulfill={handleFulfill}
        onTogglePin={handleTogglePin}
        onUpdate={handleUpdate}
        onChangeVessel={handleChangeVessel}
        onDelete={handleDelete}
      />
    </View>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Fraunces_400Regular,
    Fraunces_400Regular_Italic,
    Fraunces_500Medium,
    Fraunces_600SemiBold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
  });

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: colors.sky }} />;
  }

  return (
    <SafeAreaProvider>
      <CoveScreen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.sky,
    overflow: 'hidden',
  },
  hud: {
    flex: 1,
    justifyContent: 'space-between',
    zIndex: 80,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'web' ? 20 : 10,
  },
  headerWide: {
    paddingHorizontal: 34,
    paddingTop: 24,
  },
  headerShort: {
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  brand: {
    fontFamily: fonts.serifSemi,
    fontSize: 34,
    lineHeight: 38,
    color: colors.ink,
    letterSpacing: -0.6,
    textShadowColor: 'rgba(255, 252, 245, 0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  brandShort: {
    fontSize: 24,
    lineHeight: 27,
  },
  subtitle: {
    fontFamily: fonts.sansMed,
    fontSize: 13.5,
    color: '#224761',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
    textShadowColor: 'rgba(255, 252, 245, 0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  subtitleShort: {
    fontSize: 11.5,
    marginTop: 0,
  },
  glassBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 251, 243, 0.74)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.84)',
    boxShadow: '0px 8px 22px rgba(16, 52, 74, 0.14), inset 0px 1px 0px rgba(255, 255, 255, 0.82)',
  },
  glassBtnShort: {
    height: 34,
    paddingHorizontal: 11,
    paddingVertical: 0,
    gap: 5,
  },
  glassBtnText: {
    fontFamily: fonts.sansSemi,
    fontSize: 13.5,
    color: colors.ink,
  },
  glassBtnTextShort: {
    fontSize: 12.5,
  },
  countChip: {
    fontFamily: fonts.sansSemi,
    fontSize: 12,
    color: colors.coral,
    backgroundColor: colors.peachSoft,
    fontVariant: ['tabular-nums'],
    minWidth: 22,
    textAlign: 'center',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    overflow: 'hidden',
  },
  floatCell: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  floatBtn: {
    alignItems: 'center',
  },
  floatTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 15,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 999,
    zIndex: 3,
    backgroundColor: 'rgba(255, 251, 243, 0.74)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.82)',
    boxShadow: '0px 6px 18px rgba(12, 48, 70, 0.14), inset 0px 1px 0px rgba(255, 255, 255, 0.78)',
  },
  floatTagHover: {
    backgroundColor: 'rgba(255, 253, 248, 0.94)',
    borderColor: 'rgba(255, 255, 255, 0.96)',
    boxShadow: '0px 10px 24px rgba(12, 48, 70, 0.22), inset 0px 1px 0px rgba(255, 255, 255, 0.92)',
  },
  floatTagShort: {
    gap: 5,
    marginTop: 5,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
  },
  tagDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 4,
  },
  tagDotShort: {
    width: 5.5,
    height: 5.5,
  },
  tagStar: {
    fontSize: 10.5,
    lineHeight: 12,
    color: colors.gold,
  },
  tagStarShort: {
    fontSize: 9.5,
    lineHeight: 11,
  },
  tagText: {
    fontFamily: fonts.sansSemi,
    fontSize: 12,
    color: colors.ink,
    flexShrink: 1,
  },
  tagTextShort: {
    fontSize: 11,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  statusPill: {
    backgroundColor: 'rgba(255, 251, 243, 0.88)',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    marginTop: 70,
    boxShadow: '0px 8px 22px rgba(20, 58, 82, 0.14)',
  },
  statusText: {
    fontFamily: fonts.serifItalic,
    fontSize: 15.5,
    color: colors.ink,
    textAlign: 'center',
  },
  dockWrap: {
    alignItems: 'center',
    paddingBottom: Platform.OS === 'web' ? 22 : 14,
    paddingHorizontal: 18,
  },
  dockWrapShort: {
    paddingBottom: 12,
  },
  toastWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 90,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: 420,
    backgroundColor: 'rgba(22, 46, 68, 0.88)',
    paddingLeft: 15,
    paddingRight: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    boxShadow: '0px 10px 26px rgba(12, 38, 56, 0.28)',
  },
  toastText: {
    fontFamily: fonts.sansMed,
    fontSize: 12.5,
    color: '#FFFBF3',
    flexShrink: 1,
    paddingRight: 4,
  },
  toastUndoBtn: {
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 999,
    backgroundColor: colors.gold,
  },
  toastUndoText: {
    fontFamily: fonts.sansSemi,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  dockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 22,
    height: 50,
    borderRadius: 999,
    backgroundColor: colors.coral,
    borderWidth: 1,
    borderColor: 'rgba(255, 236, 222, 0.58)',
    boxShadow: '0px 12px 28px rgba(135, 50, 24, 0.34), inset 0px 1px 0px rgba(255, 246, 238, 0.45)',
  },
  ctaBtnShort: {
    height: 40,
    paddingHorizontal: 17,
    gap: 6,
  },
  ctaText: {
    fontFamily: fonts.sansSemi,
    fontSize: 15,
    color: '#FFFFFF',
  },
  ctaTextShort: {
    fontSize: 13.5,
  },
  surpriseBtn: {
    height: 50,
    paddingHorizontal: 16,
  },
  surpriseBtnShort: {
    height: 40,
    paddingHorizontal: 13,
  },
  surpriseStar: {
    fontSize: 14,
    color: colors.gold,
  },
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.968 }],
  },
  headerNarrow: {
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'web' ? 14 : 8,
  },
  brandCol: {
    flexShrink: 1,
    paddingRight: 8,
  },
  brandNarrow: {
    fontSize: 24,
    lineHeight: 28,
  },
  brandDark: {
    color: '#FFFBF3',
    textShadowColor: 'rgba(10, 20, 42, 0.58)',
    textShadowRadius: 12,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  subtitleNarrow: {
    fontSize: 11,
    marginTop: 0,
  },
  subtitleDark: {
    color: 'rgba(226, 238, 255, 0.9)',
    textShadowColor: 'rgba(8, 18, 42, 0.65)',
  },
  pagerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 251, 243, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  pagerPillDark: {
    backgroundColor: 'rgba(18, 34, 64, 0.7)',
    borderColor: 'rgba(218, 232, 255, 0.3)',
  },
  pagerBtn: {
    paddingHorizontal: 3,
  },
  pagerArrow: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
    lineHeight: 15,
    color: colors.ink,
  },
  pagerCount: {
    fontFamily: fonts.sansSemi,
    fontSize: 10.5,
    color: colors.inkSoft,
    fontVariant: ['tabular-nums'],
  },
  pagerTextDark: {
    color: '#FFFBF3',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  headerActionsNarrow: {
    gap: 5,
  },
  iconPill: {
    width: 40,
    height: 40,
    paddingHorizontal: 0,
    paddingVertical: 0,
    justifyContent: 'center',
  },
  iconPillCompact: {
    width: 34,
    height: 34,
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  moodPillLabeled: {
    width: 128,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  soundBtnActive: {
    borderColor: 'rgba(224, 108, 76, 0.55)',
    backgroundColor: 'rgba(255, 246, 241, 0.94)',
  },
  soundBtnActiveDark: {
    borderColor: 'rgba(235, 134, 102, 0.65)',
    backgroundColor: 'rgba(34, 46, 78, 0.88)',
  },
  journalBtnNarrow: {
    height: 34,
    paddingHorizontal: 9,
    paddingVertical: 0,
    gap: 4,
  },
  glassBtnGolden: {
    backgroundColor: 'rgba(255, 244, 224, 0.76)',
    borderColor: 'rgba(255, 222, 172, 0.84)',
    boxShadow: '0px 8px 24px rgba(108, 52, 22, 0.16), inset 0px 1px 0px rgba(255, 250, 238, 0.82)',
  },
  glassBtnDark: {
    backgroundColor: 'rgba(14, 28, 54, 0.64)',
    borderColor: 'rgba(218, 232, 255, 0.26)',
    boxShadow: '0px 8px 24px rgba(4, 10, 26, 0.38), inset 0px 1px 0px rgba(255, 255, 255, 0.14)',
  },
  glassBtnTextDark: {
    color: '#FFFBF3',
  },
  countChipDark: {
    backgroundColor: 'rgba(224, 108, 76, 0.28)',
    color: '#FFD7C9',
  },
  floatTagGolden: {
    backgroundColor: 'rgba(255, 245, 226, 0.78)',
    borderColor: 'rgba(255, 224, 178, 0.84)',
    boxShadow: '0px 6px 18px rgba(104, 50, 22, 0.16), inset 0px 1px 0px rgba(255, 250, 238, 0.82)',
  },
  floatTagDark: {
    backgroundColor: 'rgba(12, 26, 50, 0.66)',
    borderColor: 'rgba(218, 232, 255, 0.24)',
    boxShadow: '0px 6px 18px rgba(4, 10, 26, 0.38), inset 0px 1px 0px rgba(255, 255, 255, 0.14)',
  },
  floatTagDarkHover: {
    backgroundColor: 'rgba(18, 36, 68, 0.9)',
    borderColor: 'rgba(236, 244, 255, 0.44)',
  },
  tagTextDark: {
    color: '#FFFBF3',
  },
});
