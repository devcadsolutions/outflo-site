/**
 * OutFlo® — Interactive WebGL2 Optical Hero Canvas
 * Renders the campaign photography through a pointer-reactive refractive lens
 * and scroll-scrubbed architectural shutter wipe, with Canvas2D fallback,
 * coarse-pointer DPR capping, IntersectionObserver sleep, and idle GPU gating.
 */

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

const HERO_FRAG_GLSL = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uTex;
uniform float uTexAspect;
uniform float uCanvasAspect;
uniform float uTime;
uniform float uScroll;
uniform vec2 uPointer;
uniform vec2 uVelocity;
uniform float uActivity;
uniform float uHasTex;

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

void main() {
  if (uHasTex < 0.5) {
    outColor = vec4(0.0667, 0.0667, 0.0667, 1.0);
    return;
  }

  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);

  // Subtle architectural zoom and scroll-driven vertical optical drift
  float zoom = 1.0 + uScroll * 0.14;
  vec2 zoomedUv = (uv - 0.5) / zoom + 0.5;
  zoomedUv.y += uScroll * 0.05;

  // Aspect-corrected radial distance from pointer
  vec2 aspectVec = vec2(uCanvasAspect, 1.0);
  vec2 pDelta = (uv - uPointer) * aspectVec;
  float dist = length(pDelta);

  float speed = clamp(length(uVelocity), 0.0, 2.5);
  float activeAmt = clamp(uActivity, 0.0, 1.0);
  float waveRadius = 0.30 + speed * 0.12;
  float field = exp(-pow(dist / max(waveRadius, 0.05), 2.0) * 3.4) * activeAmt;

  // Optical displacement proportional to active pointer field + micro-ripple
  float ripple = sin(dist * 26.0 - uTime * 3.2) * 0.0020 * field;
  vec2 dir = dist > 0.0001 ? pDelta / dist : vec2(0.0);
  vec2 offset = dir * (ripple - 0.011 * field * (0.35 + speed * 0.65)) + uVelocity * 0.004 * field;

  // Minimal restrained chromatic split strictly inside active optical field
  float chroma = 0.0026 * field * (0.4 + speed * 0.9) + 0.0012 * uScroll;
  vec2 uvR = computeCoverUV(zoomedUv + offset + vec2(chroma, 0.0), uTexAspect, uCanvasAspect);
  vec2 uvG = computeCoverUV(zoomedUv + offset, uTexAspect, uCanvasAspect);
  vec2 uvB = computeCoverUV(zoomedUv + offset - vec2(chroma, 0.0), uTexAspect, uCanvasAspect);

  float r = texture(uTex, uvR).r;
  float g = texture(uTex, uvG).g;
  float b = texture(uTex, uvB).b;
  vec3 col = vec3(r, g, b);

  // Subtle Acid Green hairline resonance at peak velocity edge
  float edgeGlow = smoothstep(0.16, 0.02, abs(dist - 0.13)) * min(speed, 1.0) * activeAmt * 0.08;
  col += vec3(0.835, 0.980, 0.220) * edgeGlow;

  // Scroll-scrubbed shutter darken transition toward Showcase
  float shutterDark = smoothstep(0.55, 1.0, uScroll) * 0.52;
  col *= (1.0 - shutterDark);

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export function createOutfloHeroCanvas(canvasEl, { imageUrl, isScreenshotMode = false, reducedMotion = false } = {}) {
  if (!canvasEl) {
    return {
      setScroll: () => {},
      ready: () => Promise.resolve(),
      destroy: () => {},
    };
  }

  const isCoarsePointer =
    typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  const maxDpr = isScreenshotMode || isCoarsePointer ? 1.5 : 2;

  let destroyed = false;
  let isVisible = true;
  let scrollProg = 0;
  let targetPtrX = 0.5;
  let targetPtrY = 0.42;
  let currPtrX = 0.5;
  let currPtrY = 0.42;
  let velX = 0;
  let velY = 0;
  let activity = 0;
  let targetActivity = 0;
  let rafId = 0;
  const startTime = performance.now();

  let gl = !reducedMotion ? createWebGL2Context(canvasEl, { isScreenshotMode, alpha: false }) : null;
  let program = null;
  let vao = null;
  let uniforms = null;
  let texEntry = null;
  let fallbackTex = null;
  let ctx2d = !gl ? canvasEl.getContext('2d') : null;
  let loadedImg = null;

  if (gl) {
    try {
      program = createProgram(gl, FULLSCREEN_VERT_GLSL, HERO_FRAG_GLSL, 'OutfloHeroProgram');
      vao = createFullscreenVAO(gl);
      uniforms = getUniformLocations(gl, program, [
        'uTex',
        'uTexAspect',
        'uCanvasAspect',
        'uTime',
        'uScroll',
        'uPointer',
        'uVelocity',
        'uActivity',
        'uHasTex',
      ]);
      fallbackTex = createSolidTexture(gl, [17, 17, 17, 255]);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
    } catch {
      gl = null;
      ctx2d = canvasEl.getContext('2d');
    }
  }

  function renderFrame() {
    if (destroyed) return;
    const metrics = resizeCanvasToDisplaySize(canvasEl, maxDpr);

    const prevX = currPtrX;
    const prevY = currPtrY;
    currPtrX += (targetPtrX - currPtrX) * 0.1;
    currPtrY += (targetPtrY - currPtrY) * 0.1;
    velX = velX * 0.86 + (currPtrX - prevX) * 8.0;
    velY = velY * 0.86 + (currPtrY - prevY) * 8.0;
    activity += (targetActivity - activity) * 0.08;
    targetActivity *= 0.96;

    if (gl && program && vao) {
      gl.viewport(0, 0, metrics.width, metrics.height);
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texEntry ? texEntry.texture : fallbackTex);
      gl.uniform1i(uniforms.uTex, 0);
      gl.uniform1f(uniforms.uTexAspect, texEntry ? texEntry.aspect : metrics.aspect);
      gl.uniform1f(uniforms.uCanvasAspect, metrics.aspect);
      gl.uniform1f(uniforms.uTime, (performance.now() - startTime) * 0.001);
      gl.uniform1f(uniforms.uScroll, scrollProg);
      gl.uniform2f(uniforms.uPointer, currPtrX, currPtrY);
      gl.uniform2f(uniforms.uVelocity, velX, velY);
      gl.uniform1f(uniforms.uActivity, activity);
      gl.uniform1f(uniforms.uHasTex, texEntry ? 1.0 : 0.0);
      drawFullscreenTriangle(gl, vao);
    } else if (ctx2d && loadedImg) {
      ctx2d.fillStyle = '#111111';
      ctx2d.fillRect(0, 0, metrics.width, metrics.height);
      drawImageCover2D(ctx2d, loadedImg, metrics.width, metrics.height);
    }
  }

  function isMotionActive() {
    return (
      activity > 0.002 ||
      targetActivity > 0.002 ||
      Math.hypot(velX, velY) > 0.002 ||
      Math.hypot(targetPtrX - currPtrX, targetPtrY - currPtrY) > 0.001
    );
  }

  function wakeLoop() {
    if (destroyed || isScreenshotMode || reducedMotion || !isVisible || rafId) return;
    rafId = window.requestAnimationFrame(tick);
  }

  function tick() {
    rafId = 0;
    if (destroyed || !isVisible) return;
    renderFrame();
    if (!isScreenshotMode && !reducedMotion && isVisible && isMotionActive()) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      // Snap settled idle state to exact zero so rest frame is clean
      activity = 0;
      targetActivity = 0;
      velX = 0;
      velY = 0;
    }
  }

  let io = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        isVisible = Boolean(entry?.isIntersecting);
        if (isVisible) {
          renderFrame();
          if (isMotionActive()) wakeLoop();
        }
      },
      { threshold: 0.01 }
    );
    io.observe(canvasEl);
  }

  const onPointerMove = (e) => {
    if (!isVisible) return;
    const rect = canvasEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    targetPtrX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    targetPtrY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    targetActivity = 1.0;
    wakeLoop();
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  const onResize = () => renderFrame();
  window.addEventListener('resize', onResize, { passive: true });

  const readyPromise = (async () => {
    if (!imageUrl) return;
    try {
      const img = await loadImageDecoded(imageUrl);
      if (destroyed) return;
      loadedImg = img;
      if (gl) {
        texEntry = createTextureFromImage(gl, img, { mipmaps: true });
      }
      renderFrame();
    } catch {
      // Fallback handled cleanly by hero <img> underneath
    }
  })();

  return {
    setScroll(p) {
      const next = Math.max(0, Math.min(1, Number(p) || 0));
      if (Math.abs(next - scrollProg) > 0.0001) {
        scrollProg = next;
        renderFrame();
      }
    },
    ready: () => readyPromise,
    destroy() {
      destroyed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      io?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      if (gl) {
        if (texEntry?.texture) gl.deleteTexture(texEntry.texture);
        if (fallbackTex) gl.deleteTexture(fallbackTex);
        if (vao) gl.deleteVertexArray(vao);
        if (program) gl.deleteProgram(program);
      }
    },
  };
}
