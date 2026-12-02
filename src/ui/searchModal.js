/**
 * OutFlo® Command Search Overlay
 * Live client-side search across Drop 001 garment titles, collection codes, categories, and specs.
 */

import { PRODUCTS } from '../data/catalog.js';
import {
  subscribeSearch,
  closeSearchModal,
  openProductStage,
  setCategoryFilter,
} from '../state/store.js';
import { handleFocusTrapKeydown } from './focusTrap.js';

export function initSearchModal(mountEl, { onNavigateShop } = {}) {
  const host = mountEl || document.body;
  host.innerHTML = '';

  const overlay = document.createElement('div');
  overlay.className = 'of-search-modal';
  overlay.id = 'of-search-modal';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.setAttribute('aria-label', 'Search Drop 001');

  overlay.innerHTML = `
    <div class="of-search-modal__backdrop"></div>
    <div class="of-search-modal__panel">
      <div class="of-search-modal__bar">
        <label class="of-search-modal__label" for="of-search-input">SEARCH / DROP 001</label>
        <button type="button" class="of-search-modal__close" id="of-search-close">CLOSE [ ESC ]</button>
      </div>
      <div class="of-search-modal__input-row">
        <input
          type="search"
          id="of-search-input"
          class="of-search-modal__input"
          placeholder="Search garment, code (OFL-001), or fabric..."
          autocomplete="off"
        />
      </div>
      <div class="of-search-modal__results" id="of-search-results"></div>
    </div>
  `;

  host.appendChild(overlay);

  const backdrop = overlay.querySelector('.of-search-modal__backdrop');
  const closeBtn = overlay.querySelector('#of-search-close');
  const inputEl = overlay.querySelector('#of-search-input');
  const resultsEl = overlay.querySelector('#of-search-results');

  let isOpen = false;
  let lastFocus = null;

  function renderResults(query = '') {
    const q = query.trim().toLowerCase();
    const matches = q
      ? PRODUCTS.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.code.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.fabric.toLowerCase().includes(q) ||
            p.spec.toLowerCase().includes(q)
        )
      : PRODUCTS;

    if (matches.length === 0) {
      resultsEl.innerHTML = `
        <div class="of-search-modal__empty">
          <p>No garments match "${q}" in Drop 001 — Unaligned.</p>
          <button type="button" class="of-search-modal__reset" id="of-search-reset-btn">View All 06 Pieces</button>
        </div>
      `;
      const resetBtn = resultsEl.querySelector('#of-search-reset-btn');
      resetBtn?.addEventListener('click', () => {
        inputEl.value = '';
        renderResults('');
      });
      return;
    }

    resultsEl.innerHTML = '';
    matches.forEach((product) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'of-search-result';
      row.innerHTML = `
        <span class="of-search-result__thumb">
          <img src="${product.primaryImage}" alt="${product.title}" style="object-position: ${product.primaryPos};" />
        </span>
        <span class="of-search-result__meta">
          <span class="of-search-result__code">${product.code} · ${product.category}</span>
          <span class="of-search-result__title">${product.title}</span>
          <span class="of-search-result__spec">${product.weight} · ${product.fit}</span>
        </span>
        <span class="of-search-result__price">${product.priceFormatted}</span>
      `;
      row.addEventListener('click', () => {
        closeSearchModal();
        openProductStage(product.id, 0);
      });
      resultsEl.appendChild(row);
    });
  }

  function setOpen(next) {
    isOpen = Boolean(next);
    overlay.classList.toggle('is-open', isOpen);
    overlay.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
    if (isOpen) {
      lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      inputEl.value = '';
      renderResults('');
      window.requestAnimationFrame(() => inputEl.focus());
    } else if (lastFocus) {
      lastFocus.focus({ preventScroll: true });
      lastFocus = null;
    }
  }

  inputEl.addEventListener('input', () => renderResults(inputEl.value));
  backdrop.addEventListener('click', closeSearchModal);
  closeBtn.addEventListener('click', closeSearchModal);

  const onKeyDown = (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeSearchModal();
      return;
    }
    if (e.key === 'Tab') {
      handleFocusTrapKeydown(overlay, e);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const unsub = subscribeSearch(setOpen);

  return {
    destroy() {
      unsub();
      window.removeEventListener('keydown', onKeyDown);
    },
    filterAndJump(category) {
      closeSearchModal();
      setCategoryFilter(category);
      onNavigateShop?.();
    },
  };
}
