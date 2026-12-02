/**
 * OutFlo® — DROP 001 — UNALIGNED
 * Curated 6-product storefront grid with live category filtering,
 * scrubbed Supply-style shutter image reveals, live stock checks,
 * ScrollTrigger height recalculation on filter, and Product Stage launch.
 */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CATEGORIES, PRODUCTS } from '../data/catalog.js';
import { getCroppedAssetUrl } from '../data/media.js';
import {
  addItemToBag,
  openProductStage,
  subscribeCategoryFilter,
  subscribeInventory,
  getTotalProductStock,
  getStockFor,
  setCategoryFilter,
  IS_SCREENSHOT_MODE,
  prefersReducedMotion,
} from '../state/store.js';

export function initDropSection() {
  const sectionEl = document.getElementById('shop');
  const filtersEl = document.getElementById('drop-filters');
  const gridEl = document.getElementById('drop-grid');
  const countLabelEl = document.getElementById('drop-count-label');

  const filterButtons = [];

  if (filtersEl) {
    filtersEl.innerHTML = '';
    CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'of-filter-tab';
      btn.dataset.category = cat.id;
      btn.textContent = cat.label;
      btn.addEventListener('click', () => {
        setCategoryFilter(cat.id);
      });
      filtersEl.appendChild(btn);
      filterButtons.push(btn);
    });
  }

  const cardRecords = [];

  if (gridEl) {
    gridEl.innerHTML = '';
    PRODUCTS.forEach((product) => {
      const card = document.createElement('article');
      card.className = 'of-product-card';
      card.dataset.category = product.category;
      card.id = `product-card-${product.id}`;
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', `${product.title}, ${product.priceFormatted}`);

      card.innerHTML = `
        <div class="of-product-card__media">
          <img
            class="of-product-card__img of-product-card__img--primary"
            src="${product.primaryImage}"
            alt="${product.title} — ${product.category}"
            style="object-position: ${product.primaryPos};"
            decoding="async"
          />
          <img
            class="of-product-card__img of-product-card__img--hover"
            src="${product.primaryImage}"
            alt="${product.title} detail view"
            decoding="async"
          />
        </div>
        <div class="of-product-card__meta">
          <div class="of-product-card__top">
            <span class="of-product-card__code">${product.code}</span>
            <span class="of-product-card__cat">${product.category}</span>
          </div>
          <div class="of-product-card__bottom">
            <h3 class="of-product-card__title">${product.title}</h3>
            <div class="of-product-card__right">
              <span class="of-product-card__price">${product.priceFormatted}</span>
              <button
                type="button"
                class="of-product-card__add of-pressable"
                id="quick-add-${product.id}"
                aria-label="Add ${product.title} to bag"
              >+ Bag</button>
            </div>
          </div>
        </div>
      `;

      const hoverImg = card.querySelector('.of-product-card__img--hover');
      if (hoverImg && product.hoverCrop) {
        getCroppedAssetUrl(product.primaryImage, product.hoverCrop, 3 / 4).then((croppedUrl) => {
          hoverImg.src = croppedUrl;
        });
      }

      const quickBtn = card.querySelector('.of-product-card__add');
      let feedbackTimer = 0;
      quickBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const availableDefault = getStockFor(product.id, product.defaultSize);
        const targetSize =
          availableDefault > 0
            ? product.defaultSize
            : product.sizes.find((s) => getStockFor(product.id, s) > 0) || product.defaultSize;
        const ok = addItemToBag(product.id, targetSize, 1);
        window.clearTimeout(feedbackTimer);
        if (!ok) {
          quickBtn.textContent = 'Maxed';
        } else {
          quickBtn.textContent = 'Added';
          quickBtn.classList.add('is-added');
        }
        if (!IS_SCREENSHOT_MODE && !prefersReducedMotion()) {
          feedbackTimer = window.setTimeout(() => {
            syncCardStock(card, product, quickBtn);
          }, 950);
        }
      });

      card.addEventListener('click', () => {
        openProductStage(product.id, 0);
      });

      card.addEventListener('keydown', (e) => {
        if (e.target === quickBtn) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openProductStage(product.id, 0);
        }
      });

      gridEl.appendChild(card);
      cardRecords.push({ card, product, quickBtn });
    });
  }

  function syncCardStock(card, product, quickBtn) {
    if (!quickBtn) return;
    const total = getTotalProductStock(product.id);
    if (total <= 0) {
      quickBtn.disabled = true;
      quickBtn.textContent = 'Sold Out';
      quickBtn.classList.remove('is-added');
      card.classList.add('is-sold-out');
    } else {
      quickBtn.disabled = false;
      quickBtn.textContent = '+ Bag';
      quickBtn.classList.remove('is-added');
      card.classList.remove('is-sold-out');
    }
  }

  const unsubInventory = subscribeInventory(() => {
    cardRecords.forEach(({ card, product, quickBtn }) => {
      syncCardStock(card, product, quickBtn);
    });
  });

  // Supply-style continuous scroll-scrubbed shutter reveals per product card
  const mm = gsap.matchMedia();
  if (gridEl && !IS_SCREENSHOT_MODE && !prefersReducedMotion()) {
    cardRecords.forEach(({ card }) => {
      const media = card.querySelector('.of-product-card__media');
      const primaryImg = card.querySelector('.of-product-card__img--primary');
      if (media) {
        gsap.fromTo(
          media,
          { clipPath: 'inset(14% 0% 0% 0%)' },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            ease: 'none',
            scrollTrigger: {
              trigger: card,
              start: 'top 92%',
              end: 'top 52%',
              scrub: true,
            },
          }
        );
      }
      if (primaryImg) {
        gsap.fromTo(
          primaryImg,
          { scale: 1.1 },
          {
            scale: 1.0,
            ease: 'none',
            scrollTrigger: {
              trigger: card,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          }
        );
      }
    });
  }

  let didInitFilter = false;
  const unsubFilter = subscribeCategoryFilter((selectedCat) => {
    filterButtons.forEach((btn) => {
      const isMatch = btn.dataset.category === selectedCat;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    });

    let visibleCount = 0;
    const visibleCards = [];
    cardRecords.forEach(({ card, product }) => {
      const visible = selectedCat === 'all' || product.category === selectedCat;
      card.hidden = !visible;
      if (visible) {
        visibleCount += 1;
        visibleCards.push(card);
      }
    });

    if (visibleCards.length && didInitFilter && !IS_SCREENSHOT_MODE && !prefersReducedMotion()) {
      gsap.fromTo(
        visibleCards,
        { clipPath: 'inset(10% 0% 0% 0%)', opacity: 0.5 },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          opacity: 1,
          duration: 0.45,
          stagger: 0.04,
          ease: 'expo.out',
          clearProps: 'clipPath,opacity',
        }
      );
    }

    if (countLabelEl) {
      const padded = String(visibleCount).padStart(2, '0');
      countLabelEl.textContent = `${padded} ${visibleCount === 1 ? 'GARMENT' : 'GARMENTS'} · DROP 001`;
    }

    // Recalculate downstream ScrollTrigger pins/offsets when grid height changes
    if (didInitFilter) {
      window.requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
    }
    didInitFilter = true;
  });

  return {
    getSectionElement: () => sectionEl,
    destroy() {
      mm.revert();
      unsubInventory();
      unsubFilter();
    },
  };
}
