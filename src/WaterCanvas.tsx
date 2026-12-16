import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { Image, Platform, View, type ImageSourcePropType } from 'react-native';
import { COVE_BG, MOOD_ORDER, type SkyMood } from './theme';

export interface GlowPoint {
  x: number;
  y: number;
  radius: number;
  strength: number;
}

export interface WaterCanvasHandle {
  spawnRipple: (pageX: number, pageY: number, strength?: number) => void;
}

interface WaterCanvasProps {
  width: number;
  height: number;
  bgLeft: number;
  bgTop: number;
  bgW: number;
  bgH: number;
  isWide: boolean;
  mood: SkyMood;
  glows: GlowPoint[];
  dimmed?: boolean;
}

interface RippleSlot {
  x: number;
  y: number;
  age: number;
  life: number;
  maxR: number;
  strength: number;
}

const MAX_RIPPLES = 10;
const MAX_GLOWS = 6;

function resolveUri(src: ImageSourcePropType): string {
  if (typeof src === 'string') return src;
  const obj = src as { uri?: string; default?: string } | null;
  if (obj && typeof obj.uri === 'string') return obj.uri;
  if (obj && typeof obj.default === 'string') return obj.default;
  if (typeof Image.resolveAssetSource === 'function') {
    const res = Image.resolveAssetSource(src);
    if (res?.uri) return res.uri;
  }
  return '';
}

const VERT_SRC = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const FRAG_SRC = `
  precision mediump float;
  varying vec2 vUv;

  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform float uMix;
  uniform float uTime;
  uniform vec2 uScreen;
  uniform float uCanvasTop;
  uniform vec4 uBgRect; // x, y, w, h in screen px
  uniform float uIsWide;
  uniform float uNight;
  uniform float uGolden;
  uniform vec4 uRipples[${MAX_RIPPLES}];     // x, y, age, strength
  uniform vec2 uRippleMeta[${MAX_RIPPLES}];  // maxR, life
  uniform vec4 uGlows[${MAX_GLOWS}];         // x, y, radius, strength

  // Fitted gently along the painted shoreline of cove-wide.jpg & cove-tall.jpg
  // so rocky banks and grassy hills stay completely untouched and sharp.
  float shoreV(float u) {
    if (uIsWide > 0.5) {
      return 0.494 + 0.032 * smoothstep(0.30, 0.0, u) + 0.044 * smoothstep(0.76, 1.0, u);
    }
    return 0.376 + 0.022 * smoothstep(0.28, 0.0, u) + 0.052 * smoothstep(0.60, 0.96, u);
  }

  void main() {
    vec2 sp = vec2(vUv.x * uScreen.x, uCanvasTop + vUv.y * max(1.0, uScreen.y - uCanvasTop));
    vec2 uv = (sp - uBgRect.xy) / uBgRect.zw;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;

    float shore = shoreV(uv.x);
    float d = uv.y - shore;
    if (d <= 0.0005) discard;

    // Seamless feather from exact untouched shoreline down into open lagoon
    float mask = smoothstep(0.0, 0.065, d);
    float depth = clamp(d / max(0.05, 1.0 - shore), 0.0, 1.0);

    // Subtle multi-octave perspective wave displacement of the real painted pixels
    // Higher vertical frequency near horizon, slower broader sway toward foreground
    float perspY = pow(depth, 0.48);
    float w1 = sin(perspY * 58.0 - uTime * 1.15 + uv.x * 7.5);
    float w2 = sin(perspY * 102.0 + uTime * 0.85 - uv.x * 13.0) * 0.48;
    float w3 = sin(perspY * 26.0 - uTime * 0.55 + uv.x * 3.2) * 0.65;
    float wave = (w1 + w2 + w3) * 0.46;

    vec2 disp = vec2(
      wave * (0.00035 + depth * 0.0028) * mask,
      (w1 - w2) * (0.00008 + depth * 0.00075) * mask
    );

    // Real optical refractive concentric ripples on tap / drop / sail-away
    float rippleSpec = 0.0;
    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      vec4 rp = uRipples[i];
      if (rp.w <= 0.001) continue;
      float life = uRippleMeta[i].y;
      float p = rp.z / life;
      if (p < 0.0 || p >= 1.0) continue;

      vec2 delta = sp - rp.xy;
      // Perspective-foreshortened circular ripple lying flat on the lake
      vec2 ell = vec2(delta.x, delta.y / 0.30);
      float dist = length(ell);
      float ease = 1.0 - pow(1.0 - p, 2.4);
      float radius = 6.0 + uRippleMeta[i].x * ease;
      float band = 11.0 + ease * 10.0;
      float diff = dist - radius;
      float env = exp(-(diff * diff) / (band * band));
      float fade = (1.0 - p) * smoothstep(0.0, 0.08, p) * rp.w;
      float ring = sin(diff * 0.34) * env * fade;

      vec2 dir = dist > 0.5 ? (delta / dist) : vec2(0.0, 1.0);
      disp += dir * ring * (0.0042 * mask);
      // Soft faint sunlit crest highlight, never a hard wireframe line
      rippleSpec += max(0.0, ring) * 0.085 * mask;
    }

    vec2 suv = clamp(uv + disp, vec2(0.001), vec2(0.999));
    // Keep displaced sample from accidentally pulling sky/land pixels across the shore
    suv.y = max(suv.y, shore + 0.002);

    vec3 colA = texture2D(uTexA, suv).rgb;
    vec3 colB = texture2D(uTexB, suv).rgb;
    vec3 col = mix(colA, colB, uMix);

    // Subtle luminance-locked shimmer: only breathes on pixels already painted bright
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    float hi = smoothstep(0.66, 0.94, luma);
    float glint = 0.5 + 0.5 * sin(uv.x * 92.0 + perspY * 140.0 - uTime * 2.3 + w1 * 2.0);
    // High-frequency individual twinkle strictly on already-painted bright foreground sparkles
    float peak = smoothstep(0.80, 0.97, luma) * smoothstep(0.18, 0.85, depth);
    float tw1 = sin(uv.x * 230.0 + uv.y * 190.0 + uTime * 3.1);
    float tw2 = sin(uv.x * 310.0 - uv.y * 260.0 - uTime * 2.4);
    float twinkle = pow(max(0.0, tw1 * tw2), 2.0) * peak;
    // Slight extra moon-path / sun-path breath down the bright central reflection
    float centerBand = exp(-pow((uv.x - 0.5) / 0.22, 2.0));
    vec3 glintTint = mix(
      mix(vec3(1.0, 0.99, 0.95), vec3(1.0, 0.85, 0.58), uGolden),
      vec3(0.84, 0.92, 1.0),
      uNight
    );
    float glintAmt = mix(mix(0.052, 0.072, uGolden), 0.068 + 0.028 * centerBand, uNight);
    col += glintTint * (hi * glint * glintAmt + twinkle * (uNight > 0.5 ? 0.14 : 0.18)) * mask;

    // Gentle specular tint on expanding refractive ripple crests
    vec3 crestTint = mix(
      mix(vec3(1.0, 0.98, 0.92), vec3(1.0, 0.90, 0.72), uGolden),
      vec3(0.76, 0.86, 1.0),
      uNight
    );
    col += crestTint * rippleSpec;

    // Soft wave-rippled warm pool + shimmering downward candlelight trail beneath luminous floats
    float glowAmt = mix(mix(0.09, 0.24, uGolden), 0.48, uNight);
    for (int i = 0; i < ${MAX_GLOWS}; i++) {
      vec4 gp = uGlows[i];
      if (gp.w <= 0.001) continue;
      vec2 gd = sp - gp.xy;
      float r = max(1.0, gp.z);
      float flick = 0.91 + 0.09 * sin(uTime * 2.3 + float(i) * 1.9 + w1 * 0.9);
      // Warm diffuse halo hugging the waterline around the lantern
      vec2 hdx = vec2(gd.x + wave * (3.0 + depth * 5.0), gd.y - 4.0);
      vec2 gell = vec2(hdx.x / (r * 1.08), hdx.y / (r * 0.44));
      float halo = exp(-dot(gell, gell) * 2.1);
      // Horizontally fractured vertical candlelight reflection ribbons trailing downward
      float trail = 0.0;
      if (gd.y > -2.0 && gd.y < r * 1.75) {
        float ty = clamp((gd.y + 2.0) / (r * 1.75), 0.0, 1.0);
        float spread = r * (0.56 - 0.16 * ty);
        float rx = (gd.x + wave * (6.0 + ty * 9.5) + sin(sp.y * 0.36 - uTime * 2.4 + float(i)) * 4.2) / max(1.0, spread);
        float rib = 0.42 + 0.58 * sin(sp.y * 0.48 - uTime * 2.8 + w2 * 3.2 + float(i) * 2.1);
        trail = exp(-rx * rx * 2.5) * (1.0 - ty) * (1.0 - ty * 0.35) * smoothstep(0.0, 0.10, ty) * rib;
      }
      float pool = (halo + trail * 1.15) * gp.w * mask * flick;
      col += mix(vec3(1.0, 0.82, 0.46), vec3(1.0, 0.68, 0.28), clamp(trail, 0.0, 1.0) * 0.48) * pool * glowAmt;
    }

    gl_FragColor = vec4(col, mask);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function makeTexture(gl: WebGLRenderingContext, img: HTMLImageElement): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  return tex;
}

/**
 * Optical WebGL water-surface overlay that gently displaces and refracts the
 * actual hand-painted watercolor lagoon pixels (zero fake oval overlays).
 * Quietly stays transparent on native or if WebGL is unavailable.
 */
export const WaterCanvas = forwardRef<WaterCanvasHandle, WaterCanvasProps>(function WaterCanvas(
  props,
  ref
) {
  const hostRef = useRef<View | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  const ripplesRef = useRef<RippleSlot[]>([]);
  const moodBlendRef = useRef<{ from: SkyMood; to: SkyMood; mix: number }>({
    from: props.mood,
    to: props.mood,
    mix: 1,
  });

  useEffect(() => {
    const b = moodBlendRef.current;
    if (b.to !== props.mood) {
      b.from = b.to;
      b.to = props.mood;
      b.mix = 0;
    }
  }, [props.mood]);

  useImperativeHandle(ref, () => ({
    spawnRipple(pageX: number, pageY: number, strength = 1) {
      const { height } = propsRef.current;
      const depth = Math.max(0.25, Math.min(1, pageY / Math.max(1, height)));
      ripplesRef.current.push({
        x: pageX,
        y: pageY,
        age: 0,
        life: 1.55,
        maxR: (38 + depth * 52) * Math.min(1.25, strength),
        strength: Math.min(1.2, strength),
      });
      if (ripplesRef.current.length > MAX_RIPPLES) {
        ripplesRef.current.shift();
      }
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

    const gl = (canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: false,
      antialias: false,
      depth: false,
      stencil: false,
    }) ||
      canvas.getContext('experimental-webgl', {
        alpha: true,
        premultipliedAlpha: false,
      })) as WebGLRenderingContext | null;

    if (!gl) {
      host.removeChild(canvas);
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      host.removeChild(canvas);
      return;
    }
    const prog = gl.createProgram();
    if (!prog) {
      host.removeChild(canvas);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      host.removeChild(canvas);
      return;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const loc = {
      texA: gl.getUniformLocation(prog, 'uTexA'),
      texB: gl.getUniformLocation(prog, 'uTexB'),
      mix: gl.getUniformLocation(prog, 'uMix'),
      time: gl.getUniformLocation(prog, 'uTime'),
      screen: gl.getUniformLocation(prog, 'uScreen'),
      canvasTop: gl.getUniformLocation(prog, 'uCanvasTop'),
      bgRect: gl.getUniformLocation(prog, 'uBgRect'),
      isWide: gl.getUniformLocation(prog, 'uIsWide'),
      night: gl.getUniformLocation(prog, 'uNight'),
      golden: gl.getUniformLocation(prog, 'uGolden'),
      ripples: gl.getUniformLocation(prog, 'uRipples'),
      rippleMeta: gl.getUniformLocation(prog, 'uRippleMeta'),
      glows: gl.getUniformLocation(prog, 'uGlows'),
    };
    gl.uniform1i(loc.texA, 0);
    gl.uniform1i(loc.texB, 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // Load the hand-painted cove textures lazily & cache by orientation+mood
    const textures = new Map<string, WebGLTexture>();
    const loading = new Set<string>();
    let disposed = false;

    const ensureTexture = (wide: boolean, m: SkyMood): WebGLTexture | null => {
      const key = `${wide ? 'w' : 't'}_${m}`;
      const hit = textures.get(key);
      if (hit) return hit;
      if (loading.has(key)) return null;
      const uri = resolveUri((wide ? COVE_BG.wide : COVE_BG.tall).sources[m]);
      if (!uri) return null;
      loading.add(key);
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (disposed) return;
        const t = makeTexture(gl, img);
        if (t) textures.set(key, t);
      };
      img.src = uri;
      return null;
    };

    // Preload current orientation's moods so cross-fading is silky & instant
    const startWide = propsRef.current.isWide;
    MOOD_ORDER.forEach((m) => ensureTexture(startWide, m));

    const rippleArr = new Float32Array(MAX_RIPPLES * 4);
    const metaArr = new Float32Array(MAX_RIPPLES * 2);
    const glowArr = new Float32Array(MAX_GLOWS * 4);

    let raf = 0;
    let last = performance.now();
    let lastDraw = 0;
    let dimmedSince = 0;
    let elapsed = 0;
    let curW = 0;
    let curH = 0;
    let curTop = -1;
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

      const p = propsRef.current;
      if (p.width < 20 || p.height < 20) return;

      // Once a frosted modal settles over the scene, ease WebGL to ~18fps so UI feels effortless
      if (p.dimmed) {
        if (dimmedSince === 0) dimmedSince = now;
        if (now - dimmedSince > 320 && now - lastDraw < 56 && moodBlendRef.current.mix >= 1) {
          return;
        }
      } else {
        dimmedSince = 0;
      }

      const rawDt = Math.max(0.001, (now - last) / 1000);
      const dt = Math.min(0.06, rawDt);
      last = now;
      lastDraw = now;
      elapsed += dt * (reducedMotion ? 0.25 : 1);

      // Restrict the WebGL surface strictly to the water band (skips shading ~45-50% sky pixels)
      const minShoreV = p.isWide ? 0.49 : 0.372;
      const canvasTop = Math.max(0, Math.min(p.height - 1, Math.floor(p.bgTop + p.bgH * minShoreV - 4)));
      const bandH = Math.max(1, p.height - canvasTop);

      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const tw = Math.round(p.width * dpr);
      const th = Math.round(bandH * dpr);
      if (canvasTop !== curTop) {
        curTop = canvasTop;
        canvas.style.top = `${canvasTop}px`;
      }
      if (tw !== curW || th !== curH) {
        curW = tw;
        curH = th;
        canvas.style.height = `${bandH}px`;
        canvas.width = tw;
        canvas.height = th;
        gl.viewport(0, 0, tw, th);
      }

      const b = moodBlendRef.current;
      if (b.mix < 1) {
        b.mix = Math.min(1, b.mix + Math.min(0.35, rawDt) / 0.9);
      }

      const texB = ensureTexture(p.isWide, b.to);
      const texA = ensureTexture(p.isWide, b.from) ?? texB;
      if (!texA || !texB) return;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texA);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texB);

      const smoothMix = b.mix * b.mix * (3 - 2 * b.mix);
      const fromNight = b.from === 'night' ? 1 : 0;
      const toNight = b.to === 'night' ? 1 : 0;
      const fromGolden = b.from === 'golden' ? 1 : 0;
      const toGolden = b.to === 'golden' ? 1 : 0;

      gl.uniform1f(loc.mix, texA === texB ? 1 : smoothMix);
      gl.uniform1f(loc.time, elapsed);
      gl.uniform2f(loc.screen, p.width, p.height);
      gl.uniform1f(loc.canvasTop, canvasTop);
      gl.uniform4f(loc.bgRect, p.bgLeft, p.bgTop, p.bgW, p.bgH);
      gl.uniform1f(loc.isWide, p.isWide ? 1 : 0);
      gl.uniform1f(loc.night, fromNight + (toNight - fromNight) * smoothMix);
      gl.uniform1f(loc.golden, fromGolden + (toGolden - fromGolden) * smoothMix);

      rippleArr.fill(0);
      metaArr.fill(0);
      const rips = ripplesRef.current;
      for (let i = rips.length - 1; i >= 0; i--) {
        rips[i].age += dt;
        if (rips[i].age >= rips[i].life) {
          rips.splice(i, 1);
        }
      }
      for (let i = 0; i < Math.min(MAX_RIPPLES, rips.length); i++) {
        const r = rips[i];
        rippleArr[i * 4] = r.x;
        rippleArr[i * 4 + 1] = r.y;
        rippleArr[i * 4 + 2] = r.age;
        rippleArr[i * 4 + 3] = r.strength;
        metaArr[i * 2] = r.maxR;
        metaArr[i * 2 + 1] = r.life;
      }
      gl.uniform4fv(loc.ripples, rippleArr);
      gl.uniform2fv(loc.rippleMeta, metaArr);

      glowArr.fill(0);
      for (let i = 0; i < Math.min(MAX_GLOWS, p.glows.length); i++) {
        const g = p.glows[i];
        glowArr[i * 4] = g.x;
        glowArr[i * 4 + 1] = g.y;
        glowArr[i * 4 + 2] = g.radius;
        glowArr[i * 4 + 3] = g.strength;
      }
      gl.uniform4fv(loc.glows, glowArr);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    raf = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (canvas.parentNode === host) host.removeChild(canvas);
    };
  }, []);

  if (Platform.OS !== 'web') return null;

  return (
    <View
      ref={hostRef}
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0, width: props.width, height: props.height, zIndex: 2 }}
    />
  );
});
