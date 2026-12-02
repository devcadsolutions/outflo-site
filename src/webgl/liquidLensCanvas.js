/**
 * OutFlo® — Convex Liquid-Lens + Industrial Grid Wipe Viewer
 * Powers the Full-Viewport Product Stage with crisp 1:1 optical rest states
 * and subtle Bone/Acid optical specular edge during angle transitions.
 */

import gsap from 'gsap';
import {
  FULLSCREEN_VERT_GLSL,
  createWebGL2Context,
  createProgram,
  getUniformLocations,
  createFullscreenVAO,
  drawFullscreenTriangle,
  createSolidTexture,
  loadImageDecoded,
  createTextureFromImage,
  resizeCanvasToDisplaySize,
  drawImageCover2D,
} from './glUtils.js';

const LIQUID_LENS_FRAG_GLSL = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uTexA;
uniform sampler2D uTexB;
uniform float uAspectA;
uniform float uAspectB;
uniform float uCanvasAspect;
uniform float uProg;
uniform float uDpr;
uniform float uHasTex;
uniform vec3 uBgColor;

vec2 computeCoverUV(vec2 topDownUv, float texAspect, float canvasAspect) {
  vec2 uv = topDownUv;
  if (texAspect > canvasAspect) {
    float scale = canvasAspect / texAspect;
    uv.x = (uv.x - 0.5) * scale + 0.5;
  } else {
    float scale = texAspect / canvasAspect;
    uv.y = (uv.y - 0.5) * scale + 0.5;
  }
  return clamp(uv, 0.001, 0.999);
}

vec3 sampleDirectional5Tap(
  sampler2D tex,
  vec2 baseTopDownUv,
  float texAspect,
  float canvasAspect,
  vec2 blurStep
) {
  vec2 uv0 = computeCoverUV(baseTopDownUv - blurStep * 2.0, texAspect, canvasAspect);
  vec2 uv1 = computeCoverUV(baseTopDownUv - blurStep * 1.0, texAspect, canvasAspect);
  vec2 uv2 = computeCoverUV(baseTopDownUv,                  texAspect, canvasAspect);
  vec2 uv3 = computeCoverUV(baseTopDownUv + blurStep * 1.0, texAspect, canvasAspect);
  vec2 uv4 = computeCoverUV(baseTopDownUv + blurStep * 2.0, texAspect, canvasAspect);
  return texture(tex, uv0).rgb * 0.10
       + texture(tex, uv1).rgb * 0.22
       + texture(tex, uv2).rgb * 0.36
       + texture(tex, uv3).rgb * 0.22
       + texture(tex, uv4).rgb * 0.10;
}

void main() {
  if (uHasTex < 0.5) {
    outColor = vec4(uBgColor, 1.0);
    return;
  }

  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);

  if (uProg <= 0.0005) {
    vec2 coverA = computeCoverUV(uv, uAspectA, uCanvasAspect);
    outColor = vec4(texture(uTexA, coverA).rgb, 1.0);
    return;
  }

  if (uProg >= 0.9995) {
    vec2 coverB = computeCoverUV(uv, uAspectB, uCanvasAspect);
    outColor = vec4(texture(uTexB, coverB).rgb, 1.0);
    return;
  }

  float envelope = sin(uProg * 3.14159265);
  vec2 delta = uv - 0.5;
  vec2 warpedUv = 0.5 + delta * (1.0 - 0.14 * envelope * exp(-dot(delta, delta) * 3.5));

  vec2 blurStep = vec2(0.7, 0.3) * (0.010 * envelope);
  vec3 colA = sampleDirectional5Tap(uTexA, warpedUv, uAspectA, uCanvasAspect, blurStep);
  vec3 colB = sampleDirectional5Tap(uTexB, warpedUv, uAspectB, uCanvasAspect, blurStep);

  float diag = uv.x * 0.75 + uv.y * 0.25;
  float front = mix(-0.18, 1.18, uProg);
  float mixWeight = smoothstep(front + 0.14, front - 0.14, diag);

  vec3 col = mix(colA, colB, mixWeight);

  float waveBand = 4.0 * mixWeight * (1.0 - mixWeight) * envelope;
  vec3 boneTint = vec3(0.914, 0.906, 0.878);
  col = mix(col, boneTint, clamp(waveBand * 0.18, 0.0, 0.22));

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

const UNIFORM_NAMES = [
  'uTexA',
  'uTexB',
  'uAspectA',
  'uAspectB',
  'uCanvasAspect',
  'uProg',
  'uDpr',
  'uHasTex',
  'uBgColor',
];

function toCssRgb(bgColor) {
  const r = Math.round(Math.min(Math.max(bgColor[0] ?? 0.0667, 0), 1) * 255);
  const g = Math.round(Math.min(Math.max(bgColor[1] ?? 0.0667, 0), 1) * 255);
  const b = Math.round(Math.min(Math.max(bgColor[2] ?? 0.0667, 0), 1) * 255);
  return { r, g, b, css: `rgb(${r}, ${g}, ${b})` };
}

export function createLiquidLensViewer(canvasEl, options = {}) {
  const {
    urls = [],
    initialUrl = null,
    isScreenshotMode = false,
    reducedMotion = false,
    bgColor = [0.0667, 0.0667, 0.0667],
  } = options;

  const isCoarsePointer =
    typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  const maxDpr = isScreenshotMode || isCoarsePointer ? 1.5 : 2;
  const bg = toCssRgb(bgColor);

  let destroyed = false;
  let isReady = false;
  let currentUrl = initialUrl || '';
  let opToken = 0;
  let activeTween = null;
  let activeTweenResolve = null;

  const tweenState = { prog: 0 };
  let entryA = null;
  let entryB = null;

  const textureCache = new Map();
  const inflightMap = new Map();

  let metrics = resizeCanvasToDisplaySize(canvasEl, maxDpr);

  let gl = createWebGL2Context(canvasEl, { isScreenshotMode, alpha: false });
  let fallbackCanvasEl = null;
  let ctx2d = !gl && canvasEl ? canvasEl.getContext('2d') : null;

  function ensureFallback2DContext() {
    if (ctx2d) return ctx2d;
    if (!canvasEl) return null;
    try {
      const direct2d = canvasEl.getContext('2d');
      if (direct2d) {
        ctx2d = direct2d;
        return ctx2d;
      }
    } catch {
      // Canvas bound to WebGL2
    }
    if (!fallbackCanvasEl && canvasEl.parentNode && typeof document !== 'undefined') {
      fallbackCanvasEl = document.createElement('canvas');
      fallbackCanvasEl.className = canvasEl.className;
      fallbackCanvasEl.setAttribute('aria-hidden', 'true');
      fallbackCanvasEl.style.pointerEvents = 'none';
      canvasEl.style.opacity = '0';
      canvasEl.parentNode.insertBefore(fallbackCanvasEl, canvasEl.nextSibling);
      ctx2d = fallbackCanvasEl.getContext('2d');
    }
    return ctx2d;
  }

  let program = null;
  let vao = null;
  let uniforms = null;
  let fallbackTex = null;

  function cleanupWebGLResources(activateFallback = true) {
    if (!gl) return;
    try {
      for (const entry of textureCache.values()) {
        if (entry && entry.texture) {
          gl.deleteTexture(entry.texture);
          entry.texture = null;
        }
      }
      if (fallbackTex) {
        gl.deleteTexture(fallbackTex);
        fallbackTex = null;
      }
      if (vao) {
        gl.deleteVertexArray(vao);
        vao = null;
      }
      if (program) {
        gl.deleteProgram(program);
        program = null;
      }
    } catch {
      // Ignore cleanup errors
    }
    gl = null;
    if (activateFallback && !destroyed) {
      ensureFallback2DContext();
    }
  }

  if (gl) {
    try {
      program = createProgram(gl, FULLSCREEN_VERT_GLSL, LIQUID_LENS_FRAG_GLSL, 'OutfloLensProgram');
      vao = createFullscreenVAO(gl);
      uniforms = getUniformLocations(gl, program, UNIFORM_NAMES);
      fallbackTex = createSolidTexture(gl, [bg.r, bg.g, bg.b, 255]);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
    } catch (err) {
      console.warn('[liquidLensCanvas] WebGL2 shader setup failed, falling back:', err);
      cleanupWebGLResources();
    }
  }

  function onWebGLContextLost(event) {
    event.preventDefault();
    cleanupWebGLResources();
    if (!destroyed) renderCanvas2DFallback();
  }

  if (canvasEl && typeof canvasEl.addEventListener === 'function') {
    canvasEl.addEventListener('webglcontextlost', onWebGLContextLost, false);
  }

  function killActiveTween() {
    if (activeTween) {
      activeTween.kill();
      activeTween = null;
    }
    if (activeTweenResolve) {
      const resolvePrev = activeTweenResolve;
      activeTweenResolve = null;
      resolvePrev();
    }
  }

  function ensureTexture(url) {
    if (!url || destroyed) return Promise.resolve(null);
    if (textureCache.has(url)) return Promise.resolve(textureCache.get(url));
    if (inflightMap.has(url)) return inflightMap.get(url);

    const promise = (async () => {
      try {
        const img = await loadImageDecoded(url);
        if (destroyed) return null;

        let entry;
        if (gl) {
          entry = {
            ...createTextureFromImage(gl, img, { mipmaps: true }),
            img,
            url,
          };
        } else {
          const w = img.naturalWidth || img.width || 1;
          const h = img.naturalHeight || img.height || 1;
          entry = {
            texture: null,
            width: w,
            height: h,
            aspect: w / Math.max(h, 1),
            img,
            url,
          };
        }

        textureCache.set(url, entry);
        return entry;
      } catch (err) {
        console.warn(`[liquidLensCanvas] Failed loading texture (${url}):`, err);
        return null;
      } finally {
        inflightMap.delete(url);
      }
    })();

    inflightMap.set(url, promise);
    return promise;
  }

  async function preload(urlList = []) {
    const normalized = Array.isArray(urlList) ? urlList : [urlList];
    const uniqueUrls = [...new Set(normalized.filter(Boolean))];
    if (!uniqueUrls.length || destroyed) return;
    await Promise.all(uniqueUrls.map((u) => ensureTexture(u)));
  }

  const initialBatch = [
    ...(initialUrl ? [initialUrl] : []),
    ...(Array.isArray(urls) ? urls : []),
  ];

  const readyPromise = (async () => {
    await preload(initialBatch);
    if (destroyed) return;
    if (initialUrl && !entryA && textureCache.has(initialUrl)) {
      const initialEntry = textureCache.get(initialUrl);
      entryA = initialEntry;
      entryB = initialEntry;
      tweenState.prog = 0;
      if (!currentUrl) currentUrl = initialUrl;
    }
    isReady = true;
    if (!isScreenshotMode && entryA) renderOnce();
  })();

  function renderCanvas2DFallback() {
    const activeCtx2d = ensureFallback2DContext();
    const targetCanvas = fallbackCanvasEl || canvasEl;
    if (!activeCtx2d || !targetCanvas) return;
    metrics = resizeCanvasToDisplaySize(targetCanvas, maxDpr);
    const w = metrics.width;
    const h = metrics.height;

    activeCtx2d.save();
    activeCtx2d.fillStyle = bg.css;
    activeCtx2d.fillRect(0, 0, w, h);

    if (entryA && entryA.img && tweenState.prog < 0.9995) {
      activeCtx2d.globalAlpha = 1;
      drawImageCover2D(activeCtx2d, entryA.img, w, h);
    }
    if (entryB && entryB.img && tweenState.prog > 0.0005) {
      activeCtx2d.globalAlpha = Math.min(Math.max(tweenState.prog, 0), 1);
      drawImageCover2D(activeCtx2d, entryB.img, w, h);
    }

    activeCtx2d.restore();
  }

  function resize() {
    if (destroyed) return metrics;
    metrics = resizeCanvasToDisplaySize(fallbackCanvasEl || canvasEl, maxDpr);
    return metrics;
  }

  function renderOnce() {
    if (destroyed) return;
    if (isScreenshotMode && !isReady) return;

    metrics = resizeCanvasToDisplaySize(canvasEl, maxDpr);

    if (!gl) {
      renderCanvas2DFallback();
      return;
    }

    const { width, height, dpr, aspect } = metrics;
    const hasTex = Boolean(entryA || entryB);
    const activeA = entryA || entryB;
    const activeB = entryB || entryA;

    gl.viewport(0, 0, width, height);
    gl.useProgram(program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, activeA ? activeA.texture : fallbackTex);
    gl.uniform1i(uniforms.uTexA, 0);
    gl.uniform1f(uniforms.uAspectA, activeA ? activeA.aspect : aspect);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, activeB ? activeB.texture : fallbackTex);
    gl.uniform1i(uniforms.uTexB, 1);
    gl.uniform1f(uniforms.uAspectB, activeB ? activeB.aspect : aspect);

    gl.uniform1f(uniforms.uCanvasAspect, aspect);
    gl.uniform1f(uniforms.uProg, tweenState.prog);
    gl.uniform1f(uniforms.uDpr, dpr);
    gl.uniform1f(uniforms.uHasTex, hasTex ? 1.0 : 0.0);
    gl.uniform3f(
      uniforms.uBgColor,
      bgColor[0] ?? 0.0667,
      bgColor[1] ?? 0.0667,
      bgColor[2] ?? 0.0667
    );

    drawFullscreenTriangle(gl, vao);
  }

  async function setImmediate(url) {
    if (!url || destroyed) return;
    const token = ++opToken;
    killActiveTween();
    currentUrl = url;

    const entry = await ensureTexture(url);
    if (isScreenshotMode && !isReady) await readyPromise;
    if (destroyed || token !== opToken || !entry) return;

    entryA = entry;
    entryB = entry;
    tweenState.prog = 0;
    renderOnce();
  }

  async function transitionTo(url, durationSec = 0.36) {
    if (!url || destroyed) return;
    if (
      url === currentUrl ||
      isScreenshotMode ||
      reducedMotion ||
      durationSec <= 0 ||
      !entryA
    ) {
      await setImmediate(url);
      return;
    }

    const token = ++opToken;
    if (activeTween && tweenState.prog > 0.5 && entryB) {
      entryA = entryB;
    }
    killActiveTween();
    currentUrl = url;

    const nextEntry = await ensureTexture(url);
    if (destroyed || token !== opToken || !nextEntry) return;

    if (!entryA) {
      entryA = nextEntry;
      entryB = nextEntry;
      tweenState.prog = 0;
      renderOnce();
      return;
    }

    entryB = nextEntry;
    tweenState.prog = 0;
    renderOnce();

    await new Promise((resolve) => {
      activeTweenResolve = resolve;
      activeTween = gsap.to(tweenState, {
        prog: 1,
        duration: durationSec,
        ease: 'expo.out',
        onUpdate: () => {
          if (!destroyed && token === opToken) renderOnce();
        },
        onComplete: () => {
          activeTween = null;
          activeTweenResolve = null;
          if (!destroyed && token === opToken) {
            entryA = nextEntry;
            entryB = nextEntry;
            tweenState.prog = 0;
            renderOnce();
          }
          resolve();
        },
      });
    });
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    opToken++;
    killActiveTween();

    if (canvasEl && typeof canvasEl.removeEventListener === 'function') {
      canvasEl.removeEventListener('webglcontextlost', onWebGLContextLost, false);
      canvasEl.style.opacity = '';
    }

    cleanupWebGLResources(false);

    if (fallbackCanvasEl && fallbackCanvasEl.parentNode) {
      fallbackCanvasEl.parentNode.removeChild(fallbackCanvasEl);
      fallbackCanvasEl = null;
    }

    textureCache.clear();
    inflightMap.clear();
    entryA = null;
    entryB = null;
  }

  return {
    get failed() {
      return !gl && !ctx2d;
    },
    ready: () => readyPromise,
    preload,
    resize,
    setImmediate,
    transitionTo,
    getCurrentUrl: () => currentUrl,
    renderOnce,
    destroy,
  };
}
