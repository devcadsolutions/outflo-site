/**
 * OutFlo® Media Registry & Multi-Angle Crop Generator
 * Uses the bespoke campaign & garment photographs and synthesizes
 * deterministic Front, Fit/Back, Fabric Detail, and On-Body WebP Object URLs
 * for the WebGL2 Liquid-Lens Product Stage and 2.4x optical loupe.
 */

import heroCampaignImg from '../assets/images/hero_outflo_campaign_1796169116904.jpg';
import unalignedTeeImg from '../assets/images/product_unaligned_tee_1796169118235.jpg';
import concreteHoodieImg from '../assets/images/product_concrete_hoodie_1796169118416.jpg';
import transitCargoImg from '../assets/images/product_transit_cargo_1796169119017.jpg';
import staticTeeImg from '../assets/images/product_static_tee_1796169120763.jpg';
import studioCapImg from '../assets/images/product_studio_cap_1796169120192.jpg';

export const MEDIA = {
  heroCampaign: heroCampaignImg,
  unalignedTee: unalignedTeeImg,
  concreteHoodie: concreteHoodieImg,
  transitCargo: transitCargoImg,
  staticTee: staticTeeImg,
  studioCap: studioCapImg,
};

const cropCache = new Map();

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function canvasToObjectUrl(canvas) {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(URL.createObjectURL(blob));
          } else {
            resolve(canvas.toDataURL('image/jpeg', 0.92));
          }
        },
        'image/webp',
        0.9
      );
    } else {
      resolve(canvas.toDataURL('image/jpeg', 0.92));
    }
  });
}

/**
 * Generates a cropped high-resolution WebP Blob object URL from a source photo.
 * crop = { x, y, w, h } in normalized [0..1] coordinates.
 */
export async function getCroppedAssetUrl(src, crop = null, targetAspect = 3 / 4) {
  if (!crop) return src;
  const key = `${src}__${crop.x}_${crop.y}_${crop.w}_${crop.h}_${targetAspect.toFixed(3)}`;
  if (cropCache.has(key)) return cropCache.get(key);

  const job = (async () => {
    try {
      const img = await loadImg(src);
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      if (!iw || !ih) return src;

      const sx = Math.max(0, Math.round(crop.x * iw));
      const sy = Math.max(0, Math.round(crop.y * ih));
      const sw = Math.max(1, Math.min(iw - sx, Math.round(crop.w * iw)));
      const sh = Math.max(1, Math.min(ih - sy, Math.round(crop.h * ih)));

      const outW = 900;
      const outH = Math.round(outW / targetAspect);

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return src;

      const srcAspect = sw / sh;
      let drawW = outW;
      let drawH = outH;
      let dx = 0;
      let dy = 0;
      if (srcAspect > targetAspect) {
        drawH = outH;
        drawW = outH * srcAspect;
        dx = (outW - drawW) * 0.5;
      } else {
        drawW = outW;
        drawH = outW / srcAspect;
        dy = (outH - drawH) * 0.5;
      }

      ctx.fillStyle = '#111111';
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, drawW, drawH);

      return await canvasToObjectUrl(canvas);
    } catch {
      return src;
    }
  })();

  cropCache.set(key, job);
  return job;
}
