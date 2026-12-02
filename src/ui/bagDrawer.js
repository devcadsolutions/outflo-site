/**
 * OutFlo® — Slide-Over Bag Drawer (#111111 Carbon Black, 1px Hairline)
 * Features tabular odometer counters, quantity steppers, drag-right dismissal,
 * complimentary dispatch progress, and self-contained order verification receipt.
 */

import {
  IS_SCREENSHOT_MODE,
  prefersReducedMotion,
  subscribeBag,
  subscribeDrawer,
  closeBagDrawer,
  isBagDrawerOpen,
  updateBagItemQty,
  removeBagItem,
  clearBag,
  formatGbpPence,
  applyInventory,
  getStockFor,
} from '../state/store.js';
import { createOdometer } from './odometer.js';
import { handleFocusTrapKeydown } from './focusTrap.js';

const DRAG_DISMISS_PX = 100;
const DRAG_VELOCITY_THRESHOLD = 0.11;
const LEFTWARD_FRICTION = 0.18;
const FREE_SHIPPING_CENTS = 20000;
const STANDARD_SHIPPING_CENTS = 1000;

export function initBagDrawer(mountEl, { onExploreCatalog, onLockScroll } = {}) {
  const hostEl = mountEl || document.body;
  hostEl.innerHTML = '';

  const backdropEl = document.createElement('div');
  backdropEl.className = 'of-drawer-backdrop';
  backdropEl.setAttribute('aria-hidden', 'true');

  const drawerEl = document.createElement('div');
  drawerEl.id = 'bag-drawer';
  drawerEl.className = 'of-drawer';
  drawerEl.setAttribute('data-lenis-prevent', '');
  drawerEl.setAttribute('role', 'dialog');
  drawerEl.setAttribute('aria-modal', 'true');
  drawerEl.setAttribute('aria-hidden', 'true');
  drawerEl.setAttribute('aria-label', 'Shopping Bag');

  drawerEl.innerHTML = `
    <div class="of-drawer__header">
      <div class="of-drawer__heading">
        <span class="of-drawer__heading-prefix">BAG [</span>
        <span class="of-drawer__count">00</span>
        <span class="of-drawer__heading-suffix">]</span>
      </div>
      <button
        type="button"
        id="drawer-close-btn"
        class="of-drawer__close of-pressable"
        aria-label="Close shopping bag"
      >
        <span>CLOSE</span>
        <span aria-hidden="true">×</span>
      </button>
    </div>

    <div class="of-drawer__body">
      <div class="of-drawer__empty">
        <span class="of-drawer__empty-code">OFL–001 / EMPTY</span>
        <p class="of-drawer__empty-title">Your bag is empty.</p>
        <p class="of-drawer__empty-hint">Select garments from Drop 001 — Unaligned to assemble your kit.</p>
        <button
          type="button"
          id="drawer-explore-btn"
          class="of-btn-primary of-drawer__explore-btn of-pressable"
        >Explore Drop 001</button>
      </div>

      <ul class="of-drawer__list" hidden></ul>

      <form class="of-drawer__checkout-form" id="drawer-checkout-form" hidden>
        <div class="of-checkout-form__header">
          <span class="of-checkout-form__kicker">DISPATCH DETAILS</span>
          <button type="button" class="of-checkout-form__back" id="checkout-back-btn">← Edit Bag</button>
        </div>
        <label class="of-field">
          <span>Full Name</span>
          <input type="text" name="name" required placeholder="Alex Mercer" />
        </label>
        <label class="of-field">
          <span>Email Address</span>
          <input type="email" name="email" required placeholder="alex@domain.com" />
        </label>
        <label class="of-field">
          <span>Street Address</span>
          <input type="text" name="address" required placeholder="14 Redchurch Street" />
        </label>
        <div class="of-field-row">
          <label class="of-field">
            <span>City</span>
            <input type="text" name="city" required placeholder="London" />
          </label>
          <label class="of-field">
            <span>Postal Code</span>
            <input type="text" name="postal" required placeholder="E2 7DP" />
          </label>
        </div>
        <div class="of-checkout-error" id="checkout-error-banner" hidden role="alert"></div>
        <button type="submit" class="of-btn-primary of-drawer__confirm-btn of-pressable" id="checkout-submit-btn">
          Confirm Order Request
        </button>
      </form>

      <div class="of-drawer__confirmed" id="drawer-confirmed" hidden>
        <span class="of-drawer__confirmed-code" id="confirmed-order-code">ORDER #OFL-1042 CONFIRMED</span>
        <h3 class="of-drawer__confirmed-title">Preparing Shipment.</h3>
        <p class="of-drawer__confirmed-copy" id="confirmed-order-copy"></p>
        <button type="button" class="of-btn-ghost of-drawer__done-btn" id="confirmed-done-btn">
          Return to Store
        </button>
      </div>
    </div>

    <div class="of-drawer__footer" hidden>
      <div class="of-drawer__shipping-note" id="drawer-shipping-note"></div>
      <div class="of-drawer__subtotal-row">
        <span class="of-drawer__subtotal-label">SUBTOTAL</span>
        <span class="of-drawer__subtotal-value">£0.00</span>
      </div>
      <button
        type="button"
        id="drawer-checkout-btn"
        class="of-btn-primary of-drawer__checkout of-pressable"
      >Proceed to Checkout</button>
    </div>
  `;

  hostEl.appendChild(backdropEl);
  hostEl.appendChild(drawerEl);

  const countSlotEl = drawerEl.querySelector('.of-drawer__count');
  const closeBtn = drawerEl.querySelector('#drawer-close-btn');
  const emptyEl = drawerEl.querySelector('.of-drawer__empty');
  const exploreBtn = drawerEl.querySelector('#drawer-explore-btn');
  const listEl = drawerEl.querySelector('.of-drawer__list');
  const footerEl = drawerEl.querySelector('.of-drawer__footer');
  const shippingNoteEl = drawerEl.querySelector('#drawer-shipping-note');
  const subtotalValueEl = drawerEl.querySelector('.of-drawer__subtotal-value');
  const checkoutBtn = drawerEl.querySelector('#drawer-checkout-btn');
  const checkoutForm = drawerEl.querySelector('#drawer-checkout-form');
  const checkoutBackBtn = drawerEl.querySelector('#checkout-back-btn');
  const checkoutErrorEl = drawerEl.querySelector('#checkout-error-banner');
  const checkoutSubmitBtn = drawerEl.querySelector('#checkout-submit-btn');
  const confirmedEl = drawerEl.querySelector('#drawer-confirmed');
  const confirmedCodeEl = drawerEl.querySelector('#confirmed-order-code');
  const confirmedCopyEl = drawerEl.querySelector('#confirmed-order-copy');
  const confirmedDoneBtn = drawerEl.querySelector('#confirmed-done-btn');

  const countOdometer = createOdometer(countSlotEl, '00');
  const subtotalOdometer = createOdometer(subtotalValueEl, '£0.00');

  const itemRowMap = new Map();
  let hasHydratedBag = false;
  let lastFocusedEl = null;
  let drawerMode = 'bag'; // 'bag' | 'checkout' | 'confirmed'
  let currentSnapshot = null;

  let activePointerId = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartTime = 0;
  let isHorizontalDrag = false;
  let dragDecided = false;

  function createItemRow(entry, instant) {
    const { uid, product, size, qty, lineTotalFormatted } = entry;
    const qtyPadded = String(qty).padStart(2, '0');

    const li = document.createElement('li');
    li.className = 'of-drawer-item';
    li.dataset.uid = uid;

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'of-drawer-item__thumb';
    const img = document.createElement('img');
    img.src = product.primaryImage;
    img.alt = product.title;
    img.style.objectPosition = product.primaryPos;
    img.decoding = 'async';
    thumbWrap.appendChild(img);

    const content = document.createElement('div');
    content.className = 'of-drawer-item__content';

    const topRow = document.createElement('div');
    topRow.className = 'of-drawer-item__top';

    const titleWrap = document.createElement('div');
    const codeSpan = document.createElement('div');
    codeSpan.className = 'of-drawer-item__code';
    codeSpan.textContent = product.code;
    const titleEl = document.createElement('h3');
    titleEl.className = 'of-drawer-item__title';
    titleEl.textContent = product.title;
    titleWrap.appendChild(codeSpan);
    titleWrap.appendChild(titleEl);

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'of-drawer-item__remove of-pressable';
    removeBtn.setAttribute('aria-label', `Remove ${product.title} (${size})`);
    removeBtn.textContent = '×';
    removeBtn.addEventListener('click', () => removeBagItem(uid));

    topRow.appendChild(titleWrap);
    topRow.appendChild(removeBtn);

    const sizeEl = document.createElement('div');
    sizeEl.className = 'of-drawer-item__size';
    sizeEl.textContent = `SIZE ${size} · ${product.weight}`;

    const controlsRow = document.createElement('div');
    controlsRow.className = 'of-drawer-item__controls';

    const stepper = document.createElement('div');
    stepper.className = 'of-stepper';
    stepper.setAttribute('role', 'group');
    stepper.setAttribute('aria-label', `Quantity for ${product.title}, size ${size}`);

    const decBtn = document.createElement('button');
    decBtn.type = 'button';
    decBtn.className = 'of-stepper__btn of-pressable';
    decBtn.setAttribute('aria-label', `Decrease quantity of ${product.title}`);
    decBtn.textContent = '−';
    decBtn.addEventListener('click', () => updateBagItemQty(uid, -1));

    const qtySpan = document.createElement('span');
    qtySpan.className = 'of-stepper__qty';

    const incBtn = document.createElement('button');
    incBtn.type = 'button';
    incBtn.className = 'of-stepper__btn of-pressable';
    incBtn.setAttribute('aria-label', `Increase quantity of ${product.title}`);
    incBtn.textContent = '+';
    incBtn.addEventListener('click', () => updateBagItemQty(uid, 1));

    stepper.appendChild(decBtn);
    stepper.appendChild(qtySpan);
    stepper.appendChild(incBtn);

    const lineTotalEl = document.createElement('div');
    lineTotalEl.className = 'of-drawer-item__total';

    controlsRow.appendChild(stepper);
    controlsRow.appendChild(lineTotalEl);

    content.appendChild(topRow);
    content.appendChild(sizeEl);
    content.appendChild(controlsRow);

    li.appendChild(thumbWrap);
    li.appendChild(content);

    const qtyOdometer = createOdometer(qtySpan, qtyPadded);
    const totalOdometer = createOdometer(lineTotalEl, lineTotalFormatted);
    qtyOdometer.setValue(qtyPadded, instant);
    totalOdometer.setValue(lineTotalFormatted, instant);
    incBtn.disabled = qty >= getStockFor(product.id, size);

    return { li, qtyOdometer, totalOdometer, incBtn, entry };
  }

  function syncModeVisibility() {
    const hasItems = currentSnapshot && currentSnapshot.items.length > 0;
    if (!hasItems && drawerMode !== 'confirmed') {
      drawerMode = 'bag';
    }

    emptyEl.hidden = hasItems || drawerMode === 'confirmed';
    listEl.hidden = !hasItems || drawerMode !== 'bag';
    footerEl.hidden = !hasItems || drawerMode !== 'bag';
    checkoutForm.hidden = drawerMode !== 'checkout';
    confirmedEl.hidden = drawerMode !== 'confirmed';
  }

  function renderBagSnapshot(snapshot) {
    currentSnapshot = snapshot;
    const instant =
      !hasHydratedBag || !isBagDrawerOpen() || IS_SCREENSHOT_MODE || prefersReducedMotion();
    hasHydratedBag = true;

    countOdometer.setValue(snapshot.countPadded, instant);
    subtotalOdometer.setValue(snapshot.subtotalFormatted, instant);

    if (shippingNoteEl) {
      if (snapshot.subtotalCents >= FREE_SHIPPING_CENTS) {
        shippingNoteEl.textContent = 'Complimentary tracked courier dispatch unlocked.';
        shippingNoteEl.classList.add('is-unlocked');
      } else {
        const remaining = formatGbpPence(FREE_SHIPPING_CENTS - snapshot.subtotalCents);
        shippingNoteEl.textContent = `Add ${remaining} more for complimentary tracked shipping.`;
        shippingNoteEl.classList.remove('is-unlocked');
      }
    }

    const activeUids = new Set(snapshot.items.map((item) => item.uid));
    for (const [uid, record] of itemRowMap.entries()) {
      if (!activeUids.has(uid)) {
        if (record.li.parentNode) record.li.parentNode.removeChild(record.li);
        itemRowMap.delete(uid);
      }
    }

    snapshot.items.forEach((entry) => {
      const existing = itemRowMap.get(entry.uid);
      const qtyPadded = String(entry.qty).padStart(2, '0');
      if (existing) {
        existing.qtyOdometer.setValue(qtyPadded, instant);
        existing.totalOdometer.setValue(entry.lineTotalFormatted, instant);
        existing.incBtn.disabled = entry.qty >= getStockFor(entry.productId, entry.size);
        listEl.appendChild(existing.li);
      } else {
        const created = createItemRow(entry, instant);
        itemRowMap.set(entry.uid, created);
        listEl.appendChild(created.li);
      }
    });

    syncModeVisibility();
  }

  function applyDrawerVisibility({ open, instant }) {
    const useInstant = Boolean(instant || IS_SCREENSHOT_MODE || prefersReducedMotion());
    backdropEl.classList.toggle('is-instant', useInstant);
    drawerEl.classList.toggle('is-instant', useInstant);

    if (open) {
      lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (drawerMode === 'confirmed' && currentSnapshot?.count === 0) {
        drawerMode = 'bag';
      }
      syncModeVisibility();
      drawerEl.style.transform = '';
      backdropEl.style.opacity = '';
      drawerEl.setAttribute('aria-hidden', 'false');

      if (!useInstant) {
        backdropEl.classList.remove('is-open');
        drawerEl.classList.remove('is-open');
        void drawerEl.offsetWidth;
      }

      backdropEl.classList.add('is-open');
      drawerEl.classList.add('is-open');
      onLockScroll?.(true);
      if (!IS_SCREENSHOT_MODE && closeBtn) {
        closeBtn.focus({ preventScroll: true });
      }
    } else {
      activePointerId = null;
      isHorizontalDrag = false;
      dragDecided = false;
      drawerEl.classList.remove('is-dragging');
      drawerEl.style.transform = '';
      backdropEl.style.opacity = '';
      backdropEl.classList.remove('is-open');
      drawerEl.classList.remove('is-open');
      drawerEl.setAttribute('aria-hidden', 'true');
      onLockScroll?.(false);
      if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
        lastFocusedEl.focus({ preventScroll: true });
        lastFocusedEl = null;
      }
    }
  }

  backdropEl.addEventListener('click', () =>
    closeBagDrawer(IS_SCREENSHOT_MODE || prefersReducedMotion())
  );
  closeBtn.addEventListener('click', () =>
    closeBagDrawer(IS_SCREENSHOT_MODE || prefersReducedMotion())
  );

  exploreBtn.addEventListener('click', () => {
    closeBagDrawer(IS_SCREENSHOT_MODE || prefersReducedMotion());
    onExploreCatalog?.();
  });

  checkoutBtn.addEventListener('click', () => {
    drawerMode = 'checkout';
    if (checkoutErrorEl) {
      checkoutErrorEl.hidden = true;
      checkoutErrorEl.textContent = '';
    }
    syncModeVisibility();
    const firstInput = checkoutForm.querySelector('input');
    firstInput?.focus();
  });

  checkoutBackBtn.addEventListener('click', () => {
    drawerMode = 'bag';
    syncModeVisibility();
  });

  let isSubmittingOrder = false;
  checkoutForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmittingOrder) return;
    if (checkoutErrorEl) {
      checkoutErrorEl.hidden = true;
      checkoutErrorEl.textContent = '';
    }

    const fd = new FormData(checkoutForm);
    const name = String(fd.get('name') || '').trim();
    const email = String(fd.get('email') || '').trim();
    const address = String(fd.get('address') || '').trim();
    const city = String(fd.get('city') || '').trim();
    const postal = String(fd.get('postal') || '').trim();
    const items = (currentSnapshot?.items || []).map((i) => ({
      productId: i.productId,
      size: i.size,
      qty: i.qty,
    }));

    isSubmittingOrder = true;
    if (checkoutSubmitBtn) {
      checkoutSubmitBtn.disabled = true;
      checkoutSubmitBtn.textContent = 'Verifying Dispatch...';
    }

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, address, city, postal, items }),
      });
      const data = await res.json().catch(() => ({}));
      if (data?.inventory) {
        applyInventory(data.inventory);
      }
      if (!res.ok) {
        throw new Error(data.error || 'Unable to process dispatch request.');
      }

      if (confirmedCodeEl) confirmedCodeEl.textContent = `ORDER #${data.orderNumber} CONFIRMED`;
      if (confirmedCopyEl) {
        confirmedCopyEl.textContent = `${data.name} — ${data.count} piece(s) queued for dispatch to ${data.city}. Total ${data.totalFormatted} (${data.shippingLabel}). Confirmation logged for ${data.email}.`;
      }
      drawerMode = 'confirmed';
      clearBag();
      checkoutForm.reset();
      syncModeVisibility();
    } catch (err) {
      if (checkoutErrorEl) {
        checkoutErrorEl.textContent = err instanceof Error ? err.message : 'Unable to process checkout.';
        checkoutErrorEl.hidden = false;
      }
    } finally {
      isSubmittingOrder = false;
      if (checkoutSubmitBtn) {
        checkoutSubmitBtn.disabled = false;
        checkoutSubmitBtn.textContent = 'Confirm Order Request';
      }
    }
  });

  confirmedDoneBtn.addEventListener('click', () => {
    drawerMode = 'bag';
    syncModeVisibility();
    closeBagDrawer(IS_SCREENSHOT_MODE || prefersReducedMotion());
  });

  drawerEl.addEventListener('pointerdown', (e) => {
    if (!isBagDrawerOpen()) return;
    if (e.target.closest('button, a, input, select, textarea')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (activePointerId !== null) return;
    activePointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragStartTime = performance.now();
    isHorizontalDrag = false;
    dragDecided = false;
  });

  drawerEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activePointerId || !isBagDrawerOpen()) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    if (!dragDecided) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      dragDecided = true;
      if (Math.abs(dx) > Math.abs(dy) * 1.15) {
        isHorizontalDrag = true;
        drawerEl.classList.add('is-dragging');
        try {
          drawerEl.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      } else {
        activePointerId = null;
        return;
      }
    }
    if (!isHorizontalDrag) return;
    const effectiveX = dx >= 0 ? dx : dx * LEFTWARD_FRICTION;
    drawerEl.style.transform = `translate3d(${effectiveX.toFixed(1)}px, 0, 0)`;
    const drawerWidth = Math.max(drawerEl.offsetWidth, 320);
    const fadeRatio = Math.max(0, Math.min(1, 1 - Math.max(0, dx) / drawerWidth));
    backdropEl.style.opacity = fadeRatio.toFixed(3);
  });

  function finishDrawerDrag(e, cancelled = false) {
    if (e.pointerId !== activePointerId) return;
    try {
      if (drawerEl.hasPointerCapture(e.pointerId)) drawerEl.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    const wasHorizontal = isHorizontalDrag;
    const dx = e.clientX - dragStartX;
    const elapsedMs = Math.max(performance.now() - dragStartTime, 1);
    const velocity = Math.abs(dx) / elapsedMs;
    activePointerId = null;
    isHorizontalDrag = false;
    dragDecided = false;
    drawerEl.classList.remove('is-dragging');
    backdropEl.style.opacity = '';
    drawerEl.style.transform = '';
    if (!wasHorizontal || cancelled || !isBagDrawerOpen()) return;
    if (dx > DRAG_DISMISS_PX || (dx > 18 && velocity > DRAG_VELOCITY_THRESHOLD)) {
      closeBagDrawer(IS_SCREENSHOT_MODE || prefersReducedMotion());
    }
  }

  drawerEl.addEventListener('pointerup', (e) => finishDrawerDrag(e, false));
  drawerEl.addEventListener('pointercancel', (e) => finishDrawerDrag(e, true));

  function onKeyDown(e) {
    if (!isBagDrawerOpen()) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeBagDrawer(true);
      return;
    }
    if (e.key === 'Tab') {
      handleFocusTrapKeydown(drawerEl, e);
    }
  }

  window.addEventListener('keydown', onKeyDown);
  const unsubBag = subscribeBag(renderBagSnapshot);
  const unsubDrawer = subscribeDrawer(applyDrawerVisibility);
  if (isBagDrawerOpen()) applyDrawerVisibility({ open: true, instant: true });

  return {
    destroy() {
      unsubBag();
      unsubDrawer();
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
