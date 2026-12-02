/**
 * OutFlo® — Act 04: Editorial Lookbook Spread (FIELD NOTES / 001)
 * Modeled on Gemini Supply's act4Spread:
 * Full-width expanding shutter curtain on Hero Plate 01, alternating directional wipes
 * across Plates 02–05, deep multi-speed vertical parallax, and counter-zoomed film prints.
 */

import gsap from 'gsap';
import { LOOKBOOK_PLATES, PRODUCTS_BY_ID } from '../data/catalog.js';
import { openProductStage, IS_SCREENSHOT_MODE, prefersReducedMotion } from '../state/store.js';

const SHUTTER_MASKS = [
  'inset(0% 9% 0% 9%)',
  'inset(18% 0% 0% 0%)',
  'inset(0% 16% 0% 0%)',
  'inset(0% 0% 18% 0%)',
  'inset(0% 0% 0% 16%)',
];

export function initLookbookSection() {
  const sectionEl = document.getElementById('lookbook');
  const galleryEl = document.getElementById('lookbook-gallery');

  const plateEls = [];

  if (galleryEl) {
    galleryEl.innerHTML = '';
    LOOKBOOK_PLATES.forEach((plate, idx) => {
      const product = PRODUCTS_BY_ID[plate.productId];
      const article = document.createElement('article');
      article.className = `of-lookbook-plate ${plate.spanClass}`;
      article.setAttribute('role', 'button');
      article.setAttribute('tabindex', '0');
      article.setAttribute('aria-label', `${plate.index}. ${plate.title} — Inspect ${product?.title || 'Garment'}`);

      article.innerHTML = `
        <div class="of-lookbook-plate__header">
          <span class="of-lookbook-plate__index">PLATE ${plate.index}</span>
          <span class="of-lookbook-plate__code">${product?.code || ''}</span>
        </div>
        <div class="of-lookbook-plate__media" style="aspect-ratio: ${plate.aspect};">
          <img
            src="${plate.image}"
            alt="${plate.title}"
            class="of-lookbook-plate__img"
            decoding="async"
          />
        </div>
        <div class="of-lookbook-plate__footer">
          <div class="of-lookbook-plate__title">${plate.title}</div>
          <p class="of-lookbook-plate__caption">${plate.caption}</p>
        </div>
      `;

      const openPlate = () => {
        if (product) openProductStage(product.id, 0);
      };

      article.addEventListener('click', openPlate);
      article.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openPlate();
        }
      });

      galleryEl.appendChild(article);
      plateEls.push({ el: article, parallaxY: plate.parallaxY, idx });
    });
  }

  const mm = gsap.matchMedia();
  if (sectionEl && !IS_SCREENSHOT_MODE && !prefersReducedMotion()) {
    plateEls.forEach(({ el, idx }) => {
      const media = el.querySelector('.of-lookbook-plate__media');
      const img = el.querySelector('.of-lookbook-plate__img');
      const startMask = SHUTTER_MASKS[idx % SHUTTER_MASKS.length];

      if (media) {
        gsap.fromTo(
          media,
          { clipPath: startMask },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            ease: 'none',
            scrollTrigger: {
              trigger: el,
              start: 'top 90%',
              end: 'top 34%',
              scrub: true,
            },
          }
        );
      }

      if (img) {
        gsap.fromTo(
          img,
          { scale: 1.18 },
          {
            scale: 1.0,
            ease: 'none',
            scrollTrigger: {
              trigger: el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          }
        );
      }
    });

    mm.add('(min-width: 1024px)', () => {
      plateEls.forEach(({ el, parallaxY, idx }) => {
        const travel = idx === 0 ? 18 : parallaxY * 2.4;
        gsap.fromTo(
          el,
          { y: -travel },
          {
            y: travel,
            ease: 'none',
            scrollTrigger: {
              trigger: el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          }
        );
      });
    });
  }

  return {
    getSectionElement: () => sectionEl,
    destroy() {
      mm.revert();
    },
  };
}
