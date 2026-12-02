/**
 * OutFlo® — Act 02: Full-Bleed Pinned Kinetic Garment Showcases
 * Modeled directly on Gemini Supply's apparelShowcases & objectShowcases:
 * 100vw x 100dvh atmospheric backdrop + monumental kinetic background wordmark +
 * opposing vertical parallax dual-plate shutter reveals + mid-pin macro wipe + masked copy.
 */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { PRODUCTS_BY_ID } from '../data/catalog.js';
import { getCroppedAssetUrl } from '../data/media.js';
import { initPieceActionBar } from '../ui/pieceActionBar.js';
import { IS_SCREENSHOT_MODE, prefersReducedMotion, openProductStage } from '../state/store.js';

const SHOWCASE_SEQUENCE = [
  {
    actIndex: '01',
    productId: '05',
    marquee: 'AFTER HOURS',
    kicker: 'ACT 01 / NOCTURNAL SHELL',
    headline: 'After Hours Jacket',
    note: '3-layer matte water-repellent tech twill cut wide for nocturnal urban transit.',
    mainCrop: { x: 0.25, y: 0.02, w: 0.50, h: 0.96 },
    detailA: { x: 0.34, y: 0.16, w: 0.34, h: 0.44 },
    detailB: { x: 0.45, y: 0.22, w: 0.22, h: 0.34 },
  },
  {
    actIndex: '02',
    productId: '02',
    marquee: 'CONCRETE BOX',
    kicker: 'ACT 02 / ARCHITECTURAL FLEECE',
    headline: 'Concrete Box Hoodie',
    note: '520 GSM unbleached loopback cotton with double-lined hood and exposed flatlock seams.',
    mainCrop: null,
    detailA: { x: 0.18, y: 0.20, w: 0.62, h: 0.48 },
    detailB: { x: 0.32, y: 0.34, w: 0.36, h: 0.34 },
  },
  {
    actIndex: '03',
    productId: '03',
    marquee: 'TRANSIT CARGO',
    kicker: 'ACT 03 / UTILITY TROUSER',
    headline: 'Transit Utility Cargo',
    note: 'Garment-washed military olive ripstop engineered with bellows pockets and tension straps.',
    mainCrop: null,
    detailA: { x: 0.22, y: 0.16, w: 0.56, h: 0.46 },
    detailB: { x: 0.46, y: 0.20, w: 0.34, h: 0.34 },
  },
  {
    actIndex: '04',
    productId: '01',
    marquee: 'UNALIGNED TEE',
    kicker: 'ACT 04 / ENZYME JERSEY',
    headline: 'Unaligned Heavyweight Tee',
    note: '320 GSM combed carbon black jersey featuring reinforced collar and tonal chest stitch.',
    mainCrop: null,
    detailA: { x: 0.20, y: 0.14, w: 0.58, h: 0.48 },
    detailB: { x: 0.34, y: 0.24, w: 0.34, h: 0.34 },
  },
];

export function initFeaturedShowcase() {
  const sectionEl = document.getElementById('showcase');
  const trackEl = document.getElementById('showcase-track');
  const barEl = document.getElementById('piece-action-bar');

  const actionBar = initPieceActionBar(barEl);
  const scenes = [];

  if (trackEl) {
    trackEl.innerHTML = '';
    SHOWCASE_SEQUENCE.forEach((item, idx) => {
      const product = PRODUCTS_BY_ID[item.productId];
      if (!product) return;

      const isAlt = idx % 2 === 1;
      const scene = document.createElement('article');
      scene.className = `of-showcase-act${isAlt ? ' of-showcase-act--alt' : ''}`;
      scene.dataset.productId = product.id;

      scene.innerHTML = `
        <div class="of-showcase-act__backdrop" aria-hidden="true">
          <img
            class="of-showcase-act__backdrop-img"
            src="${product.primaryImage}"
            alt=""
            decoding="async"
          />
          <div class="of-showcase-act__backdrop-scrim"></div>
        </div>

        <div class="of-showcase-act__marquee" aria-hidden="true">${item.marquee}</div>

        <div class="of-showcase-act__stage">
          <div class="of-showcase-act__copy">
            <div class="of-showcase-act__meta-row">
              <span class="of-showcase-act__plate-tag">STUDY ${item.actIndex} / 04 · ${product.code}</span>
              <span class="of-showcase-act__price">${product.priceFormatted}</span>
            </div>
            <span class="of-showcase-act__kicker">${item.kicker}</span>
            <h2 class="of-showcase-act__title">${item.headline}</h2>
            <p class="of-showcase-act__note">${item.note}</p>
            <div class="of-showcase-act__footer">
              <div class="of-showcase-act__specs">
                <span>${product.weight}</span>
                <span aria-hidden="true">/</span>
                <span>${product.fit}</span>
              </div>
              <button type="button" class="of-showcase-act__btn of-pressable">
                Inspect Garment ↗
              </button>
            </div>
          </div>

          <div class="of-showcase-act__plates">
            <div class="of-showcase-act__plate-main" role="button" tabindex="0" aria-label="Inspect ${product.title}">
              <img
                class="of-showcase-act__main-img"
                src="${product.primaryImage}"
                alt="${product.title} full silhouette"
                decoding="async"
              />
            </div>

            <div class="of-showcase-act__plate-detail" role="button" tabindex="0" aria-label="Inspect ${product.title} fabric detail">
              <img
                class="of-showcase-act__detail-img of-showcase-act__detail-img--a"
                src="${product.primaryImage}"
                alt="${product.title} construction detail"
                decoding="async"
              />
              <img
                class="of-showcase-act__detail-img of-showcase-act__detail-img--b"
                src="${product.primaryImage}"
                alt="${product.title} fabric macro"
                decoding="async"
              />
              <span class="of-showcase-act__detail-label">MACRO / TEXTURE</span>
            </div>
          </div>
        </div>

        <div class="of-showcase-act__progress-rail" aria-hidden="true">
          <span class="of-showcase-act__progress-fill"></span>
        </div>
      `;

      const mainImg = scene.querySelector('.of-showcase-act__main-img');
      const detailA = scene.querySelector('.of-showcase-act__detail-img--a');
      const detailB = scene.querySelector('.of-showcase-act__detail-img--b');
      const inspectBtn = scene.querySelector('.of-showcase-act__btn');
      const mainPlate = scene.querySelector('.of-showcase-act__plate-main');
      const detailPlate = scene.querySelector('.of-showcase-act__plate-detail');

      if (mainImg && item.mainCrop) {
        getCroppedAssetUrl(product.primaryImage, item.mainCrop, 3 / 4).then((u) => {
          mainImg.src = u;
        });
      }
      if (detailA && item.detailA) {
        getCroppedAssetUrl(product.primaryImage, item.detailA, 4 / 5).then((u) => {
          detailA.src = u;
        });
      }
      if (detailB && item.detailB) {
        getCroppedAssetUrl(product.primaryImage, item.detailB, 4 / 5).then((u) => {
          detailB.src = u;
        });
      }

      const openThis = () => openProductStage(product.id, 0);
      inspectBtn?.addEventListener('click', openThis);
      mainPlate?.addEventListener('click', openThis);
      detailPlate?.addEventListener('click', openThis);
      [mainPlate, detailPlate].forEach((el) => {
        el?.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openThis();
          }
        });
      });

      trackEl.appendChild(scene);
      scenes.push({ scene, productId: product.id, isAlt });
    });
  }

  const mm = gsap.matchMedia();

  if (sectionEl && !IS_SCREENSHOT_MODE && !prefersReducedMotion()) {
    ScrollTrigger.create({
      trigger: sectionEl,
      start: 'top 60%',
      end: 'bottom 40%',
      onEnter: () => actionBar.setVisible(true),
      onEnterBack: () => actionBar.setVisible(true),
      onLeave: () => actionBar.setVisible(false),
      onLeaveBack: () => actionBar.setVisible(false),
    });

    // Desktop: Full-bleed Gemini Supply multi-layer pinned sequence
    mm.add('(min-width: 1024px)', () => {
      scenes.forEach(({ scene, productId, isAlt }) => {
        const backdropImg = scene.querySelector('.of-showcase-act__backdrop-img');
        const marqueeEl = scene.querySelector('.of-showcase-act__marquee');
        const copyEl = scene.querySelector('.of-showcase-act__copy');
        const titleEl = scene.querySelector('.of-showcase-act__title');
        const mainPlate = scene.querySelector('.of-showcase-act__plate-main');
        const mainImg = scene.querySelector('.of-showcase-act__main-img');
        const detailPlate = scene.querySelector('.of-showcase-act__plate-detail');
        const detailB = scene.querySelector('.of-showcase-act__detail-img--b');
        const progFill = scene.querySelector('.of-showcase-act__progress-fill');

        // Pre-pin shutter reveal as each act scrolls into frame
        if (mainPlate) {
          gsap.fromTo(
            mainPlate,
            { clipPath: 'inset(100% 0% 0% 0%)' },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              ease: 'none',
              scrollTrigger: {
                trigger: scene,
                start: 'top 92%',
                end: 'top 14%',
                scrub: true,
              },
            }
          );
        }

        if (titleEl) {
          gsap.fromTo(
            titleEl,
            { clipPath: 'inset(0% 0% 100% 0%)', yPercent: 24 },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              yPercent: 0,
              ease: 'none',
              scrollTrigger: {
                trigger: scene,
                start: 'top 85%',
                end: 'top 18%',
                scrub: true,
              },
            }
          );
        }

        // Extended pinned choreography inside 100vw x 100dvh frame
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: scene,
            start: 'top top',
            end: '+=155%',
            pin: true,
            scrub: true,
            anticipatePin: 1,
            onEnter: () => actionBar.setProduct(productId),
            onEnterBack: () => actionBar.setProduct(productId),
          },
        });

        if (backdropImg) {
          tl.fromTo(
            backdropImg,
            { scale: 1.18, yPercent: -4 },
            { scale: 1.0, yPercent: 4, ease: 'none' },
            0
          );
        }

        if (marqueeEl) {
          const startX = isAlt ? -14 : 14;
          const endX = isAlt ? 16 : -16;
          tl.fromTo(marqueeEl, { xPercent: startX }, { xPercent: endX, ease: 'none' }, 0);
        }

        if (mainPlate) {
          tl.fromTo(mainPlate, { y: 42 }, { y: -48, ease: 'none' }, 0);
        }

        if (mainImg) {
          tl.fromTo(mainImg, { scale: 1.15 }, { scale: 1.0, ease: 'none' }, 0);
        }

        if (detailPlate) {
          const wipeFrom = isAlt ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)';
          tl.fromTo(
            detailPlate,
            { clipPath: wipeFrom, y: -42 },
            { clipPath: 'inset(0% 0% 0% 0%)', y: 48, ease: 'power1.inOut' },
            0.08
          );
        }

        if (detailB) {
          tl.fromTo(
            detailB,
            { clipPath: 'inset(100% 0% 0% 0%)', scale: 1.12 },
            { clipPath: 'inset(0% 0% 0% 0%)', scale: 1.0, ease: 'power1.inOut' },
            0.42
          );
        }

        if (copyEl) {
          tl.fromTo(copyEl, { y: 24 }, { y: -20, ease: 'none' }, 0);
        }

        if (progFill) {
          tl.fromTo(progFill, { scaleX: 0 }, { scaleX: 1, ease: 'none' }, 0);
        }
      });
    });

    // Mobile / Tablet: Smooth unpinned multi-plate shutter wipes & counter parallax
    mm.add('(max-width: 1023px)', () => {
      scenes.forEach(({ scene, productId }) => {
        const mainPlate = scene.querySelector('.of-showcase-act__plate-main');
        const detailPlate = scene.querySelector('.of-showcase-act__plate-detail');
        const detailB = scene.querySelector('.of-showcase-act__detail-img--b');
        const marqueeEl = scene.querySelector('.of-showcase-act__marquee');

        ScrollTrigger.create({
          trigger: scene,
          start: 'top 60%',
          end: 'bottom 40%',
          onEnter: () => actionBar.setProduct(productId),
          onEnterBack: () => actionBar.setProduct(productId),
        });

        if (mainPlate) {
          gsap.fromTo(
            mainPlate,
            { clipPath: 'inset(14% 0% 0% 0%)' },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              ease: 'none',
              scrollTrigger: {
                trigger: mainPlate,
                start: 'top 90%',
                end: 'top 42%',
                scrub: true,
              },
            }
          );
        }

        if (detailPlate && detailB) {
          gsap.fromTo(
            detailB,
            { clipPath: 'inset(100% 0% 0% 0%)' },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              ease: 'none',
              scrollTrigger: {
                trigger: detailPlate,
                start: 'top 78%',
                end: 'bottom 45%',
                scrub: true,
              },
            }
          );
        }

        if (marqueeEl) {
          gsap.fromTo(
            marqueeEl,
            { xPercent: 8 },
            {
              xPercent: -10,
              ease: 'none',
              scrollTrigger: {
                trigger: scene,
                start: 'top bottom',
                end: 'bottom top',
                scrub: true,
              },
            }
          );
        }
      });
    });
  }

  return {
    getSectionElement: () => sectionEl,
    destroy() {
      mm.revert();
      actionBar.destroy();
    },
  };
}
