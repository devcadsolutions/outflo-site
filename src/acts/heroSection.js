/**
 * OutFlo® — Act 01: Interactive WebGL2 Optical Hero + Shutter Curtain Sequence
 * Replicates Gemini Supply's Act 1 Hero choreography:
 * Clipped baseline entrance reveals, pointer-reactive WebGL2 displacement,
 * and pinned scroll-scrubbed shutter framing + opposing headline split.
 */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BRAND } from '../data/catalog.js';
import { MEDIA } from '../data/media.js';
import { createOutfloHeroCanvas } from '../webgl/outfloHeroCanvas.js';
import { IS_SCREENSHOT_MODE, prefersReducedMotion, openProductStage } from '../state/store.js';

export function initHeroSection({ onExploreDrop, onViewCampaign } = {}) {
  const sectionEl = document.getElementById('hero');
  const mediaWrap = sectionEl?.querySelector('.of-hero__media');
  const canvasEl = document.getElementById('hero-webgl-canvas');
  const mediaImg = document.getElementById('hero-campaign-img');
  const metaEl = document.getElementById('hero-meta');
  const exploreBtn = document.getElementById('hero-explore-btn');
  const campaignBtn = document.getElementById('hero-campaign-btn');
  const inspectTrigger = document.getElementById('hero-inspect-trigger');
  const wordLeft = sectionEl?.querySelector('.of-hero__word--left');
  const wordRight = sectionEl?.querySelector('.of-hero__word--right');
  const subrowEl = sectionEl?.querySelector('.of-hero__subrow');
  const topRowEl = sectionEl?.querySelector('.of-hero__top-row');
  const scrollHintEl = sectionEl?.querySelector('.of-hero__scroll-hint');

  if (mediaImg) {
    mediaImg.src = MEDIA.heroCampaign;
  }
  if (metaEl) {
    metaEl.textContent = BRAND.metadata;
  }

  exploreBtn?.addEventListener('click', () => onExploreDrop?.());
  campaignBtn?.addEventListener('click', () => onViewCampaign?.());
  inspectTrigger?.addEventListener('click', () => openProductStage('05', 0));

  const heroCanvas = createOutfloHeroCanvas(canvasEl, {
    imageUrl: MEDIA.heroCampaign,
    isScreenshotMode: IS_SCREENSHOT_MODE,
    reducedMotion: prefersReducedMotion(),
  });

  const mm = gsap.matchMedia();

  if (sectionEl && !IS_SCREENSHOT_MODE && !prefersReducedMotion()) {
    // Crisp Supply-style shutter unmask entrance rather than generic fade
    if (wordLeft && wordRight) {
      gsap.fromTo(
        [wordLeft, wordRight],
        { clipPath: 'inset(0% 0% 100% 0%)', yPercent: 28 },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          yPercent: 0,
          duration: 0.95,
          stagger: 0.1,
          ease: 'expo.out',
          clearProps: 'clipPath,transform',
        }
      );
    }

    if (topRowEl && subrowEl) {
      gsap.fromTo(
        [topRowEl, subrowEl],
        { y: 18, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.85,
          delay: 0.14,
          stagger: 0.08,
          ease: 'expo.out',
        }
      );
    }

    // Desktop pinned Supply choreography: shutter compression + opposing kinetic headline dispersion
    mm.add('(min-width: 1024px)', () => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionEl,
          start: 'top top',
          end: '+=120%',
          pin: true,
          scrub: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            heroCanvas.setScroll(self.progress);
          },
        },
      });

      if (mediaWrap) {
        tl.fromTo(
          mediaWrap,
          { clipPath: 'inset(0% 0% 0% 0%)', scale: 1 },
          { clipPath: 'inset(5% 3.5% 5% 3.5%)', scale: 1.06, ease: 'power1.inOut' },
          0.35
        );
      }
      if (wordLeft) {
        tl.to(
          wordLeft,
          { xPercent: -12, y: -42, scale: 1.05, opacity: 0, ease: 'power1.inOut', immediateRender: false },
          0.12
        );
      }
      if (wordRight) {
        tl.to(
          wordRight,
          { xPercent: 12, y: -26, scale: 1.05, opacity: 0, ease: 'power1.inOut', immediateRender: false },
          0.12
        );
      }
      if (subrowEl) {
        tl.to(subrowEl, { y: -32, opacity: 0, ease: 'power1.inOut', immediateRender: false }, 0.06);
      }
      if (topRowEl) {
        tl.to(topRowEl, { y: -20, opacity: 0, ease: 'power1.inOut', immediateRender: false }, 0.14);
      }
      if (scrollHintEl) {
        tl.to(scrollHintEl, { opacity: 0, y: 14, ease: 'none', immediateRender: false }, 0);
      }
    });

    // Mobile / Tablet: smooth unpinned scroll-scrubbed zoom + dispersion
    mm.add('(max-width: 1023px)', () => {
      ScrollTrigger.create({
        trigger: sectionEl,
        start: 'top top',
        end: 'bottom top',
        scrub: true,
        onUpdate: (self) => heroCanvas.setScroll(self.progress),
      });
    });
  }

  return {
    getSectionElement: () => sectionEl,
    ready: () => heroCanvas.ready(),
    destroy() {
      mm.revert();
      heroCanvas.destroy();
    },
  };
}
