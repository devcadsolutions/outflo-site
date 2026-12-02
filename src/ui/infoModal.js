/**
 * OutFlo® Studio Client Care & Dispatch Modal
 * Ensures Shipping, Returns, Size Guide, and Contact links in the footer resolve cleanly.
 */

import { SHIPPING_INFO, PRODUCTS } from '../data/catalog.js';
import { subscribeInfoModal, closeInfoModal } from '../state/store.js';
import { handleFocusTrapKeydown } from './focusTrap.js';

const TOPICS = {
  shipping: {
    kicker: 'CLIENT CARE / 01',
    title: 'Shipping & Global Dispatch',
    body: `
      <div class="of-info-list">
        ${SHIPPING_INFO.map(
          (item) => `
          <div class="of-info-row">
            <span class="of-info-row__key">${item.label}</span>
            <p class="of-info-row__val">${item.value}</p>
          </div>`
        ).join('')}
      </div>
      <p class="of-info-note">All Drop 001 orders ship in matte carbon kraft packaging with numbered woven garment documentation.</p>
    `,
  },
  returns: {
    kicker: 'CLIENT CARE / 02',
    title: 'Returns & Exchanges',
    body: `
      <div class="of-info-list">
        <div class="of-info-row">
          <span class="of-info-row__key">Window</span>
          <p class="of-info-row__val">14 calendar days from delivery confirmation.</p>
        </div>
        <div class="of-info-row">
          <span class="of-info-row__key">Condition</span>
          <p class="of-info-row__val">Garments must be unworn, unwashed, with original Acid Green woven neck and swing tags attached.</p>
        </div>
        <div class="of-info-row">
          <span class="of-info-row__key">Exchanges</span>
          <p class="of-info-row__val">Complimentary size exchange subject to remaining Drop 001 stock availability.</p>
        </div>
      </div>
    `,
  },
  sizing: {
    kicker: 'SPECIFICATIONS / 03',
    title: 'Garment Fit & Sizing Architecture',
    body: `
      <p class="of-info-note">OutFlo silhouettes are cut wide through the chest and shoulder with slightly cropped hem lengths. Take your true size for the intended boxy drape, or size down once for a closer fit.</p>
      <div class="of-info-table-wrap">
        <table class="of-size-table">
          <thead>
            <tr>
              <th>Garment</th>
              <th>Fit Profile</th>
              <th>Weight</th>
            </tr>
          </thead>
          <tbody>
            ${PRODUCTS.map(
              (p) => `
              <tr>
                <td>${p.title}</td>
                <td>${p.fit}</td>
                <td class="mono">${p.weight}</td>
              </tr>`
            ).join('')}
          </tbody>
        </table>
      </div>
    `,
  },
  contact: {
    kicker: 'STUDIO DESK / 04',
    title: 'Direct Studio Inquiries',
    body: `
      <div class="of-info-list">
        <div class="of-info-row">
          <span class="of-info-row__key">Client Orders</span>
          <p class="of-info-row__val">studio@outflo.example · Mon–Fri 09:00–18:00 GMT</p>
        </div>
        <div class="of-info-row">
          <span class="of-info-row__key">Press & Editorial</span>
          <p class="of-info-row__val">archive@outflo.example · Runway & showroom pulls by appointment</p>
        </div>
        <div class="of-info-row">
          <span class="of-info-row__key">Atelier</span>
          <p class="of-info-row__val">Unit 4, Redchurch Yard, Shoreditch, London E2</p>
        </div>
      </div>
    `,
  },
};

export function initInfoModal(mountEl) {
  const host = mountEl || document.body;
  host.innerHTML = '';

  const modal = document.createElement('div');
  modal.className = 'of-info-modal';
  modal.id = 'of-info-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-hidden', 'true');

  modal.innerHTML = `
    <div class="of-info-modal__backdrop"></div>
    <div class="of-info-modal__panel">
      <div class="of-info-modal__top">
        <span class="of-info-modal__kicker" id="of-info-kicker"></span>
        <button type="button" class="of-info-modal__close" id="of-info-close">CLOSE [ ESC ]</button>
      </div>
      <h2 class="of-info-modal__title" id="of-info-title"></h2>
      <div class="of-info-modal__body" id="of-info-body"></div>
    </div>
  `;

  host.appendChild(modal);

  const backdrop = modal.querySelector('.of-info-modal__backdrop');
  const closeBtn = modal.querySelector('#of-info-close');
  const kickerEl = modal.querySelector('#of-info-kicker');
  const titleEl = modal.querySelector('#of-info-title');
  const bodyEl = modal.querySelector('#of-info-body');

  let isOpen = false;
  let lastFocus = null;

  function applyTopic(topicKey) {
    const data = topicKey ? TOPICS[topicKey] : null;
    const nextOpen = Boolean(data);
    if (nextOpen && !isOpen) {
      lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    } else if (!nextOpen && isOpen && lastFocus) {
      lastFocus.focus({ preventScroll: true });
      lastFocus = null;
    }
    isOpen = nextOpen;
    modal.classList.toggle('is-open', isOpen);
    modal.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
    if (data) {
      kickerEl.textContent = data.kicker;
      titleEl.textContent = data.title;
      bodyEl.innerHTML = data.body;
      closeBtn.focus({ preventScroll: true });
    }
  }

  backdrop.addEventListener('click', closeInfoModal);
  closeBtn.addEventListener('click', closeInfoModal);
  const onKeyDown = (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeInfoModal();
      return;
    }
    if (e.key === 'Tab') {
      handleFocusTrapKeydown(modal, e);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const unsub = subscribeInfoModal(applyTopic);

  return {
    destroy() {
      unsub();
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
