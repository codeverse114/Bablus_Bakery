/**
 * BACKREY BASES - REAL BAKERY CATALOG SEED
 * Replaces sample pizza/burger items with the real Pav, Kulcha & Sub/Loaf catalog
 * and configures simplified single-pool stock (use_separate_shop_stock = false).
 */

require('dotenv').config();
const postgres = require('./postgres');

const REAL_PRODUCTS = [
  {
    id: 'p1',
    code: 'LOAF-WHITE-FT',
    name: 'Normal White Loaf',
    category: 'Sub & Loaves',
    pack_size: '1 pc (Footlong)',
    retail_price: 60,
    wholesale_price: 100,
    stock: 60,
    low_stock_threshold: 15,
    is_live: true,
    min_wholesale_qty: 1,
    image: '/images/normal-white-loaf.webp',
    tagline: 'Soft golden white footlong loaf',
    description: 'Freshly baked classic white loaf with a tender crumb and golden crust.',
    hsn_code: '',
    gst_rate: 0
  },
  {
    id: 'p2',
    code: 'LOAF-WHITE-6IN',
    name: '6-inch White Loaf',
    category: 'Sub & Loaves',
    pack_size: '1 pc (6-inch)',
    retail_price: 60,
    wholesale_price: 100,
    stock: 60,
    low_stock_threshold: 15,
    is_live: true,
    min_wholesale_qty: 1,
    image: '/images/normal-white-loaf.webp',
    tagline: 'Compact 6-inch white sub loaf',
    description: '6-inch soft white sub loaf ideal for single sandwiches and snack portions.',
    hsn_code: '',
    gst_rate: 0
  },
  {
    id: 'p3',
    code: 'LOAF-GARLIC',
    name: 'Garlic Loaf',
    category: 'Sub & Loaves',
    pack_size: '1 pc (Garlic)',
    retail_price: 80,
    wholesale_price: 150,
    stock: 60,
    low_stock_threshold: 15,
    is_live: true,
    min_wholesale_qty: 1,
    image: '/images/garlic-loaf.webp',
    tagline: 'Aromatic roasted garlic & herb glazed loaf',
    description: 'Savory glazed loaf topped with roasted garlic and herb seasoning.',
    hsn_code: '',
    gst_rate: 0
  },
  {
    id: 'p4',
    code: 'SUB-MULTIGRAIN',
    name: 'Footlong Sub Multigrain',
    category: 'Sub & Loaves',
    pack_size: '1 pc (Footlong)',
    retail_price: 80,
    wholesale_price: 150,
    stock: 60,
    low_stock_threshold: 15,
    is_live: true,
    min_wholesale_qty: 1,
    image: '/images/footlong-multigrain-sub.webp',
    tagline: 'Seeded multigrain footlong sub roll',
    description: 'Wholesome multigrain footlong sub crusted with toasted oats and seeds.',
    hsn_code: '',
    gst_rate: 0
  },
  {
    id: 'p5',
    code: 'PAV-BOMBAY-6',
    name: 'Bombay Pav',
    category: 'Pav',
    pack_size: 'Pack of 6 pcs',
    retail_price: 60,
    wholesale_price: 60,
    stock: 60,
    low_stock_threshold: 15,
    is_live: true,
    min_wholesale_qty: 1,
    image: '/images/bombay-pav.webp',
    tagline: 'Pillowy soft traditional ladi pav • 6 pcs pack',
    description: 'Light, fluffy Bombay-style ladi pav ideal for pav bhaji, vada pav, and dabeli.',
    hsn_code: '',
    gst_rate: 0
  },
  {
    id: 'p6',
    code: 'PAV-ATTA-6',
    name: 'Atta Pav',
    category: 'Pav',
    pack_size: 'Pack of 6 pcs',
    retail_price: 80,
    wholesale_price: 70,
    stock: 60,
    low_stock_threshold: 15,
    is_live: true,
    min_wholesale_qty: 1,
    image: '/images/atta-pav.webp',
    tagline: 'Whole-wheat atta pav • 6 pcs pack',
    description: 'Nutritious whole-wheat atta pav baked soft and airy, packed fresh in sets of 6 pieces.',
    hsn_code: '',
    gst_rate: 0
  },
  {
    id: 'p7',
    code: 'KUL-PLAIN-6',
    name: 'Kulcha',
    category: 'Kulcha',
    pack_size: 'Pack of 6 pcs',
    retail_price: 40,
    wholesale_price: 40,
    stock: 60,
    low_stock_threshold: 15,
    is_live: true,
    min_wholesale_qty: 1,
    image: '/images/kulcha.webp',
    tagline: 'Soft classic kulcha topped with nigella & coriander • 6 pcs',
    description: 'Fluffy, ready-to-toast kulcha flatbreads packed fresh in sets of 6 pieces.',
    hsn_code: '',
    gst_rate: 0
  },
  {
    id: 'p8',
    code: 'KUL-ATTA-6',
    name: 'Atta Kulcha',
    category: 'Kulcha',
    pack_size: 'Pack of 6 pcs',
    retail_price: 50,
    wholesale_price: 50,
    stock: 60,
    low_stock_threshold: 15,
    is_live: true,
    min_wholesale_qty: 1,
    image: '/images/atta-kulcha.webp',
    tagline: 'Whole-wheat atta kulcha with sesame seeds • 6 pcs',
    description: 'Wholesome atta kulcha flatbreads baked tender for quick heating, packed in 6 pieces.',
    hsn_code: '',
    gst_rate: 0
  }
];

function buildRealPriceListItems() {
  const items = [];
  for (const p of REAL_PRODUCTS) {
    const isLoaf = p.category === 'Sub & Loaves';
    // Regular (Shop) Retail Standard
    items.push({
      price_list_id: 'pl-reg-std',
      product_id: p.id,
      unit: isLoaf ? 'piece' : 'pack',
      pack_size: 1,
      price: p.retail_price,
      price_paise: Math.round(p.retail_price * 100),
      moq: 1
    });
    // Shopkeepers Standard
    items.push({
      price_list_id: 'pl-shp-std',
      product_id: p.id,
      unit: 'pack',
      pack_size: isLoaf ? 3 : 1,
      price: p.wholesale_price,
      price_paise: Math.round(p.wholesale_price * 100),
      moq: 1
    });
    // Factory Standard
    items.push({
      price_list_id: 'pl-fac-std',
      product_id: p.id,
      unit: 'pack',
      pack_size: isLoaf ? 3 : 1,
      price: p.wholesale_price,
      price_paise: Math.round(p.wholesale_price * 100),
      moq: 1
    });
  }
  return items;
}

function applyRealCatalog(store) {
  store.products = REAL_PRODUCTS.map(p => ({ ...p }));
  store.price_list_items = buildRealPriceListItems();
  store.settings.use_separate_shop_stock = false;
  store.location_stock = [];
  for (const p of store.products) {
    store.location_stock.push({ location_id: 'loc-shop', product_id: p.id, qty: p.stock });
    store.location_stock.push({ location_id: 'loc-factory', product_id: p.id, qty: 0 });
  }

  // Replace stale pizza/Indiranagar sample order BB-900123 with real catalog items in Punjab
  const demoOrder = (store.orders || []).find(o => o.orderNo === 'BB-900123');
  if (demoOrder) {
    demoOrder.customer = {
      ...demoOrder.customer,
      address: 'Model Town Market, Phagwara',
      city: 'Phagwara, Punjab',
      state: 'Punjab'
    };
    demoOrder.items = [
      {
        id: 'p1',
        code: 'LOAF-WHITE-FT',
        name: 'Normal White Loaf',
        pack_size: 'Pack of 3 (Wholesale)',
        unit_price: 100,
        quantity: 6,
        total: 600,
        image: '/images/normal-white-loaf.jpg'
      },
      {
        id: 'p5',
        code: 'PAV-BOMBAY-6',
        name: 'Bombay Pav',
        pack_size: 'Pack of 6 pcs',
        unit_price: 60,
        quantity: 10,
        total: 600,
        image: '/images/bombay-pav.jpg'
      }
    ];
    demoOrder.subtotal = 1200;
    demoOrder.grand_total = 1200;
  }
}

async function replaceDatabaseCatalog(store) {
  const db = postgres.getPool();
  if (!db) return false;

  applyRealCatalog(store);

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM price_list_items');
    await client.query('DELETE FROM location_stock');
    await client.query('DELETE FROM products');
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  postgres.resetSyncSnapshot();
  store.persistenceEnabled = true;
  await store.persist();
  console.log(`[Seed] Synced ${store.products.length} real bakery products & single-stock settings to Supabase PostgreSQL.`);
  return true;
}

async function seedDatabase() {
  const store = require('../models/store');
  const db = postgres.getPool();
  if (!db) {
    console.error('DATABASE_URL is not configured or pg is unavailable.');
    process.exit(1);
  }

  await store.initDatabase();
  await replaceDatabaseCatalog(store);
  await db.end();
}

if (require.main === module) {
  seedDatabase().catch(err => {
    console.error('[Seed Failed]', err);
    process.exit(1);
  });
}

module.exports = {
  REAL_PRODUCTS,
  applyRealCatalog,
  replaceDatabaseCatalog
};
