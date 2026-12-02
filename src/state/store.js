/**
 * OutFlo® — Reactive Application Store
 * Manages shopping bag, live drop inventory, URL deep-linking, category filter,
 * full-viewport product stage, search overlay, studio info modal, and reduced-motion flags.
 */

import { PRODUCTS_BY_ID } from '../data/catalog.js';

const searchParams = new URLSearchParams(window.location.search);

export const IS_SCREENSHOT_MODE = searchParams.get('screenshot') === '1';
export const SCREENSHOT_SECTION = searchParams.get('section') || searchParams.get('act');
export const SCREENSHOT_PRODUCT = searchParams.get('product');
export const INITIAL_CATEGORY = searchParams.get('category') || 'all';
export const INITIAL_STAGE_PRODUCT =
  !IS_SCREENSHOT_MODE && PRODUCTS_BY_ID[searchParams.get('product')] ? searchParams.get('product') : null;
export const INITIAL_STAGE_SHOT = Number(searchParams.get('shot') || 0) || 0;

export const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
export function prefersReducedMotion() {
  return reducedMotionQuery.matches;
}

const STORAGE_KEY = 'outflo_bag_v1';

function syncUrlParams(mutator) {
  if (IS_SCREENSHOT_MODE || typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const url = new URL(window.location.href);
    mutator(url.searchParams);
    const nextSearch = url.searchParams.toString();
    const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`;
    window.history.replaceState(null, '', nextUrl);
  } catch {
    // Ignore history API restrictions in sandboxed iframes
  }
}

function loadInitialBag() {
  if (IS_SCREENSHOT_MODE) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        PRODUCTS_BY_ID[item.productId] &&
        typeof item.size === 'string' &&
        Number.isInteger(item.qty) &&
        item.qty > 0
    );
  } catch {
    return [];
  }
}

function buildFallbackInventory() {
  const inv = {};
  Object.values(PRODUCTS_BY_ID).forEach((p) => {
    inv[p.id] = {};
    p.sizes.forEach((sz) => {
      inv[p.id][sz] = 10;
    });
  });
  return inv;
}

let bagItems = loadInitialBag();
let inventoryState = buildFallbackInventory();
let drawerOpen = false;
let searchOpen = false;
let infoModalTopic = null;
let activeCategory = INITIAL_CATEGORY;

let stageState = {
  open: false,
  productId: null,
  initialShotIdx: 0,
  instant: false,
};

const bagListeners = new Set();
const inventoryListeners = new Set();
const drawerListeners = new Set();
const stageListeners = new Set();
const filterListeners = new Set();
const searchListeners = new Set();
const infoListeners = new Set();

function persistBag() {
  if (IS_SCREENSHOT_MODE) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bagItems));
  } catch {
    // Ignore storage quota errors
  }
}

function notifyBag() {
  persistBag();
  const snapshot = getBagSnapshot();
  bagListeners.forEach((fn) => fn(snapshot));
}

export function formatGbpPence(pence) {
  return `£${(pence / 100).toFixed(2)}`;
}

export function getStockFor(productId, size) {
  const qty = inventoryState?.[productId]?.[size];
  return typeof qty === 'number' ? qty : 10;
}

export function getTotalProductStock(productId) {
  const sizes = inventoryState?.[productId];
  if (!sizes) return 10;
  return Object.values(sizes).reduce((sum, n) => sum + (typeof n === 'number' ? n : 0), 0);
}

export function applyInventory(nextInventory) {
  if (!nextInventory || typeof nextInventory !== 'object') return;
  inventoryState = nextInventory;
  inventoryListeners.forEach((fn) => fn(inventoryState));
}

export async function fetchInventory() {
  try {
    const res = await fetch('/api/inventory');
    if (!res.ok) return inventoryState;
    const data = await res.json();
    if (data?.inventory) {
      applyInventory(data.inventory);
    }
  } catch {
    // Offline/static fallback keeps default stock
  }
  return inventoryState;
}

export function subscribeInventory(fn) {
  inventoryListeners.add(fn);
  fn(inventoryState);
  return () => inventoryListeners.delete(fn);
}

export function getBagSnapshot() {
  const detailed = bagItems.map((entry) => {
    const product = PRODUCTS_BY_ID[entry.productId];
    return {
      ...entry,
      product,
      lineTotalCents: product.priceCents * entry.qty,
      lineTotalFormatted: formatGbpPence(product.priceCents * entry.qty),
    };
  });
  const count = detailed.reduce((acc, item) => acc + item.qty, 0);
  const subtotalCents = detailed.reduce((acc, item) => acc + item.lineTotalCents, 0);
  return {
    items: detailed,
    count,
    countPadded: String(count).padStart(2, '0'),
    subtotalCents,
    subtotalFormatted: formatGbpPence(subtotalCents),
  };
}

export function addItemToBag(productId, size = null, qty = 1) {
  const product = PRODUCTS_BY_ID[productId];
  if (!product) return false;
  const resolvedSize = size || product.defaultSize || product.sizes[0];
  const uid = `${productId}__${resolvedSize}`;
  const available = getStockFor(productId, resolvedSize);
  const existing = bagItems.find((i) => i.uid === uid);
  const currentQty = existing ? existing.qty : 0;
  if (currentQty + qty > available) {
    return false;
  }
  if (existing) {
    existing.qty += qty;
  } else {
    bagItems = [...bagItems, { uid, productId, size: resolvedSize, qty }];
  }
  notifyBag();
  return true;
}

export function updateBagItemQty(uid, delta) {
  bagItems = bagItems
    .map((item) => {
      if (item.uid !== uid) return item;
      const available = getStockFor(item.productId, item.size);
      const nextQty = Math.min(available, item.qty + delta);
      return { ...item, qty: nextQty };
    })
    .filter((item) => item.qty > 0);
  notifyBag();
}

export function removeBagItem(uid) {
  bagItems = bagItems.filter((item) => item.uid !== uid);
  notifyBag();
}

export function clearBag() {
  bagItems = [];
  notifyBag();
}

export function subscribeBag(fn) {
  bagListeners.add(fn);
  fn(getBagSnapshot());
  return () => bagListeners.delete(fn);
}

export function openBagDrawer(instant = false) {
  if (stageState.open) closeProductStage(true);
  if (searchOpen) closeSearchModal();
  if (infoModalTopic) closeInfoModal();
  drawerOpen = true;
  drawerListeners.forEach((fn) => fn({ open: true, instant }));
}

export function closeBagDrawer(instant = false) {
  if (!drawerOpen) return;
  drawerOpen = false;
  drawerListeners.forEach((fn) => fn({ open: false, instant }));
}

export function toggleBagDrawer(instant = false) {
  if (drawerOpen) closeBagDrawer(instant);
  else openBagDrawer(instant);
}

export function isBagDrawerOpen() {
  return drawerOpen;
}

export function subscribeDrawer(fn) {
  drawerListeners.add(fn);
  return () => drawerListeners.delete(fn);
}

export function openProductStage(productId, initialShotIdx = 0, instant = false) {
  if (!PRODUCTS_BY_ID[productId]) return;
  if (drawerOpen) closeBagDrawer(true);
  if (searchOpen) closeSearchModal();
  if (infoModalTopic) closeInfoModal();
  const safeShot = typeof initialShotIdx === 'number' ? initialShotIdx : 0;
  stageState = {
    open: true,
    productId,
    initialShotIdx: safeShot,
    instant: instant || IS_SCREENSHOT_MODE || prefersReducedMotion(),
  };
  syncUrlParams((params) => {
    params.set('product', productId);
    if (safeShot > 0) params.set('shot', String(safeShot));
    else params.delete('shot');
  });
  stageListeners.forEach((fn) => fn({ ...stageState }));
}

export function syncStageShotInUrl(shotIdx) {
  if (!stageState.open) return;
  syncUrlParams((params) => {
    if (shotIdx > 0) params.set('shot', String(shotIdx));
    else params.delete('shot');
  });
}

export function closeProductStage(instant = false) {
  if (!stageState.open) return;
  stageState = {
    open: false,
    productId: stageState.productId,
    initialShotIdx: 0,
    instant: instant || IS_SCREENSHOT_MODE || prefersReducedMotion(),
  };
  syncUrlParams((params) => {
    params.delete('product');
    params.delete('shot');
  });
  stageListeners.forEach((fn) => fn({ ...stageState }));
}

export function getStageState() {
  return { ...stageState };
}

export function subscribeStage(fn) {
  stageListeners.add(fn);
  return () => stageListeners.delete(fn);
}

export function setCategoryFilter(category) {
  activeCategory = category || 'all';
  syncUrlParams((params) => {
    if (activeCategory === 'all') params.delete('category');
    else params.set('category', activeCategory);
  });
  filterListeners.forEach((fn) => fn(activeCategory));
}

export function getCategoryFilter() {
  return activeCategory;
}

export function subscribeCategoryFilter(fn) {
  filterListeners.add(fn);
  fn(activeCategory);
  return () => filterListeners.delete(fn);
}

export function openSearchModal() {
  if (drawerOpen) closeBagDrawer(true);
  if (stageState.open) closeProductStage(true);
  if (infoModalTopic) closeInfoModal();
  searchOpen = true;
  searchListeners.forEach((fn) => fn(true));
}

export function closeSearchModal() {
  if (!searchOpen) return;
  searchOpen = false;
  searchListeners.forEach((fn) => fn(false));
}

export function subscribeSearch(fn) {
  searchListeners.add(fn);
  return () => searchListeners.delete(fn);
}

export function openInfoModal(topic) {
  if (drawerOpen) closeBagDrawer(true);
  if (stageState.open) closeProductStage(true);
  if (searchOpen) closeSearchModal();
  infoModalTopic = topic;
  infoListeners.forEach((fn) => fn(infoModalTopic));
}

export function closeInfoModal() {
  if (!infoModalTopic) return;
  infoModalTopic = null;
  infoListeners.forEach((fn) => fn(null));
}

export function subscribeInfoModal(fn) {
  infoListeners.add(fn);
  return () => infoListeners.delete(fn);
}
