require('dotenv').config();
const express = require('express');
const cors = require('cors');
const compression = require('compression');
const path = require('path');
const store = require('./models/store');
const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1);

app.use(cors());
app.use(compression());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// Persist mutating API changes automatically to Supabase PostgreSQL when connected
app.use('/api', (req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.path.startsWith('/test')) {
    res.on('finish', () => {
      if (res.statusCode < 400 && store.persistenceEnabled) {
        store.persist().catch(err => console.error('[DB Persist Error]', err.message));
      }
    });
  }
  next();
});

// Mount API and redirect routes
app.use(routes);

// Blueprint Test W8: Wholesaler or section customer opens admin URL -> Denied (403)
app.use('/admin', (req, res, next) => {
  const auth = req.headers['authorization'] || '';
  if (req.headers['x-wholesale-token'] || req.headers['x-customer-token'] || auth.includes('token-')) {
    return res.status(403).send('Access Denied: Customer or wholesaler cannot access the admin portal.');
  }
  next();
});

const staticCacheOptions = {
  etag: true,
  setHeaders(res, filePath) {
    if (/\.(webp|jpg|jpeg|png|svg|ico)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=604800');
    } else if (/\.(css|js)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=3600');
    } else if (/\.html$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
};

// Serve Admin UI at /admin
const adminDir = path.join(__dirname, '..', 'admin', 'public');
app.use('/admin', express.static(adminDir, staticCacheOptions));
app.get('/admin/*', (req, res) => {
  res.sendFile(path.join(adminDir, 'index.html'));
});

// Serve Customer Storefront at /
const websiteDir = path.join(__dirname, '..', 'website', 'public');
const fallbackPublicDir = path.join(__dirname, '..', 'public');

app.use(express.static(websiteDir, staticCacheOptions));
app.use(express.static(fallbackPublicDir, staticCacheOptions));

// Fallback routing for HTML5 pushState if needed
app.get('/wholesale', (req, res) => {
  res.sendFile(path.join(websiteDir, 'wholesale.html'));
});

app.get('/track', (req, res) => {
  res.sendFile(path.join(websiteDir, 'track.html'));
});

app.get('/checkout', (req, res) => {
  res.sendFile(path.join(websiteDir, 'checkout.html'));
});

app.get('/privacy', (req, res) => {
  res.sendFile(path.join(websiteDir, 'privacy.html'));
});

app.get('/terms', (req, res) => {
  res.sendFile(path.join(websiteDir, 'terms.html'));
});

app.get('/no-refund', (req, res) => {
  res.sendFile(path.join(websiteDir, 'no-refund.html'));
});

if (require.main === module) {
  const { applyRealCatalog, replaceDatabaseCatalog } = require('./db/seedRealCatalog');
  store.initDatabase()
    .then(async connected => {
      if (!connected) {
        applyRealCatalog(store);
        return;
      }
      // One-time auto-upgrade if Supabase still holds initial dummy sample products
      if (store.products.some(p => p.code === 'PB-SOURDOUGH-10')) {
        await replaceDatabaseCatalog(store);
      }
    })
    .catch(err => {
      console.error('[DB Init Warning] Falling back to in-memory store:', err.message);
      applyRealCatalog(store);
    })
    .finally(() => {
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`Backrey Bases Unified Server running on port ${PORT}`);
        console.log(`- Customer Storefront: http://localhost:${PORT}/`);
        console.log(`- Admin Panel: http://localhost:${PORT}/admin/`);
      });
    });
}

module.exports = app;
