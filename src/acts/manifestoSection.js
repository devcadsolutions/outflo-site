/**
 * OutFlo® — Act 03: Pinned Monochrome Manifesto Interlude
 * Modeled on Gemini Supply's monochromeSparkInterlude:
 * Expanding Bone White shutter spread, monumental rotating/scaling OutFlo emblem,
 * opposing horizontal display typography tracks, and sequential statement lighting.
 */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BRAND } from '../data/catalog.js';
import { createOutfloWordmarkSvg, createOutfloEmblemSvg } from '../ui/brandMark.js';
import { IS_SCREENSHOT_MODE, prefersReducedMotion } from '../state/store.js';

export function initManifestoSection() {
  const sectionEl = document.getElementById('about');
  const innerEl = sectionEl?.querySelector('.of-manifesto__inner');
  const statementsEl = document.getElementById('manifesto-statements');
  const markSlot = document.getElementById('manifesto-mark-slot');
  const lineTop = sectionEl?.querySelector('.of-manifesto__line--top');
  const lineBottom = sectionEl?.querySelector('.of-manifesto__line--bottom');
  const copyEl = sectionEl?.querySelector('.of-manifesto__copy');

  let giantEmblemSlot = sectionEl?.querySelector('.of-manifesto__giant-emblem');
  if (sectionEl && !giantEmblemSlot) {
    giantEmblemSlot = document.createElement('div');
    giantEmblemSlot.className = 'of-manifesto__giant-emblem';
    giantEmblemSlot.setAttribute('aria-hidden', 'true');
    giantEmblemSlot.appendChild(createOutfloEmblemSvg({ className: 'of-manifesto__giant-svg' }));
    sectionEl.prepend(giantEmblemSlot);
  }

  if (markSlot) {
    markSlot.innerHTML = '';
    markSlot.appendChild(
      createOutfloWordmarkSvg({ className: 'of-manifesto__mark-svg', decorative: true })
    );
  }

  let statementNodes = [];
  if (statementsEl) {
    statementsEl.innerHTML = BRAND.statements
      .map(
        (s, idx) =>
          `<span class="of-manifesto__statement" data-idx="${idx}">0${idx + 1}. ${s}</span>`
      )
      .join('');
    statementNodes = Array.from(statementsEl.querySelectorAll('.of-manifesto__statement'));
  }

  const mm = gsap.matchMedia();

  if (sectionEl && !IS_SCREENSHOT_MODE && !prefersReducedMotion()) {
    mm.add('(min-width: 1024px)', () => {
      // Pre-pin shutter reveal & inner spread entrance
      gsap.fromTo(
        sectionEl,
        { clipPath: 'inset(0% 5% 0% 5%)' },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          ease: 'none',
          scrollTrigger: {
            trigger: sectionEl,
            start: 'top 92%',
            end: 'top 15%',
            scrub: true,
          },
        }
      );

      if (copyEl) {
        gsap.fromTo(
          copyEl,
          { y: 26, opacity: 0.25 },
          {
            y: 0,
            opacity: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: sectionEl,
              start: 'top 78%',
              end: 'top 16%',
              scrub: true,
            },
          }
        );
      }

      // Main pinned Monochrome Interlude scrub (1:1 Lenis synced)
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionEl,
          start: 'top top',
          end: '+=130%',
          pin: true,
          scrub: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            if (!statementNodes.length) return;
            const activeIndex = Math.min(
              statementNodes.length - 1,
              Math.floor(self.progress * statementNodes.length * 1.15)
            );
            statementNodes.forEach((node, idx) => {
              node.classList.toggle('is-lit', idx <= activeIndex);
            });
          },
        },
      });

      if (giantEmblemSlot) {
        tl.fromTo(
          giantEmblemSlot,
          { scale: 0.45, rotation: -18, opacity: 0.08 },
          { scale: 2.35, rotation: 24, opacity: 0.045, ease: 'none' },
          0
        );
      }

      if (lineTop) {
        tl.fromTo(lineTop, { xPercent: -9 }, { xPercent: 3, ease: 'none' }, 0);
      }

      if (lineBottom) {
        tl.fromTo(lineBottom, { xPercent: 9 }, { xPercent: -3, ease: 'none' }, 0);
      }

      if (markSlot) {
        tl.fromTo(markSlot, { scale: 0.85, opacity: 0.6 }, { scale: 1.12, opacity: 1, ease: 'none' }, 0);
      }

      if (innerEl) {
        tl.to(innerEl, { y: -14, ease: 'none' }, 0.65);
      }
    });

    mm.add('(max-width: 1023px)', () => {
      statementNodes.forEach((node) => node.classList.add('is-lit'));
      if (giantEmblemSlot) {
        gsap.fromTo(
          giantEmblemSlot,
          { scale: 0.75, rotation: -12 },
          {
            scale: 1.35,
            rotation: 12,
            ease: 'none',
            scrollTrigger: {
              trigger: sectionEl,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          }
        );
      }
      if (lineTop && lineBottom) {
        gsap.fromTo(
          [lineTop, lineBottom],
          { clipPath: 'inset(0% 0% 100% 0%)', yPercent: 18 },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            yPercent: 0,
            stagger: 0.12,
            ease: 'none',
            scrollTrigger: {
              trigger: sectionEl,
              start: 'top 84%',
              end: 'top 38%',
              scrub: true,
            },
          }
        );
      }
    });
  } else {
    statementNodes.forEach((node) => node.classList.add('is-lit'));
  }

  return {
    getSectionElement: () => sectionEl,
    destroy() {
      mm.revert();
    },
  };
}
