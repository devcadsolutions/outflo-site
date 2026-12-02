/**
 * OutFlo® — Floating Editorial Piece Action Bar
 * Pinned bottom architectural bar active inside the Kinetic Showcase Reel:
 * displays active garment code, title, price, Inspect trigger, and Quick Add.
 */

import { PRODUCTS_BY_ID } from '../data/catalog.js';
import { addItemToBag, openProductStage, IS_SCREENSHOT_MODE, prefersReducedMotion } from '../state/store.js';

export function initPieceActionBar(barEl) {
  if (!barEl) {
    return {
      setProduct: () => {},
      setVisible: () => {},
      destroy: () => {},
    };
  }

  barEl.innerHTML = `
    <div class="of-piece-bar__meta">
      <span class="of-piece-bar__code" id="piece-bar-code">OFL-001-J01</span>
      <span class="of-piece-bar__sep" aria-hidden="true">/</span>
      <span class="of-piece-bar__title" id="piece-bar-title">After Hours Jacket</span>
      <span class="of-piece-bar__sep" aria-hidden="true">·</span>
      <span class="of-piece-bar__price" id="piece-bar-price">£285.00</span>
    </div>
    <div class="of-piece-bar__actions">
      <button type="button" class="of-piece-bar__inspect of-pressable" id="piece-bar-inspect">
        Inspect ↗
      </button>
      <button type="button" class="of-piece-bar__add of-pressable" id="piece-bar-add">
        + Bag
      </button>
    </div>
  `;

  const codeEl = barEl.querySelector('#piece-bar-code');
  const titleEl = barEl.querySelector('#piece-bar-title');
  const priceEl = barEl.querySelector('#piece-bar-price');
  const inspectBtn = barEl.querySelector('#piece-bar-inspect');
  const addBtn = barEl.querySelector('#piece-bar-add');

  let activeProductId = '05';
  let feedbackTimer = 0;

  function setProduct(productId) {
    const product = PRODUCTS_BY_ID[productId];
    if (!product) return;
    activeProductId = product.id;
    if (codeEl) codeEl.textContent = product.code;
    if (titleEl) titleEl.textContent = product.title;
    if (priceEl) priceEl.textContent = product.priceFormatted;
    if (addBtn) {
      addBtn.textContent = `+ Bag [ ${product.defaultSize} ]`;
      addBtn.classList.remove('is-added');
    }
  }

  function setVisible(visible) {
    barEl.classList.toggle('is-visible', Boolean(visible));
    barEl.setAttribute('aria-hidden', visible ? 'false' : 'true');
  }

  inspectBtn?.addEventListener('click', () => {
    openProductStage(activeProductId, 0);
  });

  addBtn?.addEventListener('click', () => {
    const product = PRODUCTS_BY_ID[activeProductId];
    if (!product) return;
    addItemToBag(product.id, product.defaultSize, 1);
    window.clearTimeout(feedbackTimer);
    addBtn.textContent = 'Added ✓';
    addBtn.classList.add('is-added');
    if (!IS_SCREENSHOT_MODE && !prefersReducedMotion()) {
      feedbackTimer = window.setTimeout(() => {
        addBtn.textContent = `+ Bag [ ${product.defaultSize} ]`;
        addBtn.classList.remove('is-added');
      }, 1050);
    }
  });

  setProduct('05');

  return {
    setProduct,
    setVisible,
    destroy() {
      window.clearTimeout(feedbackTimer);
    },
  };
}
