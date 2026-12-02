/**
 * OutFlo® — Main Application Orchestrator
 * Coordinates self-hosted typography, Lenis smooth scroll, GSAP ScrollTrigger,
 * live server inventory hydration, Navigation HUD, Campaign Hero, Kinetic Showcase,
 * Drop 001 Catalog, Manifesto, Field Notes Lookbook, Categories, Newsletter,
 * Product Stage, Bag Drawer, Search, Client Care Modals, and inert focus isolation.
 */

import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles/main.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import {
  IS_SCREENSHOT_MODE,
  SCREENSHOT_PRODUCT,
  INITIAL_CATEGORY,
  INITIAL_STAGE_PRODUCT,
  INITIAL_STAGE_SHOT,
  prefersReducedMotion,
  openProductStage,
  fetchInventory,
  subscribeDrawer,
  subscribeStage,
  subscribeSearch,
  subscribeInfoModal,
} from './state/store.js';

import { createLiquidLensViewer } from './webgl/liquidLensCanvas.js';
import { createOdometer } from './ui/odometer.js';
import { initFilmGrain } from './ui/filmGrain.js';
import { initHud } from './ui/hud.js';
import { initProductStage } from './ui/productStage.js';
import { initBagDrawer } from './ui/bagDrawer.js';
import { initSearchModal } from './ui/searchModal.js';
import { initInfoModal } from './ui/infoModal.js';

import { initHeroSection } from './acts/heroSection.js';
import { initFeaturedShowcase } from './acts/featuredShowcase.js';
import { initDropSection } from './acts/dropSection.js';
import { initManifestoSection } from './acts/manifestoSection.js';
import { initLookbookSection } from './acts/lookbookSection.js';
import { initCategoriesNewsletterFooter } from './acts/categoriesNewsletterFooter.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

function getDocumentTop(el) {
  if (!el) return 0;
  const flowEl = el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : el;
  return flowEl.getBoundingClientRect().top + window.scrollY;
}

async function boot() {
  initFilmGrain();

  const mainEl = document.getElementById('of-main');
  const footerEl = document.getElementById('of-footer');
  const hudEl = document.getElementById('of-hud');

  let lenis = null;
  if (!IS_SCREENSHOT_MODE && !prefersReducedMotion()) {
    lenis = new Lenis({
      lerp: 0.085,
      wheelMultiplier: 0.95,
      smoothWheel: true,
      syncTouch: false,
    });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);
  }

  function scrollToY(y) {
    if (lenis) {
      lenis.scrollTo(y, { duration: 0.9 });
    } else {
      window.scrollTo({ top: y, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
  }

  function scrollToSection(id) {
    if (!id || id === 'top') {
      scrollToY(0);
      return;
    }
    const target = document.getElementById(id);
    if (target) {
      const isPinnedDesktop =
        window.innerWidth >= 1024 && (id === 'showcase' || id === 'about');
      const offset = isPinnedDesktop ? 0 : 56;
      scrollToY(Math.max(0, getDocumentTop(target) - offset));
    }
  }

  let isStageOpen = false;
  let isDrawerOpen = false;
  let isSearchOpen = false;
  let isInfoOpen = false;
  let isMobileMenuOpen = false;

  function syncBackgroundIsolation() {
    const modalLocked = isStageOpen || isDrawerOpen || isSearchOpen || isInfoOpen;
    const anyOverlayOpen = modalLocked || isMobileMenuOpen;

    document.body.classList.toggle('is-scroll-locked', modalLocked);
    if (lenis) {
      if (anyOverlayOpen) lenis.stop();
      else lenis.start();
    }

    if (mainEl) {
      mainEl.inert = anyOverlayOpen;
      mainEl.setAttribute('aria-hidden', anyOverlayOpen ? 'true' : 'false');
    }
    if (footerEl) {
      footerEl.inert = anyOverlayOpen;
      footerEl.setAttribute('aria-hidden', anyOverlayOpen ? 'true' : 'false');
    }
    if (hudEl) {
      hudEl.inert = anyOverlayOpen;
      hudEl.setAttribute('aria-hidden', anyOverlayOpen ? 'true' : 'false');
    }
  }

  initHud({
    createOdometer,
    onScrollToTop: () => scrollToY(0),
    onNavigateSection: (id) => scrollToSection(id),
    onMobileMenuChange: (open) => {
      isMobileMenuOpen = Boolean(open);
      syncBackgroundIsolation();
    },
  });

  const productStage = initProductStage(document.getElementById('product-stage-root'), {
    createLiquidLensViewer,
  });

  initBagDrawer(document.getElementById('bag-drawer-root'), {
    onExploreCatalog: () => scrollToSection('shop'),
  });

  initSearchModal(document.getElementById('search-modal-root'), {
    onNavigateShop: () => scrollToSection('shop'),
  });

  initInfoModal(document.getElementById('info-modal-root'));

  subscribeStage((st) => {
    isStageOpen = st.open;
    syncBackgroundIsolation();
  });
  subscribeDrawer((dr) => {
    isDrawerOpen = dr.open;
    syncBackgroundIsolation();
  });
  subscribeSearch((open) => {
    isSearchOpen = open;
    syncBackgroundIsolation();
  });
  subscribeInfoModal((topic) => {
    isInfoOpen = Boolean(topic);
    syncBackgroundIsolation();
  });

  const hero = initHeroSection({
    onExploreDrop: () => scrollToSection('shop'),
    onViewCampaign: () => scrollToSection('showcase'),
  });

  initFeaturedShowcase();
  initDropSection();
  initManifestoSection();
  initLookbookSection();
  initCategoriesNewsletterFooter({
    onNavigateToShop: () => scrollToSection('shop'),
    onScrollToTop: () => scrollToY(0),
  });

  await Promise.all([document.fonts.ready, hero.ready(), fetchInventory()]);
  ScrollTrigger.refresh();
  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });

  if (IS_SCREENSHOT_MODE) {
    if (SCREENSHOT_PRODUCT) {
      openProductStage(SCREENSHOT_PRODUCT, 0, true);
      await productStage.ready();
    }
    gsap.ticker.sleep();
    window.requestAnimationFrame(() => {
      document.body.id = 'screenshot-ready';
    });
  } else if (INITIAL_STAGE_PRODUCT) {
    openProductStage(INITIAL_STAGE_PRODUCT, INITIAL_STAGE_SHOT, true);
  } else if (INITIAL_CATEGORY && INITIAL_CATEGORY !== 'all') {
    window.requestAnimationFrame(() => scrollToSection('shop'));
  }
}

boot().catch((err) => {
  console.warn('[OutFlo] Boot warning:', err);
});
