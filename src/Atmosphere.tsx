import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { USE_NATIVE } from './theme';

/* ── Subtle tiny firefly specks hugging the dark grassy banks at night ─── */

const BANK_SPECKS = [
  { fx: 0.08, fy: 0.49, dx: 18, dy: -12, dur: 6400, delay: 0 },
  { fx: 0.16, fy: 0.51, dx: -14, dy: -8, dur: 7600, delay: 2200 },
  { fx: 0.84, fy: 0.5, dx: -16, dy: -10, dur: 6800, delay: 1100 },
  { fx: 0.92, fy: 0.52, dx: 12, dy: -14, dur: 7200, delay: 3400 },
] as const;

export function NightFireflies({ width, horizonY }: { width: number; horizonY: number }) {
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fade, {
      toValue: 1,
      duration: 850,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    }).start();
  }, [fade]);

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 4, opacity: fade }]}>
      {BANK_SPECKS.map((s, i) => (
        <FireflySpeck
          key={i}
          x={s.fx * width}
          y={horizonY + (s.fy - 0.5) * 140}
          dx={s.dx}
          dy={s.dy}
          dur={s.dur}
          delay={s.delay}
        />
      ))}
    </Animated.View>
  );
}

function FireflySpeck({
  x,
  y,
  dx,
  dy,
  dur,
  delay,
}: {
  x: number;
  y: number;
  dx: number;
  dy: number;
  dur: number;
  delay: number;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    const t = setTimeout(() => {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: 1,
            duration: dur,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: USE_NATIVE,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: dur,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: USE_NATIVE,
          }),
        ])
      );
      loop.start();
    }, delay);
    return () => {
      clearTimeout(t);
      loop?.stop();
    };
  }, [anim, delay, dur]);

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: 2.5,
        height: 2.5,
        borderRadius: 2,
        backgroundColor: '#FFF0A8',
        boxShadow: '0px 0px 5px 1.5px rgba(255, 224, 118, 0.72)',
        opacity: anim.interpolate({
          inputRange: [0, 0.25, 0.55, 0.85, 1],
          outputRange: [0, 0.78, 0.12, 0.82, 0],
        }),
        transform: [
          { translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
          { translateY: anim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, dy, dy * 0.4] }) },
        ],
      }}
    />
  );
}

/* ── Native-only soft tap ripple (web uses optical WebGL refraction) ───── */

export function TouchRipple({ x, y, onDone }: { x: number; y: number; onDone: () => void }) {
  const r = useRef(new Animated.Value(0)).current;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    Animated.timing(r, {
      toValue: 1,
      duration: 950,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE,
    }).start(() => doneRef.current());
  }, [r]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x - 38,
        top: y - 11,
        width: 76,
        height: 22,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: 'rgba(255, 253, 245, 0.55)',
        opacity: r.interpolate({ inputRange: [0, 0.18, 1], outputRange: [0, 0.55, 0] }),
        transform: [{ scale: r.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1.3] }) }],
        zIndex: 4,
      }}
    />
  );
}

/* ── Mini animated bars rendered inside the fixed-size Sound pill ──────── */

export function SoundBars({ color = '#D86643' }: { color?: string }) {
  const b1 = useRef(new Animated.Value(0.35)).current;
  const b2 = useRef(new Animated.Value(0.9)).current;
  const b3 = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const pulse = (v: Animated.Value, lo: number, hi: number, ms: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: hi, duration: ms, useNativeDriver: USE_NATIVE }),
          Animated.timing(v, { toValue: lo, duration: ms, useNativeDriver: USE_NATIVE }),
        ])
      );
    const loops = [pulse(b1, 0.3, 1, 380), pulse(b2, 0.25, 1, 300), pulse(b3, 0.35, 0.95, 440)];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [b1, b2, b3]);

  return (
    <View style={styles.bars}>
      {[b1, b2, b3].map((v, i) => (
        <Animated.View
          key={i}
          style={[styles.bar, { backgroundColor: color, transform: [{ scaleY: v }] }]}
        />
      ))}
    </View>
  );
}

/* ── Delicate rising golden sparkles when a wish comes true ────────────── */

const BURST_SPECKS = [
  { dx: -28, dy: -40, size: 5, delay: 0 },
  { dx: -12, dy: -56, size: 4, delay: 80 },
  { dx: 8, dy: -62, size: 6, delay: 30 },
  { dx: 24, dy: -46, size: 4.5, delay: 120 },
  { dx: -2, dy: -38, size: 4, delay: 160 },
] as const;

export function WishSparkleBurst({ trigger }: { trigger: number }) {
  if (trigger <= 0) return null;
  return (
    <View pointerEvents="none" style={styles.burstWrap} key={trigger}>
      {BURST_SPECKS.map((s, i) => (
        <BurstSpeck key={i} {...s} />
      ))}
    </View>
  );
}

function BurstSpeck({ dx, dy, size, delay }: (typeof BURST_SPECKS)[number]) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.timing(anim, {
        toValue: 1,
        duration: 840,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE,
      }),
    ]).start();
  }, [anim, delay]);

  return (
    <Animated.View
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#FFE599',
        opacity: anim.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.95, 0] }),
        transform: [
          { translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
          { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) },
          { scale: anim.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.3, 1.2, 0.1] }) },
        ],
      }}
    />
  );
}

const styles = StyleSheet.create({
  bars: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2.5,
    height: 14,
  },
  bar: {
    width: 2.4,
    height: 13,
    borderRadius: 2,
  },
  burstWrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
});
