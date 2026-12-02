/**
 * OutFlo® Minimal Editorial Top Navigation (3-Zone Top Bar Contract)
 * Zone 1: Custom OUTFLO® wordmark
 * Zone 2: Shop · Collections · Lookbook · About (single-line text links)
 * Zone 3: Search + Bag [ 00 ]
 */

import {
  subscribeBag,
  toggleBagDrawer,
  openSearchModal,
  IS_SCREENSHOT_MODE,
  prefersReducedMotion,
} from '../state/store.js';
import { createOutfloWordmarkSvg } from './brandMark.js';
import { handleFocusTrapKeydown } from './focusTrap.js';

export function initHud({ createOdometer, onScrollToTop, onNavigateSection, onMobileMenuChange }) {
  const hudEl = document.getElementById('of-hud');
  const brandBtn = document.getElementById('hud-brand-btn');
  const brandSlot = document.getElementById('hud-brand-slot');
  const bagBtn = document.getElementById('hud-bag-btn');
  const bagCountEl = document.getElementById('hud-bag-count');
  const searchBtn = document.getElementById('hud-search-btn');
  const menuToggleBtn = document.getElementById('hud-menu-btn');
  const mobileDrawer = document.getElementById('of-mobile-menu');
  const mobileCloseBtn = document.getElementById('mobile-menu-close');
  const navLinks = document.querySelectorAll('[data-nav-target]');

  if (brandSlot) {
    brandSlot.innerHTML = '';
    brandSlot.appendChild(createOutfloWordmarkSvg({ className: 'of-wordmark-svg' }));
  }

  const countOdometer = bagCountEl && createOdometer ? createOdometer(bagCountEl, '00') : null;
  let initializedBag = false;

  const unsubBag = subscribeBag((snapshot) => {
    if (countOdometer) {
      countOdometer.setValue(snapshot.countPadded, !initializedBag);
    } else if (bagCountEl) {
      bagCountEl.textContent = snapshot.countPadded;
    }
    if (bagBtn) {
      bagBtn.setAttribute(
        'aria-label',
        `Open shopping bag, ${snapshot.count} ${snapshot.count === 1 ? 'item' : 'items'}`
      );
    }
    initializedBag = true;
  });

  function setMobileMenuOpen(open) {
    if (!mobileDrawer || !menuToggleBtn) return;
    mobileDrawer.classList.toggle('is-open', open);
    mobileDrawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    menuToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.classList.toggle('is-menu-open', open);
    onMobileMenuChange?.(open);
    if (open) {
      mobileCloseBtn?.focus({ preventScroll: true });
    }
  }

  const progressEl = document.getElementById('hud-scroll-progress');

  const onScroll = () => {
    if (!hudEl) return;
    hudEl.classList.toggle('is-scrolled', window.scrollY > 36);
    if (progressEl) {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      progressEl.style.transform = `scaleX(${pct.toFixed(4)})`;
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  brandBtn?.addEventListener('click', () => {
    setMobileMenuOpen(false);
    onScrollToTop?.();
  });

  bagBtn?.addEventListener('click', () => {
    setMobileMenuOpen(false);
    toggleBagDrawer(IS_SCREENSHOT_MODE || prefersReducedMotion());
  });

  searchBtn?.addEventListener('click', () => {
    setMobileMenuOpen(false);
    openSearchModal();
  });

  menuToggleBtn?.addEventListener('click', () => {
    const isOpen = mobileDrawer?.classList.contains('is-open');
    setMobileMenuOpen(!isOpen);
  });

  mobileCloseBtn?.addEventListener('click', () => {
    setMobileMenuOpen(false);
    menuToggleBtn?.focus({ preventScroll: true });
  });

  navLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = link.getAttribute('data-nav-target');
      setMobileMenuOpen(false);
      if (targetId === 'search') {
        openSearchModal();
        return;
      }
      onNavigateSection?.(targetId);
    });
  });

  const onKeyDown = (e) => {
    if (!mobileDrawer?.classList.contains('is-open')) return;
    if (e.key === 'Escape') {
      setMobileMenuOpen(false);
      menuToggleBtn?.focus({ preventScroll: true });
      return;
    }
    handleFocusTrapKeydown(mobileDrawer, e);
  };
  window.addEventListener('keydown', onKeyDown);

  return {
    destroy() {
      unsubBag();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
