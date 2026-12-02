/**
 * OutFlo® — Collection Categories, Community Newsletter & Architectural Footer
 * Features GSAP ScrollTrigger staggered category curtain reveals & opposing parallax,
 * persistent server-backed STAY OUTSIDE dispatch signup, and monumental footer wordmark shutter rise.
 */

import gsap from 'gsap';
import { CATEGORIES } from '../data/catalog.js';
import { setCategoryFilter, openInfoModal, IS_SCREENSHOT_MODE, prefersReducedMotion } from '../state/store.js';
import { createOutfloWordmarkSvg } from '../ui/brandMark.js';

const NEWSLETTER_KEY = 'outflo_newsletter_email_v1';

export function initCategoriesNewsletterFooter({ onNavigateToShop, onScrollToTop } = {}) {
  const categoriesGrid = document.getElementById('categories-grid');
  const newsletterEl = document.getElementById('newsletter');
  const newsletterForm = document.getElementById('newsletter-form');
  const newsletterInput = document.getElementById('newsletter-email');
  const newsletterStatus = document.getElementById('newsletter-status');
  const newsletterSubmit = newsletterForm?.querySelector('button[type="submit"]');
  const footerEl = document.getElementById('of-footer');
  const footerWordmarkSlot = document.getElementById('footer-wordmark-slot');
  const footerTopBtn = document.getElementById('footer-top-btn');
  const infoTriggers = document.querySelectorAll('[data-info-topic]');
  const footerShopLinks = document.querySelectorAll('[data-footer-filter]');

  const catCards = [];

  if (categoriesGrid) {
    categoriesGrid.innerHTML = '';
    CATEGORIES.filter((c) => c.id !== 'all').forEach((cat) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'of-category-card';
      card.setAttribute('aria-label', `Explore ${cat.label}`);
      card.innerHTML = `
        <div class="of-category-card__media">
          <img
            src="${cat.image}"
            alt="${cat.label} collection"
            style="object-position: ${cat.objectPosition};"
            decoding="async"
          />
          <div class="of-category-card__scrim" aria-hidden="true"></div>
        </div>
        <div class="of-category-card__overlay">
          <span class="of-category-card__code">${cat.code}</span>
          <h3 class="of-category-card__title">${cat.label}</h3>
          <p class="of-category-card__desc">${cat.description}</p>
        </div>
      `;
      card.addEventListener('click', () => {
        setCategoryFilter(cat.id);
        onNavigateToShop?.();
      });
      categoriesGrid.appendChild(card);
      catCards.push(card);
    });
  }

  // Restore prior confirmed signup on load
  if (!IS_SCREENSHOT_MODE && newsletterStatus) {
    try {
      const savedEmail = window.localStorage.getItem(NEWSLETTER_KEY);
      if (savedEmail) {
        newsletterStatus.textContent = `REGISTERED — ${savedEmail.toUpperCase()} QUEUED FOR DROP 002 ACCESS.`;
        newsletterStatus.classList.add('is-confirmed');
      }
    } catch {
      // Ignore storage error
    }
  }

  let isSubmittingNewsletter = false;
  newsletterForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmittingNewsletter) return;
    const email = (newsletterInput?.value || '').trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (newsletterStatus) {
        newsletterStatus.textContent = 'Enter a valid email address.';
        newsletterStatus.classList.remove('is-confirmed');
        newsletterStatus.classList.add('is-error');
      }
      newsletterInput?.focus();
      return;
    }

    isSubmittingNewsletter = true;
    if (newsletterSubmit) {
      newsletterSubmit.disabled = true;
      newsletterSubmit.textContent = 'Sending...';
    }

    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Unable to register email.');
      }

      const displayEmail = (data.email || email).toUpperCase();
      if (newsletterStatus) {
        newsletterStatus.textContent =
          data.status === 'already_registered'
            ? `ON LIST — ${displayEmail} ALREADY QUEUED FOR DROP 002.`
            : `REGISTERED — ${displayEmail} QUEUED FOR DROP 002 ACCESS.`;
        newsletterStatus.classList.remove('is-error');
        newsletterStatus.classList.add('is-confirmed');
      }
      try {
        window.localStorage.setItem(NEWSLETTER_KEY, email.toLowerCase());
      } catch {
        // Ignore
      }
      if (newsletterInput) newsletterInput.value = '';
    } catch (err) {
      if (newsletterStatus) {
        newsletterStatus.textContent = err instanceof Error ? err.message : 'Unable to register email.';
        newsletterStatus.classList.remove('is-confirmed');
        newsletterStatus.classList.add('is-error');
      }
    } finally {
      isSubmittingNewsletter = false;
      if (newsletterSubmit) {
        newsletterSubmit.disabled = false;
        newsletterSubmit.textContent = 'Join List';
      }
    }
  });

  if (footerWordmarkSlot) {
    footerWordmarkSlot.innerHTML = '';
    footerWordmarkSlot.appendChild(
      createOutfloWordmarkSvg({ className: 'of-footer__wordmark-svg', decorative: true })
    );
  }

  footerTopBtn?.addEventListener('click', () => onScrollToTop?.());

  infoTriggers.forEach((btn) => {
    btn.addEventListener('click', () => {
      const topic = btn.getAttribute('data-info-topic');
      if (topic) openInfoModal(topic);
    });
  });

  footerShopLinks.forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.getAttribute('data-footer-filter') || 'all';
      setCategoryFilter(filter);
      onNavigateToShop?.();
    });
  });

  const mm = gsap.matchMedia();

  if (!IS_SCREENSHOT_MODE && !prefersReducedMotion()) {
    if (categoriesGrid && catCards.length) {
      catCards.forEach((card, idx) => {
        const img = card.querySelector('.of-category-card__media img');
        const maskStart = idx % 2 === 0 ? 'inset(18% 0% 0% 0%)' : 'inset(0% 0% 18% 0%)';
        gsap.fromTo(
          card,
          { clipPath: maskStart },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            ease: 'none',
            scrollTrigger: {
              trigger: categoriesGrid,
              start: 'top 90%',
              end: 'top 42%',
              scrub: true,
            },
          }
        );

        if (img) {
          const yFrom = idx % 2 === 0 ? -5 : 5;
          const yTo = idx % 2 === 0 ? 5 : -5;
          gsap.fromTo(
            img,
            { scale: 1.16, yPercent: yFrom },
            {
              scale: 1.0,
              yPercent: yTo,
              ease: 'none',
              scrollTrigger: {
                trigger: categoriesGrid,
                start: 'top bottom',
                end: 'bottom top',
                scrub: true,
              },
            }
          );
        }
      });
    }

    if (newsletterEl) {
      const newsTitle = newsletterEl.querySelector('.of-newsletter__title');
      if (newsTitle) {
        gsap.fromTo(
          newsTitle,
          { clipPath: 'inset(0% 100% 0% 0%)', x: -18 },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            x: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: newsletterEl,
              start: 'top 90%',
              end: 'top 46%',
              scrub: true,
            },
          }
        );
      }
    }

    if (footerEl && footerWordmarkSlot) {
      const svg = footerWordmarkSlot.querySelector('.of-footer__wordmark-svg');
      if (svg) {
        gsap.fromTo(
          svg,
          { yPercent: 105, scale: 0.96, opacity: 0.4 },
          {
            yPercent: 0,
            scale: 1.0,
            opacity: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: footerWordmarkSlot,
              start: 'top 98%',
              end: 'bottom bottom',
              scrub: true,
            },
          }
        );
      }
    }
  }

  return {
    destroy() {
      mm.revert();
    },
  };
}
