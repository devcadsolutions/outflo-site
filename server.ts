import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const STORE_PATH = path.join(os.tmpdir(), 'outflo_drop001_store_v1.json');

interface CatalogPrice {
  code: string;
  title: string;
  priceCents: number;
  sizes: Record<string, number>;
}

const DEFAULT_CATALOG: Record<string, CatalogPrice> = {
  '01': {
    code: 'OFL-001-T01',
    title: 'Unaligned Heavyweight Tee',
    priceCents: 7500,
    sizes: { S: 8, M: 14, L: 11, XL: 6 },
  },
  '02': {
    code: 'OFL-001-H01',
    title: 'Concrete Box Hoodie',
    priceCents: 16500,
    sizes: { S: 5, M: 9, L: 7, XL: 3 },
  },
  '03': {
    code: 'OFL-001-P01',
    title: 'Transit Utility Cargo',
    priceCents: 19000,
    sizes: { '28': 4, '30': 8, '32': 6, '34': 3 },
  },
  '04': {
    code: 'OFL-001-T02',
    title: 'Static Oversized Tee',
    priceCents: 7000,
    sizes: { S: 9, M: 12, L: 10, XL: 5 },
  },
  '05': {
    code: 'OFL-001-J01',
    title: 'After Hours Jacket',
    priceCents: 28500,
    sizes: { S: 3, M: 5, L: 2, XL: 2 },
  },
  '06': {
    code: 'OFL-001-A01',
    title: 'OutFlo Studio Cap',
    priceCents: 5500,
    sizes: { 'ONE SIZE': 15 },
  },
};

const FREE_SHIPPING_CENTS = 20000;
const STANDARD_SHIPPING_CENTS = 1000;

interface PersistedState {
  inventory: Record<string, Record<string, number>>;
  orders: Array<{
    orderNumber: string;
    name: string;
    email: string;
    city: string;
    count: number;
    subtotalCents: number;
    shippingCents: number;
    totalCents: number;
    createdAt: string;
  }>;
  subscribers: string[];
}

function createInitialInventory(): Record<string, Record<string, number>> {
  const inv: Record<string, Record<string, number>> = {};
  for (const [id, entry] of Object.entries(DEFAULT_CATALOG)) {
    inv[id] = { ...entry.sizes };
  }
  return inv;
}

function loadStore(): PersistedState {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && parsed.inventory && Array.isArray(parsed.orders) && Array.isArray(parsed.subscribers)) {
        const inv = createInitialInventory();
        for (const [id, sizes] of Object.entries(parsed.inventory)) {
          if (inv[id] && sizes && typeof sizes === 'object') {
            for (const [sz, qty] of Object.entries(sizes)) {
              if (typeof qty === 'number' && qty >= 0 && sz in inv[id]) {
                inv[id][sz] = qty;
              }
            }
          }
        }
        return {
          inventory: inv,
          orders: parsed.orders.slice(-100),
          subscribers: parsed.subscribers.slice(-500),
        };
      }
    }
  } catch {
    // Fallback to clean seed state
  }
  return {
    inventory: createInitialInventory(),
    orders: [],
    subscribers: [],
  };
}

function saveStore(state: PersistedState): void {
  try {
    fs.writeFileSync(STORE_PATH, JSON.stringify(state), 'utf8');
  } catch {
    // Non-fatal in ephemeral containers
  }
}

function formatGbp(pence: number): string {
  return `£${(pence / 100).toFixed(2)}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  const store = loadStore();

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, drop: 'OFL-001' });
  });

  app.get('/api/inventory', (_req: Request, res: Response) => {
    res.json({ inventory: store.inventory });
  });

  app.post('/api/newsletter', (req: Request, res: Response) => {
    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!emailRaw || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }

    const already = store.subscribers.includes(emailRaw);
    if (!already) {
      store.subscribers.push(emailRaw);
      saveStore(store);
    }

    res.json({
      status: already ? 'already_registered' : 'registered',
      email: emailRaw.toUpperCase(),
    });
  });

  app.post('/api/checkout', (req: Request, res: Response) => {
    const body = req.body || {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const address = typeof body.address === 'string' ? body.address.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const postal = typeof body.postal === 'string' ? body.postal.trim() : '';
    const items = Array.isArray(body.items) ? body.items : [];

    if (!name || !address || !city || !postal || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Complete all dispatch details with a valid email.' });
      return;
    }

    if (items.length === 0) {
      res.status(400).json({ error: 'Your bag is empty.' });
      return;
    }

    const normalizedItems: Array<{ productId: string; size: string; qty: number }> = [];
    for (const raw of items) {
      const productId = typeof raw?.productId === 'string' ? raw.productId : '';
      const size = typeof raw?.size === 'string' ? raw.size : '';
      const qty = Number(raw?.qty);
      const spec = DEFAULT_CATALOG[productId];
      if (!spec || !(size in spec.sizes) || !Number.isInteger(qty) || qty <= 0 || qty > 20) {
        res.status(400).json({ error: 'Invalid garment specification in bag.' });
        return;
      }
      normalizedItems.push({ productId, size, qty });
    }

    // Atomic stock verification before decrementing
    const requestedTotals = new Map<string, number>();
    for (const line of normalizedItems) {
      const key = `${line.productId}__${line.size}`;
      requestedTotals.set(key, (requestedTotals.get(key) || 0) + line.qty);
    }

    for (const [key, qty] of requestedTotals.entries()) {
      const [productId, size] = key.split('__');
      const available = store.inventory[productId]?.[size] ?? 0;
      if (qty > available) {
        const title = DEFAULT_CATALOG[productId]?.title || 'Garment';
        res.status(409).json({
          error:
            available === 0
              ? `${title} (${size}) is sold out.`
              : `Only ${available} left for ${title} (${size}).`,
          inventory: store.inventory,
        });
        return;
      }
    }

    let subtotalCents = 0;
    let totalCount = 0;
    for (const line of normalizedItems) {
      store.inventory[line.productId][line.size] -= line.qty;
      subtotalCents += DEFAULT_CATALOG[line.productId].priceCents * line.qty;
      totalCount += line.qty;
    }

    const shippingCents = subtotalCents >= FREE_SHIPPING_CENTS ? 0 : STANDARD_SHIPPING_CENTS;
    const totalCents = subtotalCents + shippingCents;
    const orderNumber = `OFL-${Math.floor(1040 + Math.random() * 8900)}`;

    const orderRecord = {
      orderNumber,
      name,
      email,
      city,
      count: totalCount,
      subtotalCents,
      shippingCents,
      totalCents,
      createdAt: new Date().toISOString(),
    };
    store.orders.push(orderRecord);
    saveStore(store);

    res.json({
      orderNumber,
      name,
      email,
      city,
      count: totalCount,
      subtotalCents,
      shippingCents,
      totalCents,
      totalFormatted: formatGbp(totalCents),
      shippingLabel: shippingCents === 0 ? 'Complimentary Courier' : 'Standard Tracked',
      inventory: store.inventory,
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[OutFlo] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[OutFlo] Failed to start server:', err);
  process.exit(1);
});
