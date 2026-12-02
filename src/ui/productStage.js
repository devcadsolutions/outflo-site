/**
 * OutFlo® — Full-Viewport Editorial Product Stage (100vw x 100dvh, #111111 Carbon Black)
 * Left 58%: Multi-angle WebGL2 Liquid-Lens optical pane (Front, On-Body, Detail, Silhouette),
 *           pointer-capture swipe scrub, wheel scrub, keyboard angle step, and 2.4x Zoom Loupe.
 * Right 42%: Collection code, pricing, size selector, interactive Size Guide table,
 *            Fit / Fabric / Weight / Care specs, Add to Bag, Shipping & Returns, and Related Pieces.
 */

import { PRODUCTS, PRODUCTS_BY_ID, SHIPPING_INFO } from '../data/catalog.js';
import { getCroppedAssetUrl } from '../data/media.js';
import {
  IS_SCREENSHOT_MODE,
  prefersReducedMotion,
  addItemToBag,
  openBagDrawer,
  openProductStage,
  closeProductStage,
  getStageState,
  subscribeStage,
  subscribeInventory,
  getStockFor,
  syncStageShotInUrl,
} from '../state/store.js';
import { handleFocusTrapKeydown } from './focusTrap.js';

const LOUPE_SCALE = 2.4;
const SWIPE_DISTANCE_PX = 64;
const SWIPE_VELOCITY_THRESHOLD = 0.11;
const BOUNDARY_FRICTION = 0.18;
const LENS_TRANSITION_SEC = 0.36;
const WHEEL_THRESHOLD = 52;
const WHEEL_COOLDOWN_MS = 340;
const ADD_FEEDBACK_HOLD_MS = 1200;

export function initProductStage(mountEl, { createLiquidLensViewer, onLockScroll } = {}) {
  const hostEl = mountEl || document.body;

  const stageEl = document.createElement('div');
  stageEl.id = 'product-stage';
  hostEl.innerHTML = '';
  hostEl.appendChild(stageEl);

  stageEl.className = 'of-stage';
  stageEl.setAttribute('data-lenis-prevent', '');
  stageEl.setAttribute('role', 'dialog');
  stageEl.setAttribute('aria-modal', 'true');
  stageEl.setAttribute('aria-hidden', 'true');
  stageEl.setAttribute('aria-labelledby', 'stage-product-title');

  stageEl.innerHTML = `
    <div class="of-stage__panel">
      <div class="of-stage__media">
        <div class="of-stage__viewport" id="stage-optical-viewport">
          <div class="of-stage__canvas-track">
            <img class="of-stage__fallback-img" alt="" decoding="async" draggable="false" />
            <canvas class="of-stage__canvas"></canvas>
          </div>

          <div class="of-stage__loupe-layer" aria-hidden="true">
            <img class="of-stage__loupe-img" alt="" decoding="async" draggable="false" />
            <div class="of-stage__loupe-crosshair" aria-hidden="true">
              <span class="of-stage__crosshair-h"></span>
              <span class="of-stage__crosshair-v"></span>
            </div>
            <div class="of-stage__loupe-readout" aria-live="off">LOUPE 2.4X / X 0.50 Y 0.50</div>
          </div>

          <button
            type="button"
            id="stage-zoom-toggle"
            class="of-stage__loupe-toggle of-pressable"
            aria-pressed="false"
            aria-label="Toggle 2.4x detail loupe"
          >LOUPE [ + ]</button>
        </div>

        <div class="of-stage__angles" role="group" aria-label="Garment study angles"></div>
      </div>

      <div class="of-stage__details">
        <div class="of-stage__topbar">
          <div class="of-stage__sku-group">
            <span class="of-stage__code">OFL-001</span>
            <span aria-hidden="true">·</span>
            <span class="of-stage__sku">Upper Body</span>
          </div>
          <button
            type="button"
            id="stage-close-btn"
            class="of-stage__close of-pressable"
            aria-label="Close product view"
          >
            <span>CLOSE [ ESC ]</span>
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <div class="of-stage__body">
          <div class="of-stage__heading-group">
            <h2 id="stage-product-title" class="of-stage__title"></h2>
            <div class="of-stage__price"></div>
          </div>

          <p class="of-stage__spec"></p>

          <div class="of-stage__sizes">
            <div class="of-stage__sizes-top">
              <span class="of-stage__sizes-label">SELECT SIZE</span>
              <span class="of-stage__stock" id="stage-stock-status"></span>
              <button type="button" class="of-stage__guide-toggle" id="stage-guide-toggle" aria-expanded="false">
                Size Guide +
              </button>
            </div>
            <div class="of-stage__sizes-row" role="radiogroup" aria-label="Select size"></div>
            <div class="of-stage__size-guide" id="stage-size-guide" hidden></div>
          </div>

          <div class="of-stage__spec-grid" role="list" aria-label="Garment specifications"></div>

          <details class="of-stage__accordion">
            <summary>Care Instructions</summary>
            <p class="of-stage__care-copy" id="stage-care-copy"></p>
          </details>

          <details class="of-stage__accordion">
            <summary>Shipping & Returns</summary>
            <div class="of-stage__shipping-list" id="stage-shipping-list"></div>
          </details>

          <div class="of-stage__related">
            <div class="of-stage__related-heading">Related Drop 001 Pieces</div>
            <div class="of-stage__related-grid" id="stage-related-grid"></div>
          </div>
        </div>

        <div class="of-stage__actions">
          <button
            type="button"
            id="stage-add-btn"
            class="of-btn-primary of-stage__add-btn of-pressable"
          >
            <span class="of-btn-label">Add to Bag</span>
          </button>
          <button
            type="button"
            id="stage-view-bag-btn"
            class="of-btn-ghost of-stage__bag-btn of-pressable"
          >View Bag</button>
        </div>
      </div>
    </div>
  `;

  const mediaEl = stageEl.querySelector('.of-stage__media');
  const viewportEl = stageEl.querySelector('.of-stage__viewport');
  const canvasTrackEl = stageEl.querySelector('.of-stage__canvas-track');
  const fallbackImgEl = stageEl.querySelector('.of-stage__fallback-img');
  const canvasEl = stageEl.querySelector('.of-stage__canvas');
  const loupeLayerEl = stageEl.querySelector('.of-stage__loupe-layer');
  const loupeImgEl = stageEl.querySelector('.of-stage__loupe-img');
  const loupeReadoutEl = stageEl.querySelector('.of-stage__loupe-readout');
  const loupeToggleBtn = stageEl.querySelector('#stage-zoom-toggle');
  const anglesEl = stageEl.querySelector('.of-stage__angles');

  const codeEl = stageEl.querySelector('.of-stage__code');
  const skuEl = stageEl.querySelector('.of-stage__sku');
  const closeBtn = stageEl.querySelector('#stage-close-btn');
  const stageBodyEl = stageEl.querySelector('.of-stage__body');
  const titleEl = stageEl.querySelector('.of-stage__title');
  const priceEl = stageEl.querySelector('.of-stage__price');
  const specEl = stageEl.querySelector('.of-stage__spec');
  const guideToggleBtn = stageEl.querySelector('#stage-guide-toggle');
  const stockStatusEl = stageEl.querySelector('#stage-stock-status');
  const sizeGuideEl = stageEl.querySelector('#stage-size-guide');
  const sizesRowEl = stageEl.querySelector('.of-stage__sizes-row');
  const specGridEl = stageEl.querySelector('.of-stage__spec-grid');
  const careCopyEl = stageEl.querySelector('#stage-care-copy');
  const shippingListEl = stageEl.querySelector('#stage-shipping-list');
  const relatedGridEl = stageEl.querySelector('#stage-related-grid');
  const addBtn = stageEl.querySelector('#stage-add-btn');
  const addBtnLabelEl = addBtn.querySelector('.of-btn-label');
  const viewBagBtn = stageEl.querySelector('#stage-view-bag-btn');

  if (shippingListEl) {
    shippingListEl.innerHTML = SHIPPING_INFO.map(
      (s) => `<div class="of-stage__shipping-row"><strong>${s.label}:</strong> ${s.value}</div>`
    ).join('');
  }

  let isOpen = false;
  let currentProduct = PRODUCTS[0];
  let resolvedShotUrls = [];
  let activeShotIndex = 0;
  let selectedSize = PRODUCTS[0].defaultSize || PRODUCTS[0].sizes[0];
  let viewer = null;
  let activeRenderPromise = Promise.resolve();
  let renderSeq = 0;
  let lastFocusedEl = null;

  let loupeActive = false;
  let targetNormX = 0.5;
  let targetNormY = 0.5;
  let currentNormX = 0.5;
  let currentNormY = 0.5;
  let loupeRafId = 0;

  let activePointerId = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let dragStartTime = 0;
  let hasDragged = false;
  let gestureAxis = null;

  let wheelAccum = 0;
  let wheelCooldownUntil = 0;
  let addedBurstCount = 0;
  let resetHoldTimer = 0;

  function ensureViewer() {
    if (viewer || typeof createLiquidLensViewer !== 'function' || !canvasEl) return viewer;
    try {
      viewer = createLiquidLensViewer(canvasEl, {
        urls: [],
        isScreenshotMode: IS_SCREENSHOT_MODE,
        reducedMotion: prefersReducedMotion(),
        bgColor: [0.0667, 0.0667, 0.0667],
      });
    } catch {
      viewer = null;
    }
    return viewer;
  }

  async function awaitViewerReady(v) {
    if (!v) return false;
    try {
      if (typeof v.ready === 'function') await v.ready();
      return !v.failed;
    } catch {
      return false;
    }
  }

  async function driveViewerToUrl(url, durationSec) {
    const v = ensureViewer();
    if (!v) return false;
    const ok = await awaitViewerReady(v);
    if (!ok) return false;
    if (typeof v.resize === 'function') v.resize();
    const effectiveSec =
      durationSec <= 0 || IS_SCREENSHOT_MODE || prefersReducedMotion() ? 0 : durationSec;
    if (effectiveSec === 0 && typeof v.setImmediate === 'function') {
      await v.setImmediate(url);
    } else if (typeof v.transitionTo === 'function') {
      await v.transitionTo(url, effectiveSec);
    }
    if (effectiveSec === 0 || IS_SCREENSHOT_MODE) {
      v.renderOnce?.();
    }
    return true;
  }

  function decodeImgElement(imgEl, src) {
    return new Promise((resolve) => {
      if (!imgEl) return resolve();
      if (imgEl.getAttribute('src') !== src) imgEl.src = src;
      if (imgEl.complete && imgEl.naturalWidth > 0) return resolve();
      const done = () => {
        imgEl.removeEventListener('load', done);
        imgEl.removeEventListener('error', done);
        resolve();
      };
      imgEl.addEventListener('load', done, { once: true });
      imgEl.addEventListener('error', done, { once: true });
    });
  }

  function applyLoupeTransform() {
    if (!viewportEl || !loupeImgEl) return;
    const rect = viewportEl.getBoundingClientRect();
    const w = rect.width || 1;
    const h = rect.height || 1;
    const tx = (0.5 - currentNormX) * (LOUPE_SCALE - 1) * w;
    const ty = (0.5 - currentNormY) * (LOUPE_SCALE - 1) * h;
    loupeImgEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${LOUPE_SCALE})`;
    if (loupeReadoutEl) {
      loupeReadoutEl.textContent = `LOUPE 2.4X / X ${currentNormX.toFixed(2)} Y ${currentNormY.toFixed(2)}`;
    }
  }

  function stepLoupeFollow() {
    loupeRafId = 0;
    if (!loupeActive) return;
    const dx = targetNormX - currentNormX;
    const dy = targetNormY - currentNormY;
    if (IS_SCREENSHOT_MODE || prefersReducedMotion() || Math.hypot(dx, dy) < 0.0008) {
      currentNormX = targetNormX;
      currentNormY = targetNormY;
      applyLoupeTransform();
      return;
    }
    currentNormX += dx * 0.24;
    currentNormY += dy * 0.24;
    applyLoupeTransform();
    loupeRafId = window.requestAnimationFrame(stepLoupeFollow);
  }

  function scheduleLoupeFollow() {
    if (IS_SCREENSHOT_MODE || prefersReducedMotion()) {
      currentNormX = targetNormX;
      currentNormY = targetNormY;
      applyLoupeTransform();
      return;
    }
    if (!loupeRafId) loupeRafId = window.requestAnimationFrame(stepLoupeFollow);
  }

  function syncLoupeSource() {
    const url = resolvedShotUrls[activeShotIndex] || currentProduct.primaryImage;
    const shot = currentProduct.stageShots[activeShotIndex];
    if (loupeImgEl) {
      loupeImgEl.src = url;
      loupeImgEl.alt = `${currentProduct.title} - ${shot?.label || 'Detail'} 2.4x inspection`;
    }
  }

  function setLoupeMode(nextActive, clientX = null, clientY = null) {
    loupeActive = Boolean(nextActive);
    if (loupeRafId) {
      window.cancelAnimationFrame(loupeRafId);
      loupeRafId = 0;
    }

    stageEl.classList.toggle('is-loupe-active', loupeActive);
    mediaEl.classList.toggle('is-loupe-active', loupeActive);
    loupeLayerEl.classList.toggle('is-active', loupeActive);
    loupeLayerEl.setAttribute('aria-hidden', loupeActive ? 'false' : 'true');
    loupeToggleBtn.classList.toggle('is-active', loupeActive);
    loupeToggleBtn.setAttribute('aria-pressed', loupeActive ? 'true' : 'false');
    loupeToggleBtn.textContent = loupeActive ? 'LOUPE [ − ]' : 'LOUPE [ + ]';

    if (!loupeActive) return;

    if (clientX !== null && clientY !== null && viewportEl) {
      const rect = viewportEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        targetNormX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        targetNormY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      }
    } else {
      targetNormX = 0.5;
      targetNormY = 0.5;
    }

    currentNormX = targetNormX;
    currentNormY = targetNormY;
    syncLoupeSource();
    applyLoupeTransform();
  }

  function updateAngleButtonsUI() {
    const buttons = anglesEl.querySelectorAll('.of-stage__angle-btn');
    buttons.forEach((btn, idx) => {
      const active = idx === activeShotIndex;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function selectAngle(nextIndex, { instant = false } = {}) {
    const shots = currentProduct.stageShots;
    if (!shots || shots.length === 0) return Promise.resolve();

    const normalized = ((nextIndex % shots.length) + shots.length) % shots.length;
    const isSame = normalized === activeShotIndex;
    activeShotIndex = normalized;
    syncStageShotInUrl(activeShotIndex);
    updateAngleButtonsUI();

    const shot = shots[activeShotIndex];
    const url = resolvedShotUrls[activeShotIndex] || shot.src;
    fallbackImgEl.alt = `${currentProduct.title} - ${shot.label}`;

    if (loupeActive) syncLoupeSource();

    const durationSec = instant || isSame ? 0 : LENS_TRANSITION_SEC;
    const seq = ++renderSeq;

    const job = (async () => {
      const decodePromise = decodeImgElement(fallbackImgEl, url);
      const webglOk = await driveViewerToUrl(url, durationSec);
      await decodePromise;
      if (seq !== renderSeq) return;
      mediaEl.classList.toggle('is-webgl-ready', webglOk);
      fallbackImgEl.classList.toggle('is-hidden', webglOk);
    })();

    activeRenderPromise = job;
    return job;
  }

  function clearAddFeedbackTimers() {
    if (resetHoldTimer) window.clearTimeout(resetHoldTimer);
    resetHoldTimer = 0;
    addedBurstCount = 0;
    addBtn.classList.remove('is-added');
    addBtnLabelEl.textContent = 'Add to Bag';
  }

  function syncSelectedSizeStockUI() {
    if (!currentProduct) return;
    const qty = getStockFor(currentProduct.id, selectedSize);
    if (stockStatusEl) {
      stockStatusEl.classList.remove('is-low', 'is-sold-out');
      if (qty <= 0) {
        stockStatusEl.textContent = 'SOLD OUT';
        stockStatusEl.classList.add('is-sold-out');
      } else if (qty <= 3) {
        stockStatusEl.textContent = `ONLY 0${qty} LEFT`;
        stockStatusEl.classList.add('is-low');
      } else {
        stockStatusEl.textContent = 'IN STOCK';
      }
    }
    if (addBtn) {
      addBtn.disabled = qty <= 0;
      if (qty <= 0) {
        addBtnLabelEl.textContent = 'Sold Out';
      } else if (!addBtn.classList.contains('is-added')) {
        addBtnLabelEl.textContent = 'Add to Bag';
      }
    }
  }

  function renderSizeSelector(product) {
    sizesRowEl.innerHTML = '';
    const availableSelected = getStockFor(product.id, selectedSize);
    if (availableSelected <= 0) {
      const firstAvailable = product.sizes.find((s) => getStockFor(product.id, s) > 0);
      if (firstAvailable) selectedSize = firstAvailable;
    }

    product.sizes.forEach((size) => {
      const btn = document.createElement('button');
      const stockQty = getStockFor(product.id, size);
      const soldOut = stockQty <= 0;
      const selected = size === selectedSize;
      btn.type = 'button';
      btn.className = `of-size-btn of-pressable${selected ? ' is-selected' : ''}${soldOut ? ' is-sold-out' : ''}`;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', selected ? 'true' : 'false');
      btn.disabled = soldOut;
      btn.dataset.size = size;
      btn.textContent = size;
      btn.addEventListener('click', () => {
        if (soldOut) return;
        selectedSize = size;
        sizesRowEl.querySelectorAll('.of-size-btn').forEach((el) => {
          const isMatch = el.dataset.size === selectedSize;
          el.classList.toggle('is-selected', isMatch);
          el.setAttribute('aria-checked', isMatch ? 'true' : 'false');
        });
        syncSelectedSizeStockUI();
      });
      sizesRowEl.appendChild(btn);
    });
    syncSelectedSizeStockUI();
  }

  function renderSizeGuide(product) {
    if (!sizeGuideEl || !product.sizeChart) return;
    const { unit, columns, rows } = product.sizeChart;
    sizeGuideEl.innerHTML = `
      <div class="of-stage__guide-unit">MEASUREMENTS (${unit}) · TOLERANCE ±1CM</div>
      <table class="of-size-table">
        <thead>
          <tr>${columns.map((c) => `<th>${c}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${rows.map((r) => `<tr>${r.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}
        </tbody>
      </table>
    `;
  }

  function renderSpecGrid(product) {
    const cells = [
      { key: 'GARMENT FIT', value: product.fit },
      { key: 'WEIGHT', value: product.weight },
      { key: 'COMPOSITION', value: product.fabric },
      { key: 'COLLECTION', value: 'Drop 001 — Unaligned' },
    ];
    specGridEl.innerHTML = '';
    cells.forEach((cell) => {
      const cellEl = document.createElement('div');
      cellEl.className = 'of-stage__spec-cell';
      cellEl.setAttribute('role', 'listitem');
      cellEl.innerHTML = `
        <span class="of-stage__spec-key">${cell.key}</span>
        <span class="of-stage__spec-value">${cell.value}</span>
      `;
      specGridEl.appendChild(cellEl);
    });
  }

  function renderRelatedProducts(product) {
    if (!relatedGridEl) return;
    const siblings = PRODUCTS.filter((p) => p.id !== product.id).slice(0, 3);
    relatedGridEl.innerHTML = '';
    siblings.forEach((rel) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'of-related-card';
      btn.innerHTML = `
        <span class="of-related-card__thumb">
          <img src="${rel.primaryImage}" alt="${rel.title}" style="object-position: ${rel.primaryPos};" />
        </span>
        <span class="of-related-card__info">
          <span class="of-related-card__code">${rel.code}</span>
          <span class="of-related-card__title">${rel.title}</span>
          <span class="of-related-card__price">${rel.priceFormatted}</span>
        </span>
      `;
      btn.addEventListener('click', () => openProductStage(rel.id, 0));
      relatedGridEl.appendChild(btn);
    });
  }

  function renderAnglesStrip(product, urls) {
    anglesEl.innerHTML = '';
    anglesEl.style.setProperty('--angle-count', String(product.stageShots.length));

    product.stageShots.forEach((shot, idx) => {
      const btn = document.createElement('button');
      const active = idx === activeShotIndex;
      btn.type = 'button';
      btn.className = `of-stage__angle-btn of-pressable${active ? ' is-active' : ''}`;
      btn.dataset.shotIndex = String(idx);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.setAttribute('aria-label', `Angle ${idx + 1}: ${shot.label}`);

      const thumbUrl = urls[idx] || shot.src;
      btn.innerHTML = `
        <span class="of-stage__angle-thumb">
          <img src="${thumbUrl}" alt="" decoding="async" />
        </span>
        <span class="of-stage__angle-meta">
          <span class="of-stage__angle-index">0${idx + 1}</span>
          <span class="of-stage__angle-label">${shot.label}</span>
        </span>
      `;

      btn.addEventListener('click', () => {
        if (idx === activeShotIndex) return;
        selectAngle(idx, { instant: IS_SCREENSHOT_MODE || prefersReducedMotion() });
      });

      anglesEl.appendChild(btn);
    });
  }

  async function populateProduct(product, initialShotIdx = 0) {
    currentProduct = product;
    selectedSize = product.defaultSize || product.sizes[0];
    activeShotIndex = Math.max(0, Math.min(product.stageShots.length - 1, initialShotIdx));

    clearAddFeedbackTimers();
    setLoupeMode(false);
    if (sizeGuideEl) sizeGuideEl.hidden = true;
    if (guideToggleBtn) {
      guideToggleBtn.setAttribute('aria-expanded', 'false');
      guideToggleBtn.textContent = 'Size Guide +';
    }
    if (stageBodyEl) stageBodyEl.scrollTop = 0;

    codeEl.textContent = product.code;
    skuEl.textContent = product.category;
    titleEl.textContent = product.title;
    priceEl.textContent = product.priceFormatted;
    specEl.textContent = product.spec;
    careCopyEl.textContent = product.care;

    renderSizeSelector(product);
    renderSizeGuide(product);
    renderSpecGrid(product);
    renderRelatedProducts(product);

    // Resolve all 4 photographic study crops immediately
    resolvedShotUrls = await Promise.all(
      product.stageShots.map((s) => getCroppedAssetUrl(s.src, s.crop, 3 / 4))
    );

    if (currentProduct.id !== product.id) return;

    renderAnglesStrip(product, resolvedShotUrls);

    if (!IS_SCREENSHOT_MODE) {
      const v = ensureViewer();
      if (v && typeof v.preload === 'function') v.preload(resolvedShotUrls);
    }

    return selectAngle(activeShotIndex, { instant: true });
  }

  guideToggleBtn.addEventListener('click', () => {
    const willShow = sizeGuideEl.hidden;
    sizeGuideEl.hidden = !willShow;
    guideToggleBtn.setAttribute('aria-expanded', willShow ? 'true' : 'false');
    guideToggleBtn.textContent = willShow ? 'Size Guide −' : 'Size Guide +';
  });

  closeBtn.addEventListener('click', () =>
    closeProductStage(IS_SCREENSHOT_MODE || prefersReducedMotion())
  );

  viewBagBtn.addEventListener('click', () => {
    closeProductStage(true);
    openBagDrawer(IS_SCREENSHOT_MODE || prefersReducedMotion());
  });

  loupeToggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setLoupeMode(!loupeActive);
  });

  addBtn.addEventListener('click', () => {
    if (!currentProduct) return;
    const added = addItemToBag(currentProduct.id, selectedSize, 1);
    if (!added) {
      addBtnLabelEl.textContent = 'Max Stock Reached';
      if (resetHoldTimer) window.clearTimeout(resetHoldTimer);
      resetHoldTimer = window.setTimeout(() => {
        syncSelectedSizeStockUI();
      }, ADD_FEEDBACK_HOLD_MS);
      return;
    }
    addedBurstCount += 1;
    addBtn.classList.add('is-added');
    addBtnLabelEl.textContent = `Added to Bag [ +${String(addedBurstCount).padStart(2, '0')} ]`;
    if (resetHoldTimer) window.clearTimeout(resetHoldTimer);
    resetHoldTimer = window.setTimeout(() => {
      addBtn.classList.remove('is-added');
      syncSelectedSizeStockUI();
      addedBurstCount = 0;
    }, ADD_FEEDBACK_HOLD_MS);
  });

  viewportEl.addEventListener('pointerdown', (e) => {
    if (!isOpen) return;
    if (e.target.closest('button, a')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (activePointerId !== null) return;
    activePointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    dragStartTime = performance.now();
    hasDragged = false;
    gestureAxis = null;
    try {
      viewportEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  });

  viewportEl.addEventListener('pointermove', (e) => {
    if (!isOpen) return;
    if (loupeActive && activePointerId === null && e.pointerType === 'mouse') {
      const rect = viewportEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        targetNormX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        targetNormY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        scheduleLoupeFollow();
      }
      return;
    }
    if (e.pointerId !== activePointerId) return;

    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    const stepDx = e.clientX - lastPointerX;
    const stepDy = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;

    if (!hasDragged && Math.hypot(dx, dy) > 6) {
      hasDragged = true;
      gestureAxis = Math.abs(dy) > Math.abs(dx) * 1.15 ? 'y' : 'x';
      if (gestureAxis === 'y' && !loupeActive) stageEl.classList.add('is-dragging');
      else canvasTrackEl.classList.add('is-dragging');
    }
    if (!hasDragged) return;

    if (loupeActive) {
      const rect = viewportEl.getBoundingClientRect();
      const denomX = Math.max((LOUPE_SCALE - 1) * rect.width, 1);
      const denomY = Math.max((LOUPE_SCALE - 1) * rect.height, 1);
      if (e.pointerType === 'mouse') {
        targetNormX = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(rect.width, 1)));
        targetNormY = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(rect.height, 1)));
      } else {
        targetNormX = Math.max(0, Math.min(1, targetNormX - stepDx / denomX));
        targetNormY = Math.max(0, Math.min(1, targetNormY - stepDy / denomY));
      }
      scheduleLoupeFollow();
      return;
    }

    if (gestureAxis === 'y') {
      const offsetY = dy > 0 ? dy : dy * BOUNDARY_FRICTION;
      const scaleDrop = dy > 0 ? Math.max(0.95, 1 - Math.min(dy / 1400, 0.05)) : 1;
      stageEl.style.transform = `translate3d(0, ${offsetY.toFixed(1)}px, 0) scale(${scaleDrop.toFixed(4)})`;
      return;
    }

    const shotsLen = currentProduct.stageShots.length;
    const atStartBoundary = activeShotIndex === 0 && dx > 0;
    const atEndBoundary = activeShotIndex === shotsLen - 1 && dx < 0;
    const dampedX =
      atStartBoundary || atEndBoundary
        ? dx * BOUNDARY_FRICTION
        : Math.max(-44, Math.min(44, dx * 0.36));
    canvasTrackEl.style.transform = `translate3d(${dampedX.toFixed(1)}px, 0, 0)`;
  });

  function finishPointerGesture(e, cancelled = false) {
    if (e.pointerId !== activePointerId) return;
    try {
      if (viewportEl.hasPointerCapture(e.pointerId)) viewportEl.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    const elapsedMs = Math.max(performance.now() - dragStartTime, 1);
    const velocityX = Math.abs(dx) / elapsedMs;
    const velocityY = dy / elapsedMs;
    const wasDragged = hasDragged;
    const axis = gestureAxis;

    activePointerId = null;
    hasDragged = false;
    gestureAxis = null;
    stageEl.classList.remove('is-dragging');
    stageEl.style.transform = '';
    canvasTrackEl.classList.remove('is-dragging');
    canvasTrackEl.style.transform = '';

    if (cancelled || !isOpen) return;
    if (!wasDragged) {
      setLoupeMode(!loupeActive, e.clientX, e.clientY);
      return;
    }
    if (loupeActive) return;

    if (axis === 'y') {
      if (dy > 96 || (dy > 24 && velocityY > SWIPE_VELOCITY_THRESHOLD)) {
        closeProductStage(prefersReducedMotion());
      }
      return;
    }

    if (Math.abs(dx) > SWIPE_DISTANCE_PX || (Math.abs(dx) > 16 && velocityX > SWIPE_VELOCITY_THRESHOLD)) {
      const shotsLen = currentProduct.stageShots.length;
      if (dx < 0 && activeShotIndex < shotsLen - 1) {
        selectAngle(activeShotIndex + 1, { instant: IS_SCREENSHOT_MODE || prefersReducedMotion() });
      } else if (dx > 0 && activeShotIndex > 0) {
        selectAngle(activeShotIndex - 1, { instant: IS_SCREENSHOT_MODE || prefersReducedMotion() });
      }
    }
  }

  viewportEl.addEventListener('pointerup', (e) => finishPointerGesture(e, false));
  viewportEl.addEventListener('pointercancel', (e) => finishPointerGesture(e, true));

  mediaEl.addEventListener(
    'wheel',
    (e) => {
      if (!isOpen) return;
      e.preventDefault();
      if (loupeActive) return;
      const now = performance.now();
      if (now < wheelCooldownUntil) {
        wheelAccum = 0;
        return;
      }
      const dominantDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      wheelAccum += dominantDelta;
      if (Math.abs(wheelAccum) >= WHEEL_THRESHOLD) {
        const step = wheelAccum > 0 ? 1 : -1;
        wheelAccum = 0;
        wheelCooldownUntil = now + WHEEL_COOLDOWN_MS;
        selectAngle(activeShotIndex + step, {
          instant: IS_SCREENSHOT_MODE || prefersReducedMotion(),
        });
      }
    },
    { passive: false }
  );

  function onKeyDown(e) {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeProductStage(true);
      return;
    }
    if (e.key === 'Tab') {
      handleFocusTrapKeydown(stageEl, e);
      return;
    }
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      selectAngle(activeShotIndex + 1, { instant: true });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      selectAngle(activeShotIndex - 1, { instant: true });
    }
  }

  window.addEventListener('keydown', onKeyDown);

  function onWindowResize() {
    if (!isOpen) return;
    if (viewer) {
      viewer.resize?.();
      viewer.renderOnce?.();
    }
    if (loupeActive) applyLoupeTransform();
  }

  window.addEventListener('resize', onWindowResize);

  function handleStageState(state) {
    const useInstant = Boolean(state.instant || IS_SCREENSHOT_MODE || prefersReducedMotion());
    if (state.open) {
      const product = PRODUCTS_BY_ID[state.productId] || PRODUCTS[0];
      const wasOpen = isOpen;
      if (!wasOpen) {
        lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      }
      isOpen = true;
      stageEl.classList.toggle('is-instant', useInstant);
      stageEl.setAttribute('aria-hidden', 'false');
      if (!useInstant && !wasOpen) {
        stageEl.classList.remove('is-open');
        void stageEl.offsetWidth;
      }
      stageEl.classList.add('is-open');
      onLockScroll?.(true);
      populateProduct(product, state.initialShotIdx || 0);
      if (!IS_SCREENSHOT_MODE && closeBtn) closeBtn.focus({ preventScroll: true });
    } else {
      if (!isOpen) return;
      isOpen = false;
      activePointerId = null;
      hasDragged = false;
      setLoupeMode(false);
      clearAddFeedbackTimers();
      stageEl.classList.toggle('is-instant', useInstant);
      stageEl.classList.remove('is-open');
      stageEl.setAttribute('aria-hidden', 'true');
      onLockScroll?.(false);
      if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
        lastFocusedEl.focus({ preventScroll: true });
        lastFocusedEl = null;
      }
    }
  }

  const unsubStage = subscribeStage(handleStageState);
  const unsubInventory = subscribeInventory(() => {
    if (isOpen && currentProduct) renderSizeSelector(currentProduct);
  });
  const initialStage = getStageState();
  if (initialStage.open) handleStageState(initialStage);

  return {
    ready: async () => {
      if (getStageState().open) await activeRenderPromise;
    },
    destroy() {
      unsubStage();
      unsubInventory();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onWindowResize);
      clearAddFeedbackTimers();
      if (loupeRafId) window.cancelAnimationFrame(loupeRafId);
      viewer?.destroy?.();
    },
  };
}
