import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Platform, View } from 'react-native';
import type { SkyMood } from './theme';

export interface BirdsCanvasHandle {
  spawnPair: (x: number, y: number, dir: 1 | -1) => void;
  spawnShootingStar: (x: number, y: number) => void;
}

interface BirdsCanvasProps {
  width: number;
  horizonY: number;
  mood: SkyMood;
  dimmed?: boolean;
}

interface Gull {
  x: number;
  y: number;
  baseY: number;
  dir: 1 | -1;
  speed: number;
  size: number; // half wingspan in px
  depth: number; // 0 = far distant, 1 = mid-distance
  phase: number;
  flapRate: number;
  cycle: number; // alternates between 2-3 lazy wingbeats and long serene glides
  cycleLen: number;
  soarAmp: number;
  soarPhase: number;
  transient: boolean;
  age: number;
  life: number;
  climb: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  len: number;
}

const PALETTE = {
  morning: {
    lit: [246, 248, 246],     // sunlit pale warm off-white, sky-harmonized
    shade: [96, 134, 156],    // soft atmospheric coastal slate-blue
    tip: [66, 98, 120],       // subtle gull primary tip
    distant: [108, 146, 166], // hazy horizon silhouette
  },
  golden: {
    lit: [255, 238, 214],
    shade: [104, 82, 96],
    tip: [76, 58, 72],
    distant: [112, 92, 102],
  },
  night: {
    lit: [160, 184, 210],
    shade: [70, 96, 126],
    tip: [54, 78, 108],
    distant: [84, 110, 138],
  },
} as const;

function rgba(rgb: readonly [number, number, number], a: number): string {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a.toFixed(3)})`;
}

function makeAmbientGulls(w: number, skyH: number): Gull[] {
  const safeW = Math.max(320, w);
  const safeH = Math.max(120, skyH);
  // Restrained, peaceful coastal count (4 gulls spread naturally by depth)
  const list: Gull[] = [
    // One graceful mid-distance gull gliding softly left -> right
    {
      x: safeW * 0.28,
      y: safeH * 0.36,
      baseY: safeH * 0.36,
      dir: 1,
      speed: 23,
      size: 17.5,
      depth: 0.94,
      phase: 0.4,
      flapRate: 4.1,
      cycle: 1.2,
      cycleLen: 6.4,
      soarAmp: 10,
      soarPhase: 0.2,
      transient: false,
      age: 0,
      life: 0,
      climb: 0,
    },
    // Quiet distant pair drifting right -> left in upper open sky
    {
      x: safeW * 0.66,
      y: safeH * 0.28,
      baseY: safeH * 0.28,
      dir: -1,
      speed: 17,
      size: 10.5,
      depth: 0.56,
      phase: 2.1,
      flapRate: 4.5,
      cycle: 3.1,
      cycleLen: 7.2,
      soarAmp: 7,
      soarPhase: 1.5,
      transient: false,
      age: 0,
      life: 0,
      climb: 0,
    },
    {
      x: safeW * 0.695,
      y: safeH * 0.315,
      baseY: safeH * 0.315,
      dir: -1,
      speed: 16.5,
      size: 8.5,
      depth: 0.44,
      phase: 3.7,
      flapRate: 4.7,
      cycle: 0.5,
      cycleLen: 7.5,
      soarAmp: 6,
      soarPhase: 1.9,
      transient: false,
      age: 0,
      life: 0,
      climb: 0,
    },
  ];
  if (safeW >= 620) {
    list.push({
      x: safeW * 0.52,
      y: safeH * 0.48,
      baseY: safeH * 0.48,
      dir: 1,
      speed: 14,
      size: 7.2,
      depth: 0.36,
      phase: 1.1,
      flapRate: 4.9,
      cycle: 4.4,
      cycleLen: 8.1,
      soarAmp: 5,
      soarPhase: 3.1,
      transient: false,
      age: 0,
      life: 0,
      climb: 0,
    });
  }
  return list;
}

/**
 * Draws a single 3/4 side-profile coastal gull with articulated two-segment
 * wings (shoulder -> wrist -> swept tapered primary tip), wrist phase-lag,
 * and soft atmospheric shading — zero dark cartoon outlines.
 */
function drawGull(
  ctx: CanvasRenderingContext2D,
  g: Gull,
  mood: SkyMood,
  alphaScale: number
) {
  const pal = PALETTE[mood];
  const s = g.size;

  // Smooth blend between wingbeats (first 38% of cycle) and serene arched glide
  const u = (g.cycle % g.cycleLen) / g.cycleLen;
  const flapEnv =
    g.transient && g.age < 1.1
      ? 1.0
      : u < 0.38
        ? Math.sin((u / 0.38) * Math.PI)
        : 0;

  // Inner arm (wrist) drives, outer primary tip lags naturally by ~0.72 rad
  const wristBeat = Math.sin(g.phase) * flapEnv;
  const tipBeat = Math.sin(g.phase - 0.72) * flapEnv;

  // Classic 3/4 soaring seagull: inner wrist rises gently, outer primary sweeps gracefully back & slightly down
  const glideWrist = 0.42 + 0.06 * Math.sin(g.phase * 0.35);
  const glideTip = 0.18 + 0.04 * Math.sin(g.phase * 0.35 - 0.45);
  const nearWy = -(glideWrist * (1 - flapEnv) + (0.12 + wristBeat * 0.56) * flapEnv) * s;
  const nearTy = -(glideTip * (1 - flapEnv) + (0.04 + tipBeat * 0.88) * flapEnv) * s;

  // Subtle vertical body bob responding to downstroke lift
  const liftY = wristBeat * 0.07 * s;

  const baseAlpha = (0.42 + g.depth * 0.42) * alphaScale;
  if (baseAlpha <= 0.01) return;

  ctx.save();
  ctx.translate(g.x, g.y + liftY);
  // Flip horizontally for flight direction (+1 = flying right, -1 = flying left)
  ctx.scale(g.dir, 1);
  // Gentle natural bank/climb tilt
  const pitch = (g.transient ? -0.14 : 0.02) + Math.cos(g.soarPhase) * 0.045;
  ctx.rotate(pitch);

  // Far wing (foreshortened, extending forward-right & softly arched upward on the far side of the body)
  const farWx = 0.36 * s;
  const farWy = nearWy * 0.78 - 0.06 * s;
  const farTx = 0.78 * s;
  const farTy = nearTy * 0.76 - 0.04 * s;
  const farThick = 0.092 * s;

  ctx.fillStyle = rgba(g.depth > 0.5 ? pal.shade : pal.distant, baseAlpha * 0.76);
  ctx.beginPath();
  ctx.moveTo(0.06 * s, -0.02 * s);
  ctx.quadraticCurveTo(0.24 * s, farWy - 0.04 * s, farWx, farWy);
  ctx.quadraticCurveTo(0.58 * s, (farWy + farTy) * 0.5 - 0.05 * s, farTx, farTy);
  ctx.quadraticCurveTo(0.54 * s, (farWy + farTy) * 0.5 + farThick * 0.55, farWx - 0.06 * s, farWy + farThick);
  ctx.quadraticCurveTo(0.14 * s, farWy * 0.35 + farThick * 0.45, -0.08 * s, 0.02 * s);
  ctx.closePath();
  ctx.fill();

  // Sleek tapered horizontal gull body (beak/head right -> tapered tail left)
  ctx.fillStyle = rgba(g.depth > 0.55 ? pal.lit : pal.distant, baseAlpha * 0.96);
  ctx.beginPath();
  ctx.moveTo(0.38 * s, 0.01 * s);
  ctx.quadraticCurveTo(0.18 * s, -0.072 * s, -0.04 * s, -0.058 * s);
  ctx.quadraticCurveTo(-0.26 * s, -0.036 * s, -0.38 * s, 0.015 * s);
  ctx.quadraticCurveTo(-0.18 * s, 0.068 * s, 0.04 * s, 0.064 * s);
  ctx.quadraticCurveTo(0.24 * s, 0.058 * s, 0.38 * s, 0.01 * s);
  ctx.closePath();
  ctx.fill();

  // Subtle shaded belly underside for painterly volume on closer gulls
  if (g.depth > 0.6) {
    ctx.fillStyle = rgba(pal.shade, baseAlpha * 0.32);
    ctx.beginPath();
    ctx.moveTo(0.26 * s, 0.025 * s);
    ctx.quadraticCurveTo(0.0 * s, 0.072 * s, -0.28 * s, 0.022 * s);
    ctx.quadraticCurveTo(-0.02 * s, 0.04 * s, 0.26 * s, 0.025 * s);
    ctx.closePath();
    ctx.fill();
  }

  // Near wing (full-span, arching gracefully up-left & sweeping back to a razor-fine feathered tip)
  const nearWx = -0.3 * s;
  const nearTx = -0.94 * s;
  const thickness = 0.115 * s;

  // Dynamic sunlit upper wing vs shaded underwing as the wing angles up/down
  const showingUnder = nearWy < -0.22 * s;
  const nearColor = g.depth > 0.5 ? (showingUnder ? pal.shade : pal.lit) : pal.distant;

  ctx.fillStyle = rgba(nearColor, baseAlpha);
  ctx.beginPath();
  ctx.moveTo(0.08 * s, 0.0 * s);
  ctx.quadraticCurveTo(-0.12 * s, nearWy * 0.72 - 0.05 * s, nearWx, nearWy);
  ctx.quadraticCurveTo(-0.62 * s, (nearWy + nearTy) * 0.5 - 0.07 * s, nearTx, nearTy);
  ctx.quadraticCurveTo(-0.58 * s, (nearWy + nearTy) * 0.5 + thickness * 0.65, nearWx + 0.06 * s, nearWy + thickness);
  ctx.quadraticCurveTo(-0.14 * s, nearWy * 0.35 + thickness * 0.55, -0.2 * s, 0.03 * s);
  ctx.closePath();
  ctx.fill();

  // Delicate shaded primary wingtip on mid-distance gulls
  if (g.depth > 0.58) {
    ctx.fillStyle = rgba(pal.tip, baseAlpha * 0.52);
    ctx.beginPath();
    ctx.moveTo(nearTx, nearTy);
    ctx.quadraticCurveTo(-0.74 * s, (nearWy + nearTy) * 0.5 - 0.02 * s, -0.64 * s, nearTy * 0.62 + nearWy * 0.38 + thickness * 0.16);
    ctx.quadraticCurveTo(-0.78 * s, (nearWy + nearTy) * 0.5 + thickness * 0.36, nearTx, nearTy);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Full-DPR transparent canvas drawing graceful, softly shaded 3/4-profile
 * coastal gulls with articulated wings and wrist phase-lag.
 */
export const BirdsCanvas = forwardRef<BirdsCanvasHandle, BirdsCanvasProps>(function BirdsCanvas(
  { width, horizonY, mood, dimmed = false },
  ref
) {
  const hostRef = useRef<View | null>(null);
  const sizeRef = useRef({ width, horizonY, mood, dimmed });
  sizeRef.current = { width, horizonY, mood, dimmed };
  const gullsRef = useRef<Gull[]>([]);
  const starsRef = useRef<ShootingStar[]>([]);
  const moodAlphaRef = useRef(mood === 'night' ? 0 : 1);

  useImperativeHandle(ref, () => ({
    spawnShootingStar(x: number, y: number) {
      const { width: w, horizonY: h, mood: m } = sizeRef.current;
      if (m !== 'night' || starsRef.current.length >= 2) return;
      const dir = x > w * 0.55 ? -1 : 1;
      starsRef.current.push({
        x,
        y: Math.min(y, h * 0.62),
        vx: dir * (220 + Math.random() * 90),
        vy: 68 + Math.random() * 42,
        age: 0,
        life: 0.78 + Math.random() * 0.25,
        len: 72 + Math.random() * 34,
      });
    },
    spawnPair(x: number, y: number, dir: 1 | -1) {
      if (sizeRef.current.mood === 'night') return;
      const nowList = gullsRef.current.filter((g) => !g.transient || g.age < g.life);
      if (nowList.filter((g) => g.transient).length >= 4) return;
      [
        { ox: 0, oy: 0, s: 12, spd: 38, ph: 0 },
        { ox: -dir * 18, oy: 11, s: 9, spd: 33, ph: 1.8 },
      ].forEach((b) => {
        nowList.push({
          x: x + b.ox,
          y: y + b.oy,
          baseY: y + b.oy,
          dir,
          speed: b.spd,
          size: b.s,
          depth: 0.72,
          phase: b.ph,
          flapRate: 6.2,
          cycle: 0,
          cycleLen: 3.4,
          soarAmp: 4,
          soarPhase: 0,
          transient: true,
          age: 0,
          life: 4.2,
          climb: -13,
        });
      });
      gullsRef.current = nowList;
    },
  }));

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const host = hostRef.current as unknown as HTMLElement | null;
    if (!host) return;

    const canvas = document.createElement('canvas');
    canvas.style.position = 'absolute';
    canvas.style.left = '0';
    canvas.style.top = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.pointerEvents = 'none';
    canvas.style.willChange = 'transform';
    host.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      host.removeChild(canvas);
      return;
    }

    gullsRef.current = makeAmbientGulls(sizeRef.current.width, sizeRef.current.horizonY);

    let raf = 0;
    let last = performance.now();
    let lastDraw = 0;
    let dimmedSince = 0;
    let curW = 0;
    let curH = 0;
    let prevCssW = sizeRef.current.width;
    let nextAutoStar = 9 + Math.random() * 10;
    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) {
        last = now;
        return;
      }

      const { width: w, horizonY: h, mood: m, dimmed: isDimmed } = sizeRef.current;
      if (w < 60 || h < 80) return;

      if (isDimmed) {
        if (dimmedSince === 0) dimmedSince = now;
        if (now - dimmedSince > 320 && now - lastDraw < 56) return;
      } else {
        dimmedSince = 0;
      }

      const dt = Math.min(0.06, Math.max(0.001, (now - last) / 1000)) * (reducedMotion ? 0.4 : 1);
      last = now;
      lastDraw = now;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const tw = Math.round(w * dpr);
      const th = Math.round(h * dpr);
      if (tw !== curW || th !== curH) {
        curW = tw;
        curH = th;
        canvas.width = tw;
        canvas.height = th;
        if (Math.abs(w - prevCssW) > 80) {
          prevCssW = w;
          gullsRef.current = makeAmbientGulls(w, h);
        }
      }

      const targetAlpha = m === 'night' ? 0 : m === 'golden' ? 0.92 : 1;
      moodAlphaRef.current += (targetAlpha - moodAlphaRef.current) * Math.min(1, dt * 2.2);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Rare whisper-faint autonomous shooting star when lingering under Starlight
      const stars = starsRef.current;
      if (m === 'night') {
        nextAutoStar -= dt;
        if (nextAutoStar <= 0) {
          nextAutoStar = 16 + Math.random() * 12;
          if (stars.length === 0) {
            const fromLeft = Math.random() < 0.5;
            stars.push({
              x: fromLeft ? w * (0.14 + Math.random() * 0.28) : w * (0.58 + Math.random() * 0.28),
              y: h * (0.12 + Math.random() * 0.26),
              vx: (fromLeft ? 1 : -1) * (195 + Math.random() * 75),
              vy: 56 + Math.random() * 34,
              age: 0,
              life: 0.72 + Math.random() * 0.22,
              len: 64 + Math.random() * 28,
            });
          }
        }
      } else {
        nextAutoStar = 10 + Math.random() * 10;
      }

      // Whisper-delicate shooting stars in Starlight sky
      for (let i = stars.length - 1; i >= 0; i--) {
        const st = stars[i];
        st.age += dt;
        if (st.age >= st.life || m !== 'night') {
          stars.splice(i, 1);
          continue;
        }
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        const p = st.age / st.life;
        const a = Math.sin(p * Math.PI) * 0.96;
        const mag = Math.hypot(st.vx, st.vy) || 1;
        const tailLen = st.len * (0.5 + 0.5 * (1 - p));
        const tx = st.x - (st.vx / mag) * tailLen;
        const ty = st.y - (st.vy / mag) * tailLen;
        const grad = ctx.createLinearGradient(st.x, st.y, tx, ty);
        grad.addColorStop(0, `rgba(255,252,240,${a.toFixed(3)})`);
        grad.addColorStop(0.35, `rgba(218,236,255,${(a * 0.58).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(218,236,255,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = `rgba(255,253,245,${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (moodAlphaRef.current <= 0.01) return;

      const gulls = gullsRef.current;
      for (let i = gulls.length - 1; i >= 0; i--) {
        const g = gulls[i];
        g.x += g.dir * g.speed * dt;
        g.phase += g.flapRate * dt;
        g.cycle += dt;
        g.soarPhase += dt * 0.42;

        let alpha = moodAlphaRef.current;
        if (g.transient) {
          g.age += dt;
          if (g.age >= g.life) {
            gulls.splice(i, 1);
            continue;
          }
          g.y = g.baseY + g.climb * g.age + Math.sin(g.soarPhase) * g.soarAmp;
          const p = g.age / g.life;
          alpha *= Math.min(1, p * 5) * Math.min(1, (1 - p) * 2.4);
        } else {
          g.y = g.baseY + Math.sin(g.soarPhase) * g.soarAmp;
          const margin = 48;
          if (g.dir === 1 && g.x > w + margin) g.x = -margin;
          if (g.dir === -1 && g.x < -margin) g.x = w + margin;
          // Gentle fade near screen edges so birds never pop in
          const edge = Math.min(g.x + margin, w + margin - g.x) / 70;
          alpha *= Math.max(0, Math.min(1, edge));
        }

        drawGull(ctx, g, m, alpha);
      }
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      if (canvas.parentNode === host) host.removeChild(canvas);
    };
  }, []);

  if (Platform.OS !== 'web' || horizonY < 80) return null;

  return (
    <View
      ref={hostRef}
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, width, height: horizonY, zIndex: 3 }}
    />
  );
});
