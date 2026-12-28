/**
 * BACKREY BASES - ADMIN & KITCHEN OPERATIONS CONTROLLER
 */

const API_BASE = '/api/admin';
let currentUser = null;
let currentProducts = [];
let currentInventory = [];
let posCart = [];
let posPaymentMode = 'Cash';

let deferredPwaPrompt = null;

// Register Service Worker & PWA Install Prompt for Admin Ops
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin/' }).catch(() => {});
  });
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPwaPrompt = e;
  const installBtn = document.getElementById('btnInstallPwa');
  if (installBtn) installBtn.style.display = 'inline-flex';
});

window.addEventListener('appinstalled', () => {
  deferredPwaPrompt = null;
  const installBtn = document.getElementById('btnInstallPwa');
  if (installBtn) installBtn.style.display = 'none';
});

async function installAdminPwa() {
  if (!deferredPwaPrompt) {
    alert('To install: open your browser menu (⋮ or Share) and tap "Add to Home Screen".');
    return;
  }
  deferredPwaPrompt.prompt();
  await deferredPwaPrompt.userChoice;
  deferredPwaPrompt = null;
  const installBtn = document.getElementById('btnInstallPwa');
  if (installBtn) installBtn.style.display = 'none';
}

function toggleMobileSidebar() {
  const sidebar = document.getElementById('adminSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (sidebar) sidebar.classList.toggle('open');
  if (backdrop) backdrop.classList.toggle('open');
}

function closeMobileSidebar() {
  const sidebar = document.getElementById('adminSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (sidebar) sidebar.classList.remove('open');
  if (backdrop) backdrop.classList.remove('open');
}

window.addEventListener('resize', () => {
  if (window.innerWidth > 900) {
    closeMobileSidebar();
  }
});

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  const savedToken = localStorage.getItem('bb_admin_token');
  const savedUser = localStorage.getItem('bb_admin_user');

  if (savedToken && savedUser) {
    try {
      currentUser = JSON.parse(savedUser);
      enterAppShell();
      return;
    } catch (e) {
      localStorage.removeItem('bb_admin_token');
      localStorage.removeItem('bb_admin_user');
    }
  }

  showLoginView();
});

// Auth helper
function getAuthHeaders() {
  const token = localStorage.getItem('bb_admin_token') || '';
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };
}

// ==========================================
// LOGIN & AUTH
// ==========================================
function quickFillLogin(email, password) {
  document.getElementById('adminEmail').value = email;
  document.getElementById('adminPassword').value = password;
}

document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const alertEl = document.getElementById('loginAlert');
  alertEl.style.display = 'none';

  const email = document.getElementById('adminEmail').value.trim();
  const password = document.getElementById('adminPassword').value;

  try {
    const res = await fetch(`${API_BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();

    if (!res.ok || !data.success) {
      alertEl.textContent = data.error || 'Login failed. Please check credentials.';
      alertEl.style.display = 'flex';
      return;
    }

    localStorage.setItem('bb_admin_token', data.token);
    localStorage.setItem('bb_admin_user', JSON.stringify(data.user));
    currentUser = data.user;

    enterAppShell();
  } catch (err) {
    alertEl.textContent = 'Server connection error. Please try again.';
    alertEl.style.display = 'flex';
  }
});

function logoutAdmin() {
  localStorage.removeItem('bb_admin_token');
  localStorage.removeItem('bb_admin_user');
  currentUser = null;
  showLoginView();
}

function showLoginView() {
  document.getElementById('loginView').style.display = 'flex';
  document.getElementById('appShell').style.display = 'none';
}

async function ensureProductsLoaded() {
  if (currentProducts.length > 0) return;
  try {
    const res = await fetch(`${API_BASE}/products`, { headers: getAuthHeaders() });
    const data = await res.json();
    if (data.success && Array.isArray(data.products)) {
      currentProducts = data.products;
    }
  } catch (e) {}
}

function enterAppShell() {
  document.getElementById('loginView').style.display = 'none';
  document.getElementById('appShell').style.display = 'flex';

  document.getElementById('currentUserName').textContent = currentUser.name || currentUser.email;
  const roleEl = document.getElementById('currentUserRole');
  roleEl.textContent = (currentUser.role || 'staff').toUpperCase();
  roleEl.className = `user-role-badge role-${currentUser.role}`;

  // Role-based UI gating (Security Rule 2 & Test X7)
  const isOwner = currentUser.role === 'owner';
  document.querySelectorAll('.owner-only').forEach(el => {
    if (el.classList.contains('legacy-hidden')) return;
    el.style.display = isOwner ? 'flex' : 'none';
  });

  ensureProductsLoaded();
  checkDbHealthBanner();
  switchTab('dashboard');
}

async function checkDbHealthBanner() {
  const banner = document.getElementById('dbOfflineBanner');
  if (!banner) return;
  try {
    const res = await fetch('/api/health');
    const data = await res.json();
    if (data.db_offline_safe_mode) {
      banner.className = 'alert-box alert-danger';
      document.getElementById('dbOfflineTitle').textContent = 'Database Offline — Safe Mode Active';
      banner.style.display = 'flex';
    } else if (data.persistence === 'memory') {
      banner.className = 'alert-box alert-warning';
      document.getElementById('dbOfflineTitle').textContent = 'Preview / Memory Mode (Database Not Connected)';
      document.getElementById('dbOfflineBody').innerHTML =
        'Running without PostgreSQL (changes are temporary and reset on server restart). ' +
        'In production, if the database goes offline, online checkout pauses automatically so no paid order is lost — contact your developer if this appears live.';
      banner.style.display = 'flex';
    } else {
      banner.style.display = 'none';
    }
  } catch (e) {}
}

// ==========================================
// TAB SWITCHING
// ==========================================
function switchTab(tabId, filterArg = null) {
  closeMobileSidebar();
  // If staff tries to click an owner-only tab, deny (Blueprint Section 15.9)
  if (['wholesale', 'reports', 'settings', 'transfers', 'price-log'].includes(tabId) && currentUser.role !== 'owner') {
    alert('Access Denied: Restricted to Owner role only.');
    return;
  }

  let activeDataTab = tabId;
  if (tabId === 'orders' && filterArg && filterArg !== 'All') {
    activeDataTab = `orders-${filterArg.toLowerCase()}`;
    const secSelect = document.getElementById('orderSectionFilter');
    if (secSelect) secSelect.value = filterArg.toLowerCase();
  } else if (tabId === 'orders' && filterArg === 'All') {
    const secSelect = document.getElementById('orderSectionFilter');
    if (secSelect) secSelect.value = 'All';
  }

  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.toggle('active', link.getAttribute('data-tab') === activeDataTab);
  });

  document.querySelectorAll('.tab-pane').forEach(pane => {
    pane.style.display = pane.id === `tab-${tabId}` ? 'block' : 'none';
  });

  const titles = {
    dashboard: 'Operations Dashboard',
    orders: 'Orders & Fulfillment',
    pos: 'Point of Sale (POS) Counter Entry',
    inventory: useSeparateShopStockFlag ? 'Stock by Location (Factory & Shop) & Audit Log' : 'Stock & Inventory & Audit Log',
    transfers: 'Dual Location Stock Transfers (Factory ↔ Shop)',
    'price-log': 'Price & MOQ Change Audit Log',
    products: 'Products & Recipe Catalog',
    invoices: 'Tax Invoices Registry (Sequential, No Gaps)',
    notifications: 'Notifications & Alert Diagnostics',
    wholesale: 'Wholesale B2B Clients & Custom Pricing',
    reports: 'Sectioned Sales & Billing Reports',
    settings: 'Bakery Configuration & Staff'
  };
  document.getElementById('pageTitle').textContent = titles[tabId] || 'Bakery Console';

  if (tabId === 'dashboard') loadDashboard();
  if (tabId === 'orders') loadOrders();
  if (tabId === 'pos') initPos();
  if (tabId === 'inventory') loadInventory();
  if (tabId === 'transfers') loadTransfers();
  if (tabId === 'price-log') loadPriceLog();
  if (tabId === 'products') loadProducts();
  if (tabId === 'invoices') loadInvoices();
  if (tabId === 'notifications') loadNotifications();
  if (tabId === 'wholesale') loadWholesaleClients();
  if (tabId === 'reports') loadReports();
  if (tabId === 'settings') loadSettings();
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatOrderAddress(customer) {
  const c = customer || {};
  const parts = [c.address, c.landmark ? `Near ${c.landmark}` : '', c.city].filter(Boolean);
  return parts.join(', ');
}

function formatOrderItemsSummary(items) {
  return (items || []).map(i => {
    const qty = i.quantity || 1;
    const unit = i.unit ? ` ${i.unit}` : '';
    const name = i.name || i.productName || 'Item';
    return `${qty}${unit} × ${name}`;
  }).join(', ');
}

// ==========================================
// 1. DASHBOARD
// ==========================================
let useSeparateShopStockFlag = false;

function syncSeparateStockUI(useSeparate) {
  useSeparateShopStockFlag = Boolean(useSeparate);
  const isOwner = currentUser && currentUser.role === 'owner';
  const transfersLink = document.getElementById('navTransfersLink');
  if (transfersLink) {
    transfersLink.style.display = (isOwner && useSeparate) ? 'flex' : 'none';
  }
  const invLabel = document.getElementById('navInventoryLabel');
  if (invLabel) {
    invLabel.textContent = useSeparate ? 'Stock by location (Factory, Shop)' : 'Stock & Inventory';
  }
  document.querySelectorAll('.dual-stock-col').forEach(el => {
    el.style.display = useSeparate ? '' : 'none';
  });
}

async function loadDashboard() {
  const recentTbodyInit = document.getElementById('recentOrdersTbody');
  if (recentTbodyInit && !recentTbodyInit.dataset.loaded) {
    recentTbodyInit.innerHTML = tableSkeleton(7, 4);
  }
  try {
    const res = await fetch(`${API_BASE}/dashboard`, { headers: getAuthHeaders() });
    if (res.status === 401) return logoutAdmin();
    const data = await res.json();
    if (!data.success) return;
    if (recentTbodyInit) recentTbodyInit.dataset.loaded = '1';

    syncSeparateStockUI(Boolean(data.use_separate_shop_stock));

    const m = data.metrics;
    document.getElementById('metricTodayOrders').textContent = m.today_orders;
    document.getElementById('metricTodayRevenue').textContent = `₹${m.today_revenue}`;
    document.getElementById('metricPendingPacking').textContent = m.pending_packing_count;
    document.getElementById('metricLowStock').textContent = m.low_stock_count;
    document.getElementById('metricOutOfStock').textContent = m.out_of_stock_count;
    document.getElementById('badgePendingOrders').textContent = m.pending_packing_count;

    // Render recent orders
    const tbody = document.getElementById('recentOrdersTbody');
    if (!data.recent_orders || data.recent_orders.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 20px;">No recent orders.</td></tr>';
      return;
    }

    tbody.innerHTML = data.recent_orders.map(order => {
      const addr = formatOrderAddress(order.customer);
      const itemsText = formatOrderItemsSummary(order.items);
      return `
      <tr>
        <td><strong>${escapeHtml(order.orderNo)}</strong></td>
        <td>
          <div style="font-weight:600;">${escapeHtml(order.customer?.name || 'Walk-in')}</div>
          ${order.customer?.mobile ? `<small style="color:var(--primary);">📞 ${escapeHtml(order.customer.mobile)}</small>` : ''}
          ${addr ? `<div style="font-size:0.75rem; color:var(--muted); max-width:220px; margin-top:2px;">📍 ${escapeHtml(addr)}</div>` : ''}
          ${itemsText ? `<div style="font-size:0.75rem; color:var(--dark); max-width:220px; margin-top:2px;">🧺 ${escapeHtml(itemsText)}</div>` : ''}
        </td>
        <td>
          <span class="badge badge-channel ${(order.channel || order.tag || '').toLowerCase()}">
            ${escapeHtml(order.channel || order.tag || 'Online')}
          </span>
        </td>
        <td><strong>₹${order.grand_total}</strong></td>
        <td><span class="badge badge-${order.status.toLowerCase().replace(/\s+/g, '-')}">${escapeHtml(order.status)}</span></td>
        <td>${new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
        <td>
          <div style="display:flex; gap:4px; flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" onclick="openOrderDetailModal('${escapeHtml(order.orderNo)}')">👁️ View</button>
            <button class="btn btn-outline btn-sm" onclick="switchTab('orders')">Orders</button>
          </div>
        </td>
      </tr>
    `;
    }).join('');
  } catch (err) {
    console.error('Error loading dashboard:', err);
  }
}

// ==========================================
// 2. ORDERS MANAGEMENT
// ==========================================
function tableSkeleton(colspan, rows = 4) {
  return Array.from({ length: rows }, () => `
    <tr>
      ${Array.from({ length: colspan }, (_, i) => `<td><span class="skeleton-bar" style="width:${i === 0 ? '70%' : i === colspan - 1 ? '55%' : '85%'};"></span></td>`).join('')}
    </tr>
  `).join('');
}

async function loadOrders() {
  try {
    const tbodyInit = document.getElementById('ordersTbody');
    if (tbodyInit && !tbodyInit.dataset.loaded) {
      tbodyInit.innerHTML = tableSkeleton(7, 4);
    }
    const status = document.getElementById('orderStatusFilter').value;
    const channel = document.getElementById('orderChannelFilter').value;
    const section = document.getElementById('orderSectionFilter')?.value || 'All';
    const search = (document.getElementById('orderSearchInput')?.value || '').trim();

    const query = new URLSearchParams();
    if (status && status !== 'All') query.set('status', status);
    if (channel && channel !== 'All') query.set('channel', channel);
    if (section && section !== 'All') query.set('section', section);
    if (search) query.set('search', search);

    const res = await fetch(`${API_BASE}/orders?${query.toString()}`, { headers: getAuthHeaders() });
    if (res.status === 401) return logoutAdmin();
    const data = await res.json();

    const tbody = document.getElementById('ordersTbody');
    tbody.dataset.loaded = '1';
    if (!data.orders || data.orders.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 24px;">No matching orders found.</td></tr>';
      return;
    }

    tbody.innerHTML = data.orders.map(order => {
      const itemsHtml = (order.items || []).length
        ? order.items.map(i => `<div><strong>${i.quantity || 1}×</strong> ${escapeHtml(i.name || i.productName || 'Item')}${i.pack_size ? ` <small style="color:var(--muted);">(${escapeHtml(i.pack_size)})</small>` : ''}</div>`).join('')
        : '<span style="color:var(--muted);">No items listed</span>';
      const nextStatus = getNextOrderStatus(order.status);
      const rawSec = (order.section || (order.tag === 'Wholesale' ? 'shopkeeper' : 'regular')).toLowerCase();
      const secName = (rawSec === 'factory' || rawSec === 'shopkeeper') ? 'WHOLESALE' : 'RETAIL';
      const listLabel = order.price_list_id ? `Special (${order.price_list_id})` : 'Standard';
      const stockLocLabel = useSeparateShopStockFlag
        ? ` • ${order.stock_location_id === 'loc-factory' ? '🏭 Factory' : '🏪 Shop'}`
        : '';
      const addr = formatOrderAddress(order.customer);
      const notes = order.customer?.notes || order.internalNotes || '';

      return `
        <tr>
          <td>
            <strong>${escapeHtml(order.orderNo)}</strong>
            <div style="font-size:0.75rem; color:var(--primary); font-weight:600;">${escapeHtml(order.invoiceNo || '')}</div>
            <div style="font-size:0.75rem; color:var(--muted);">${new Date(order.createdAt).toLocaleDateString()}</div>
          </td>
          <td style="min-width:190px; max-width:260px;">
            <div style="font-weight:600;">${escapeHtml(order.customer?.name || 'Customer')}</div>
            ${order.customer?.mobile ? `<a href="tel:${escapeHtml(order.customer.mobile)}" style="color:var(--primary); font-size:0.85rem; display:inline-block; margin-top:2px;">📞 +91 ${escapeHtml(order.customer.mobile)}</a>` : '—'}
            <div style="font-size:0.8rem; color:var(--dark); margin-top:4px; line-height:1.35;">
              📍 ${escapeHtml(addr || 'Walk-in / Self Pickup')}
            </div>
            ${notes ? `<div style="font-size:0.75rem; color:var(--primary); margin-top:3px;">📝 ${escapeHtml(notes)}</div>` : ''}
          </td>
          <td>
            <span class="badge badge-channel ${rawSec === 'regular' ? 'regular' : 'shopkeeper'}">
              ${secName}
            </span>
            <div style="font-size:0.74rem; color:var(--muted); margin-top:3px;">${escapeHtml(listLabel + stockLocLabel)}</div>
          </td>
          <td style="min-width: 180px; max-width: 260px; font-size: 0.85rem;">
            ${itemsHtml}
          </td>
          <td><strong style="color:var(--primary);">₹${order.grand_total}</strong></td>
          <td>
            <div style="margin-bottom: 6px;">
              <span class="badge badge-${order.status.toLowerCase().replace(/\s+/g, '-')}">${escapeHtml(order.status)}</span>
            </div>
            ${nextStatus ? `
              <button class="btn btn-primary btn-sm" onclick="advanceOrderStatus('${escapeHtml(order.orderNo)}', '${escapeHtml(nextStatus)}')">
                Mark as ${escapeHtml(nextStatus)} →
              </button>
            ` : (['Cancelled', 'Refunded'].includes(order.status)
              ? `<span style="color:var(--danger); font-size:0.82rem; font-weight:700;">✕ ${escapeHtml(order.status)}</span>`
              : '<span style="color:var(--success); font-size:0.82rem; font-weight:700;">✓ Completed</span>')}
          </td>
          <td>
            <div style="display:flex; flex-direction:column; gap:4px;">
              <button type="button" onclick="openOrderDetailModal('${escapeHtml(order.orderNo)}')" class="btn btn-primary btn-sm">
                👁️ Full Details
              </button>
              <button type="button" onclick="openPackingSlip('${escapeHtml(order.orderNo)}')" class="btn btn-outline btn-sm">
                🖨️ Packing Slip
              </button>
              <a href="/api/invoices/${encodeURIComponent(order.orderNo)}" target="_blank" class="btn btn-outline btn-sm">
                📄 Tax Invoice
              </a>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    console.error('Error loading orders:', err);
  }
}

async function openOrderDetailModal(orderNo) {
  const modal = document.getElementById('orderDetailModal');
  const titleEl = document.getElementById('orderDetailTitle');
  const metaEl = document.getElementById('orderDetailMeta');
  const bodyEl = document.getElementById('orderDetailBody');
  const footerEl = document.getElementById('orderDetailFooter');

  titleEl.textContent = `Order ${orderNo}`;
  metaEl.textContent = 'Loading...';
  bodyEl.innerHTML = `
    <div style="display:grid; gap:12px; padding:6px 0;">
      <span class="skeleton-bar tall" style="width:45%;"></span>
      <span class="skeleton-bar" style="width:80%;"></span>
      <span class="skeleton-bar" style="width:65%;"></span>
      <span class="skeleton-bar" style="width:90%;"></span>
    </div>
  `;
  modal.style.display = 'flex';

  try {
    const res = await fetch(`${API_BASE}/orders/${encodeURIComponent(orderNo)}`, { headers: getAuthHeaders() });
    if (res.status === 401) return logoutAdmin();
    const data = await res.json();
    if (!res.ok || !data.success || !data.order) {
      bodyEl.innerHTML = `<div style="color:var(--danger); padding:16px;">${escapeHtml(data.error || 'Could not load order')}</div>`;
      return;
    }

    const order = data.order;
    window.__currentDetailOrder = order;
    const c = order.customer || {};
    const addr = formatOrderAddress(c) || 'Walk-in / Self Pickup';
    const notes = c.notes || order.internalNotes || '';
    const nextStatus = getNextOrderStatus(order.status);
    const slotInfo = (c.delivery_date || c.delivery_slot)
      ? `<div style="margin-top:6px; font-size:0.86rem; color:#9A3412;"><strong>🗓️ Delivery Slot:</strong> ${escapeHtml([c.delivery_date, c.delivery_slot].filter(Boolean).join(' • '))}</div>`
      : '';

    metaEl.textContent = `${order.invoiceNo || ''} • ${new Date(order.createdAt).toLocaleString()} • ${order.channel || order.tag || 'Online'}`;

    const itemsRows = (order.items || []).map(i => `
      <tr>
        <td>
          <div style="font-weight:600;">${escapeHtml(i.name || i.productName || 'Item')}</div>
          <small style="color:var(--muted);">${escapeHtml(i.pack_size || '')}</small>
        </td>
        <td>${i.quantity || 1}${i.unit ? ` ${escapeHtml(i.unit)}` : ''}</td>
        <td>₹${i.unit_price ?? '—'}</td>
        <td style="text-align:right;"><strong>₹${i.total ?? ((i.unit_price || 0) * (i.quantity || 1))}</strong></td>
      </tr>
    `).join('');

    bodyEl.innerHTML = `
      <div style="display:grid; gap:12px;">
        <div style="padding:12px; background:#FAF6F0; border:1px solid var(--border); border-radius:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
            <strong style="font-size:0.95rem;">Customer & Delivery Address</strong>
            <span class="badge badge-${order.status.toLowerCase().replace(/\s+/g, '-')}">${escapeHtml(order.status)}</span>
          </div>
          <div style="font-weight:700; font-size:1rem;">${escapeHtml(c.name || 'Customer')}</div>
          ${c.mobile ? `<div style="margin-top:4px;"><a href="tel:${escapeHtml(c.mobile)}" style="color:var(--primary); font-weight:600;">📞 +91 ${escapeHtml(c.mobile)}</a></div>` : ''}
          ${c.email ? `<div style="font-size:0.84rem; color:var(--muted); margin-top:2px;">✉️ ${escapeHtml(c.email)}</div>` : ''}
          <div style="margin-top:8px; padding-top:8px; border-top:1px dashed var(--border); font-size:0.9rem; line-height:1.45;">
            <strong>📍 Address:</strong> ${escapeHtml(addr)}
          </div>
          ${slotInfo}
          ${notes ? `<div style="margin-top:6px; font-size:0.86rem; color:var(--primary);"><strong>📝 Notes:</strong> ${escapeHtml(notes)}</div>` : ''}
        </div>

        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Qty</th>
                <th>Rate</th>
                <th style="text-align:right;">Total</th>
              </tr>
            </thead>
            <tbody>${itemsRows || '<tr><td colspan="4">No items</td></tr>'}</tbody>
          </table>
        </div>

        <div style="display:flex; justify-content:space-between; padding:10px 12px; background:#FFF8F0; border-radius:8px; font-size:0.95rem;">
          <span>Subtotal: ₹${order.subtotal ?? order.grand_total} • Delivery: ${order.delivery_charge ? `₹${order.delivery_charge}` : 'Free'}</span>
          <strong style="color:var(--primary); font-size:1.05rem;">Grand Total: ₹${order.grand_total}</strong>
        </div>
      </div>
    `;

    const isOwner = currentUser && currentUser.role === 'owner';
    const isClosed = ['Cancelled', 'Refunded'].includes(order.status);
    footerEl.innerHTML = `
      <button type="button" class="btn btn-outline btn-sm" onclick="openPackingSlip('${escapeHtml(order.orderNo)}')">🖨️ Packing Slip</button>
      <a href="/api/invoices/${encodeURIComponent(order.orderNo)}" target="_blank" class="btn btn-outline btn-sm">📄 Tax Invoice</a>
      ${isOwner ? `<button type="button" class="btn btn-secondary btn-sm" onclick="openEditOrderModal()">✏️ Edit Order</button>` : ''}
      ${isOwner && !isClosed ? `<button type="button" class="btn btn-danger btn-sm" onclick="cancelOrRefundOrder('${escapeHtml(order.orderNo)}', 'Cancelled')">Cancel Order</button>` : ''}
      ${isOwner && order.status !== 'Refunded' ? `<button type="button" class="btn btn-outline btn-sm" style="color:var(--danger); border-color:var(--danger);" onclick="cancelOrRefundOrder('${escapeHtml(order.orderNo)}', 'Refunded')">Mark Refunded</button>` : ''}
      ${nextStatus ? `<button type="button" class="btn btn-primary btn-sm" onclick="advanceOrderStatus('${escapeHtml(order.orderNo)}', '${escapeHtml(nextStatus)}').then(() => openOrderDetailModal('${escapeHtml(order.orderNo)}'))">Mark as ${escapeHtml(nextStatus)} →</button>` : ''}
      <button type="button" class="btn btn-secondary btn-sm" onclick="closeModal('orderDetailModal')">Close</button>
    `;
  } catch (err) {
    bodyEl.innerHTML = '<div style="color:var(--danger); padding:16px;">Failed to load order details.</div>';
  }
}

let orderSearchTimer = null;
function debouncedLoadOrders() {
  clearTimeout(orderSearchTimer);
  orderSearchTimer = setTimeout(() => loadOrders(), 250);
}

function openEditOrderModal() {
  const order = window.__currentDetailOrder;
  if (!order) return;
  const c = order.customer || {};
  document.getElementById('editOrderNo').value = order.orderNo;
  document.getElementById('editOrderName').value = c.name || '';
  document.getElementById('editOrderMobile').value = c.mobile || '';
  document.getElementById('editOrderAddress').value = c.address || '';
  document.getElementById('editOrderLandmark').value = c.landmark || '';
  document.getElementById('editOrderNotes').value = c.notes || '';
  document.getElementById('editOrderDeliveryDate').value = c.delivery_date || '';
  document.getElementById('editOrderDeliverySlot').value = c.delivery_slot || '';
  document.getElementById('editOrderInternalNotes').value = order.internalNotes || '';
  document.getElementById('editOrderModal').style.display = 'flex';
}

async function submitEditOrder(e) {
  e.preventDefault();
  const orderNo = document.getElementById('editOrderNo').value;
  const payload = {
    delivery_date: document.getElementById('editOrderDeliveryDate').value.trim(),
    delivery_slot: document.getElementById('editOrderDeliverySlot').value.trim(),
    internalNotes: document.getElementById('editOrderInternalNotes').value.trim()
  };

  try {
    const res = await fetch(`${API_BASE}/orders/${encodeURIComponent(orderNo)}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || 'Could not update order details');
      return;
    }
    closeModal('editOrderModal');
    loadOrders();
    openOrderDetailModal(orderNo);
  } catch (err) {
    alert('Server error updating order details');
  }
}

async function cancelOrRefundOrder(orderNo, targetStatus) {
  const reason = prompt(`Enter reason to mark Order #${orderNo} as ${targetStatus} (e.g. expired/moldy/customer request):`, '');
  if (reason === null) return;
  const restoreStock = confirm(`Restore stock units back to inventory for Order #${orderNo}?`);

  try {
    const res = await fetch(`${API_BASE}/orders/${encodeURIComponent(orderNo)}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status: targetStatus, restoreStock, reason })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || `Could not mark order as ${targetStatus}`);
      return;
    }
    loadOrders();
    loadDashboard();
    const modal = document.getElementById('orderDetailModal');
    if (modal && modal.style.display === 'flex') {
      openOrderDetailModal(orderNo);
    }
  } catch (err) {
    alert(`Server error updating order to ${targetStatus}`);
  }
}

function getNextOrderStatus(current) {
  const flow = {
    'Paid': 'Packed',
    'Packed': 'Out for delivery',
    'Out for delivery': 'Delivered'
  };
  return flow[current] || null;
}

async function advanceOrderStatus(orderNo, newStatus) {
  try {
    const res = await fetch(`${API_BASE}/orders/${orderNo}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status: newStatus })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || 'Could not update status');
      return;
    }
    loadOrders();
    loadDashboard();
  } catch (err) {
    alert('Server error updating status');
  }
}

// ==========================================
// 3. POS / WALK-IN SALES
// ==========================================
async function initPos() {
  await loadProductsForPos();
  renderPosCatalog();
  renderPosCart();
}

async function loadProductsForPos() {
  try {
    const res = await fetch(`${API_BASE}/products`, { headers: getAuthHeaders() });
    const data = await res.json();
    if (data.success) {
      currentProducts = data.products;
    }
  } catch (e) {}
}

function renderPosCatalog() {
  const grid = document.getElementById('posProductsGrid');
  const q = (document.getElementById('posSearchInput').value || '').toLowerCase();
  const filtered = currentProducts.filter(p => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));

  grid.innerHTML = filtered.map(p => `
    <div class="pos-product-card" onclick="addToPosCart('${p.id}')">
      <div>
        <img src="${p.image}" class="pos-product-img" loading="lazy" decoding="async" onerror="this.src='/images/normal-white-loaf.webp'" alt="${p.name}">
        <div class="pos-product-name">${p.name}</div>
        <div class="pos-product-stock">Stock: ${p.stock} units</div>
      </div>
      <div>
        <div class="pos-product-price">₹${p.retail_price}</div>
        <button class="btn btn-secondary btn-sm btn-block" style="margin-top:6px;">+ Add to Order</button>
      </div>
    </div>
  `).join('');
}

function addToPosCart(productId) {
  const p = currentProducts.find(item => item.id === productId);
  if (!p) return;

  if (p.stock <= 0) {
    alert(`${p.name} is currently out of stock!`);
    return;
  }

  const existing = posCart.find(item => item.productId === productId);
  if (existing) {
    if (existing.quantity >= p.stock) {
      alert(`Cannot add more than physical stock count (${p.stock}).`);
      return;
    }
    existing.quantity++;
  } else {
    posCart.push({
      productId: p.id,
      name: p.name,
      price: p.retail_price,
      quantity: 1,
      stock: p.stock
    });
  }
  renderPosCart();
}

function updatePosQty(productId, delta) {
  const item = posCart.find(i => i.productId === productId);
  if (!item) return;

  item.quantity += delta;
  if (item.quantity > item.stock) {
    alert(`Only ${item.stock} units available in stock.`);
    item.quantity = item.stock;
  }

  if (item.quantity <= 0) {
    posCart = posCart.filter(i => i.productId !== productId);
  }
  renderPosCart();
}

function renderPosCart() {
  const listEl = document.getElementById('posCartItemsList');
  if (posCart.length === 0) {
    listEl.innerHTML = '<div style="text-align: center; color: var(--muted); padding: 30px 0;">No items added yet.<br>Click any product on the left to add.</div>';
    document.getElementById('posSubtotal').textContent = '₹0';
    document.getElementById('posGrandTotal').textContent = '₹0';
    return;
  }

  let total = 0;
  listEl.innerHTML = posCart.map(i => {
    const itemTotal = i.price * i.quantity;
    total += itemTotal;
    return `
      <div class="pos-cart-item">
        <div style="flex: 1; padding-right: 8px;">
          <div style="font-weight: 600; font-size: 0.88rem;">${i.name}</div>
          <div style="color: var(--muted); font-size: 0.78rem;">₹${i.price} each</div>
        </div>
        <div class="qty-controls">
          <button class="qty-btn" onclick="updatePosQty('${i.productId}', -1)">-</button>
          <span style="font-weight: 700; width: 20px; text-align: center;">${i.quantity}</span>
          <button class="qty-btn" onclick="updatePosQty('${i.productId}', 1)">+</button>
        </div>
        <div style="width: 60px; text-align: right; font-weight: 700; color: var(--primary);">
          ₹${itemTotal}
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('posSubtotal').textContent = `₹${total}`;
  document.getElementById('posGrandTotal').textContent = `₹${total}`;
}

function setPosPaymentMode(mode, btn) {
  posPaymentMode = mode;
  document.querySelectorAll('.pos-pay-mode').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

async function recordPosSale() {
  if (posCart.length === 0) {
    alert('Please add at least one product to the POS cart.');
    return;
  }

  const name = document.getElementById('posCustomerName').value.trim() || 'Walk-in Counter Customer';
  const mobile = document.getElementById('posCustomerMobile').value.trim();

  const btn = document.getElementById('btnRecordPosSale');
  btn.disabled = true;
  btn.textContent = 'Processing Sale...';

  try {
    const payload = {
      items: posCart.map(i => ({ productId: i.productId, quantity: i.quantity })),
      customer: { name, mobile },
      paymentMode: posPaymentMode
    };

    const res = await fetch(`${API_BASE}/orders/offline`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || 'Failed to record offline sale');
      btn.disabled = false;
      btn.textContent = '⚡ Record Sale & Deduct Stock';
      return;
    }

    alert(`Sale recorded successfully! Order #${data.order.orderNo}. Stock has been deducted.`);
    posCart = [];
    document.getElementById('posCustomerName').value = '';
    document.getElementById('posCustomerMobile').value = '';
    renderPosCart();
    await loadProductsForPos();
    renderPosCatalog();
    loadDashboard();
  } catch (err) {
    alert('Server error recording POS order');
  } finally {
    btn.disabled = false;
    btn.textContent = '⚡ Record Sale & Deduct Stock';
  }
}

// ==========================================
// 4. INVENTORY & AUDIT TRAIL
// ==========================================
async function loadInventory() {
  const invTbodyInit = document.getElementById('inventoryTbody');
  if (invTbodyInit && !invTbodyInit.dataset.loaded) {
    invTbodyInit.innerHTML = tableSkeleton(6, 5);
  }
  try {
    const res = await fetch(`${API_BASE}/inventory`, { headers: getAuthHeaders() });
    const data = await res.json();
    if (invTbodyInit) invTbodyInit.dataset.loaded = '1';
    currentInventory = data.inventory || [];
    const separateStock = Boolean(data.use_separate_shop_stock);
    syncSeparateStockUI(separateStock);

    const tbody = document.getElementById('inventoryTbody');
    tbody.innerHTML = currentInventory.map(item => `
      <tr>
        <td><strong>${item.name}</strong><div style="font-size:0.75rem; color:var(--muted);">${item.pack_size}</div></td>
        <td>${item.category}</td>
        ${separateStock ? `
          <td>${item.factory_stock !== null && item.factory_stock !== undefined ? `<strong>${item.factory_stock}</strong> pcs` : '<span style="color:var(--muted);">Restricted</span>'}</td>
          <td><strong>${item.shop_stock !== undefined ? item.shop_stock : item.stock}</strong> pcs</td>
        ` : ''}
        <td>
          <div><strong style="font-size:1.05rem;">${item.stock}</strong> units</div>
          <span class="badge badge-${item.status.toLowerCase().replace(/\s+/g, '-')}">
            ${item.status}
          </span>
        </td>
        <td>
          <div style="display:flex; gap:6px;">
            <button class="btn btn-success btn-sm" onclick="openRestockModal('${item.id}')">+ Restock</button>
            <button class="btn btn-outline btn-sm" onclick="openAdjustModal('${item.id}')">Adjust / Discrepancy</button>
          </div>
        </td>
      </tr>
    `).join('');

    loadInventoryLog();
  } catch (err) {
    console.error('Error loading inventory:', err);
  }
}

async function loadInventoryLog() {
  const logTbodyInit = document.getElementById('inventoryLogTbody');
  if (logTbodyInit && !logTbodyInit.dataset.loaded) {
    logTbodyInit.innerHTML = tableSkeleton(7, 4);
  }
  try {
    const res = await fetch(`${API_BASE}/inventory/log`, { headers: getAuthHeaders() });
    const data = await res.json();
    if (logTbodyInit) logTbodyInit.dataset.loaded = '1';

    const tbody = document.getElementById('inventoryLogTbody');
    if (!data.logs || data.logs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 20px;">No inventory log entries yet.</td></tr>';
      return;
    }

    tbody.innerHTML = data.logs.map(log => `
      <tr>
        <td style="font-size:0.8rem; color:var(--muted);">${new Date(log.timestamp).toLocaleString()}</td>
        <td><strong>${log.productName}</strong></td>
        <td><span class="badge" style="background:#FAF6F0; font-size:0.75rem;">${log.type}</span></td>
        <td style="font-weight:700; color:${log.quantityChange >= 0 ? 'var(--success)' : 'var(--danger)'};">
          ${log.quantityChange > 0 ? '+' : ''}${log.quantityChange}
        </td>
        <td>${log.previousStock} → ${log.newStock}</td>
        <td style="font-size:0.85rem;">${log.reason || '—'}</td>
        <td style="font-size:0.8rem; color:var(--muted);">${log.user || 'System'}</td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Error loading inventory logs:', err);
  }
}

function openRestockModal(productId, productNameArg = '') {
  const item = currentInventory.find(i => i.id === productId);
  const productName = item ? item.name : productNameArg;
  document.getElementById('restockProductId').value = productId;
  document.getElementById('restockProductName').textContent = `Adding fresh bakery stock for: ${productName}`;
  document.getElementById('restockQuantity').value = '';
  document.getElementById('restockNotes').value = '';
  document.getElementById('restockModal').style.display = 'flex';
}

async function submitRestock(e) {
  e.preventDefault();
  const productId = document.getElementById('restockProductId').value;
  const quantity = parseInt(document.getElementById('restockQuantity').value);
  const notes = document.getElementById('restockNotes').value;

  try {
    const res = await fetch(`${API_BASE}/inventory/restock`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ productId, quantity, notes })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || 'Failed to restock');
      return;
    }
    closeModal('restockModal');
    loadInventory();
  } catch (err) {
    alert('Server error restocking product');
  }
}

function openAdjustModal(productId, productNameArg = '', currentStockArg = 0) {
  const item = currentInventory.find(i => i.id === productId);
  const productName = item ? item.name : productNameArg;
  const currentStock = item ? item.stock : currentStockArg;
  document.getElementById('adjustProductId').value = productId;
  document.getElementById('adjustProductName').textContent = `Correct physical count for: ${productName} (Current: ${currentStock})`;
  document.getElementById('adjustNewStock').value = currentStock;
  document.getElementById('adjustReason').value = '';
  document.getElementById('adjustModal').style.display = 'flex';
}

async function submitAdjustStock(e) {
  e.preventDefault();
  const productId = document.getElementById('adjustProductId').value;
  const newStock = parseInt(document.getElementById('adjustNewStock').value);
  const reason = document.getElementById('adjustReason').value.trim();

  if (!reason) {
    alert('Correction reason is mandatory.');
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/inventory/adjust`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ productId, newStock, reason })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || 'Failed to adjust stock');
      return;
    }
    closeModal('adjustModal');
    loadInventory();
  } catch (err) {
    alert('Server error updating stock');
  }
}

// ==========================================
// 5. PRODUCTS CATALOG & TOGGLE
// ==========================================
async function loadProducts() {
  const prodTbodyInit = document.getElementById('productsTbody');
  if (prodTbodyInit && !prodTbodyInit.dataset.loaded) {
    prodTbodyInit.innerHTML = tableSkeleton(10, 5);
  }
  try {
    const res = await fetch(`${API_BASE}/products`, { headers: getAuthHeaders() });
    const data = await res.json();
    if (prodTbodyInit) prodTbodyInit.dataset.loaded = '1';
    currentProducts = data.products || [];

    const tbody = document.getElementById('productsTbody');
    tbody.innerHTML = currentProducts.map(p => {
      const isLoaf = p.category === 'Sub & Loaves';
      const wholesalePackNote = isLoaf
        ? `<div style="font-size:0.74rem; color:var(--muted);">Wholesale: Pack of 3</div>`
        : '';
      return `
      <tr>
        <td>
          <img src="${p.image}" loading="lazy" decoding="async" width="48" height="48" onerror="this.src='/images/normal-white-loaf.webp'" style="width:48px; height:48px; object-fit:cover; border-radius:4px;" alt="${p.name}">
        </td>
        <td><code>${p.code || p.id}</code></td>
        <td><strong>${p.name}</strong></td>
        <td>${p.category}</td>
        <td>
          <div>${escapeHtml(p.pack_size || '—')}</div>
          ${wholesalePackNote}
        </td>
        <td>₹${p.retail_price}</td>
        <td>
          <strong>₹${p.wholesale_price}</strong>
          ${isLoaf ? '<div style="font-size:0.72rem; color:var(--muted);">per 3 pcs</div>' : ''}
        </td>
        <td><strong>${p.stock}</strong></td>
        <td>
          <label class="switch">
            <input type="checkbox" ${p.is_live ? 'checked' : ''} onchange="toggleProductLive('${p.id}', this.checked)">
            <span class="slider"></span>
          </label>
          <span style="font-size:0.75rem; margin-left:6px; font-weight:600; color:${p.is_live ? 'var(--success)' : 'var(--muted)'};">
            ${p.is_live ? 'Live' : 'Offline'}
          </span>
        </td>
        <td style="white-space:nowrap;">
          <button class="btn btn-outline btn-sm" onclick="editProduct('${p.id}')">Edit</button>
          ${currentUser && currentUser.role === 'owner' ? `<button class="btn btn-danger btn-sm" style="margin-left:4px;" onclick="deleteProduct('${p.id}', '${escapeHtml(p.name).replace(/'/g, "\\'")}')">Delete</button>` : ''}
        </td>
      </tr>
    `;
    }).join('');
  } catch (err) {
    console.error('Error loading products:', err);
  }
}

async function deleteProduct(productId, productName) {
  if (!confirm(`Delete product "${productName}" permanently? Tip: toggle it Offline instead if you only want to hide it temporarily.`)) return;
  try {
    const res = await fetch(`${API_BASE}/products/${encodeURIComponent(productId)}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || 'Failed to delete product');
      return;
    }
    loadProducts();
  } catch (err) {
    alert('Server error deleting product');
  }
}

async function toggleProductLive(productId, isLive) {
  try {
    const res = await fetch(`${API_BASE}/products/${productId}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ is_live: isLive })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || 'Failed to toggle product status');
      loadProducts();
    }
  } catch (e) {
    alert('Server error toggling status');
    loadProducts();
  }
}

function updateProductImagePreview(url) {
  const preview = document.getElementById('modalProductImagePreview');
  if (preview) {
    preview.src = (url && url.trim()) ? url.trim() : '/images/normal-white-loaf.jpg';
  }
}

function resetProductImageDefault() {
  const input = document.getElementById('modalProductImage');
  const fileEl = document.getElementById('modalProductImageFile');
  const statusEl = document.getElementById('modalProductImageStatus');
  if (input) input.value = '/images/normal-white-loaf.jpg';
  if (fileEl) fileEl.value = '';
  if (statusEl) statusEl.textContent = 'Pick from phone/PC gallery, take a camera photo, or paste URL below.';
  updateProductImagePreview('/images/normal-white-loaf.jpg');
}

function handleProductImageUpload(fileInput) {
  const file = fileInput && fileInput.files && fileInput.files[0];
  if (!file) return;
  const statusEl = document.getElementById('modalProductImageStatus');
  if (!file.type.startsWith('image/')) {
    alert('Please select a valid image file (JPG, PNG, or WEBP).');
    fileInput.value = '';
    return;
  }
  if (statusEl) statusEl.textContent = 'Compressing photo...';

  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 800;
      let width = img.width;
      let height = img.height;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      document.getElementById('modalProductImage').value = dataUrl;
      updateProductImagePreview(dataUrl);
      const kb = Math.round((dataUrl.length * 3) / 4 / 1024);
      if (statusEl) statusEl.textContent = `Photo attached (${width}×${height}, ~${kb} KB) — ready to save!`;
    };
    img.onerror = () => {
      if (statusEl) statusEl.textContent = 'Could not read image. Try another photo.';
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function openAddProductModal() {
  document.getElementById('productModalTitle').textContent = 'Add New Product';
  document.getElementById('modalProductId').value = '';
  document.getElementById('modalProductName').value = '';
  document.getElementById('modalProductCode').value = '';
  document.getElementById('modalProductCategory').value = 'Pav';
  document.getElementById('modalProductPackSize').value = 'Pack of 6 pcs';
  document.getElementById('modalProductRetailPrice').value = '60';
  document.getElementById('modalProductWholesalePrice').value = '60';
  document.getElementById('modalProductStock').value = '100';
  document.getElementById('modalProductMoq').value = '1';
  resetProductImageDefault();
  document.getElementById('modalProductDescription').value = '';
  document.getElementById('productModal').style.display = 'flex';
}

function editProduct(productId) {
  const p = currentProducts.find(item => item.id === productId);
  if (!p) return;

  document.getElementById('productModalTitle').textContent = 'Edit Product';
  document.getElementById('modalProductId').value = p.id;
  document.getElementById('modalProductName').value = p.name;
  document.getElementById('modalProductCode').value = p.code || '';
  document.getElementById('modalProductCategory').value = p.category;
  document.getElementById('modalProductPackSize').value = p.pack_size;
  document.getElementById('modalProductRetailPrice').value = p.retail_price;
  document.getElementById('modalProductWholesalePrice').value = p.wholesale_price;
  document.getElementById('modalProductStock').value = p.stock;
  document.getElementById('modalProductMoq').value = p.min_wholesale_qty || 10;
  document.getElementById('modalProductImage').value = p.image || '/images/normal-white-loaf.jpg';
  const fileEl = document.getElementById('modalProductImageFile');
  if (fileEl) fileEl.value = '';
  const statusEl = document.getElementById('modalProductImageStatus');
  if (statusEl) statusEl.textContent = 'Pick from phone/PC gallery, take a camera photo, or paste URL below.';
  updateProductImagePreview(p.image || '/images/normal-white-loaf.jpg');
  document.getElementById('modalProductDescription').value = p.description || '';
  document.getElementById('productModal').style.display = 'flex';
}

async function saveProduct(e) {
  e.preventDefault();
  const id = document.getElementById('modalProductId').value;
  const payload = {
    name: document.getElementById('modalProductName').value.trim(),
    code: document.getElementById('modalProductCode').value.trim(),
    category: document.getElementById('modalProductCategory').value,
    pack_size: document.getElementById('modalProductPackSize').value.trim(),
    retail_price: parseFloat(document.getElementById('modalProductRetailPrice').value),
    wholesale_price: parseFloat(document.getElementById('modalProductWholesalePrice').value),
    stock: parseInt(document.getElementById('modalProductStock').value),
    min_wholesale_qty: parseInt(document.getElementById('modalProductMoq').value),
    image: document.getElementById('modalProductImage').value.trim(),
    description: document.getElementById('modalProductDescription').value.trim()
  };

  try {
    const url = id ? `${API_BASE}/products/${id}` : `${API_BASE}/products`;
    const method = id ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || 'Failed to save product');
      return;
    }

    closeModal('productModal');
    loadProducts();
  } catch (err) {
    alert('Server error saving product');
  }
}

// ==========================================
// 6. WHOLESALE CLIENTS (Owner Only)
// ==========================================
async function loadWholesaleClients() {
  const whTbodyInit = document.getElementById('wholesaleTbody');
  if (whTbodyInit && !whTbodyInit.dataset.loaded) {
    whTbodyInit.innerHTML = tableSkeleton(8, 4);
  }
  try {
    const res = await fetch(`${API_BASE}/wholesale/customers`, { headers: getAuthHeaders() });
    if (res.status === 403) return alert('Restricted to Owner only.');
    const data = await res.json();
    if (whTbodyInit) whTbodyInit.dataset.loaded = '1';

    const tbody = document.getElementById('wholesaleTbody');
    if (!data.wholesalers || data.wholesalers.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 20px;">No wholesale clients registered yet.</td></tr>';
      return;
    }

    tbody.innerHTML = data.wholesalers.map(w => {
      const overridesCount = Object.keys(w.price_overrides || {}).length;
      return `
        <tr>
          <td><strong>${w.shop_name}</strong></td>
          <td>
            <div>${w.owner_name}</div>
            <a href="tel:${w.mobile}" style="color:var(--primary); font-size:0.85rem;">📞 +91 ${w.mobile}</a>
          </td>
          <td><code>${w.gstin || '—'}</code></td>
          <td>${w.state || 'Punjab'}</td>
          <td><strong>${w.total_orders}</strong></td>
          <td><strong>₹${w.total_spend}</strong></td>
          <td>
            <span class="badge ${overridesCount > 0 ? 'badge-in-stock' : ''}">
              ${overridesCount} custom rate(s)
            </span>
          </td>
          <td>
            <button class="btn btn-outline btn-sm" onclick="openPriceOverrideModal('${w.id}', '${w.shop_name}')">
              Set Price Overrides
            </button>
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    console.error('Error loading wholesale clients:', err);
  }
}

function openPriceOverrideModal(wholesalerId, shopName) {
  document.getElementById('overrideWholesalerId').value = wholesalerId;
  document.getElementById('overrideShopName').textContent = `Setting agreed wholesale pricing for: ${shopName}`;

  const select = document.getElementById('overrideProductSelect');
  select.innerHTML = currentProducts.map(p => `
    <option value="${p.id}">${p.name} (Base Wholesale: ₹${p.wholesale_price})</option>
  `).join('');

  document.getElementById('overridePriceInput').value = '';
  document.getElementById('overrideModal').style.display = 'flex';
}

async function submitPriceOverride(e) {
  e.preventDefault();
  const wholesalerId = document.getElementById('overrideWholesalerId').value;
  const productId = document.getElementById('overrideProductSelect').value;
  const overridePrice = parseFloat(document.getElementById('overridePriceInput').value);

  try {
    const res = await fetch(`${API_BASE}/wholesale/price-override`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ wholesalerId, productId, overridePrice })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || 'Failed to set price override');
      return;
    }

    alert('Wholesale price override updated successfully.');
    closeModal('overrideModal');
    loadWholesaleClients();
  } catch (err) {
    alert('Server error saving price override');
  }
}

// ==========================================
// 6.5. INVOICES (Sequential & Tax)
// ==========================================
async function loadInvoices() {
  const invsTbodyInit = document.getElementById('invoicesTbody');
  if (invsTbodyInit && !invsTbodyInit.dataset.loaded) {
    invsTbodyInit.innerHTML = tableSkeleton(7, 4);
  }
  try {
    const res = await fetch(`${API_BASE}/invoices`, { headers: getAuthHeaders() });
    if (res.status === 401) return logoutAdmin();
    const data = await res.json();
    if (invsTbodyInit) invsTbodyInit.dataset.loaded = '1';

    const tbody = document.getElementById('invoicesTbody');
    if (!data.invoices || data.invoices.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 20px;">No tax invoices recorded yet.</td></tr>';
      return;
    }

    tbody.innerHTML = data.invoices.map(inv => `
      <tr>
        <td><strong>${inv.invoiceNo || inv.orderNo}</strong></td>
        <td>${new Date(inv.date).toLocaleDateString()}</td>
        <td>
          <div>${inv.customerName}</div>
          <small style="color:var(--muted);">${inv.customerMobile || ''}</small>
        </td>
        <td><span class="badge badge-channel ${(inv.channel || '').toLowerCase()}">${inv.channel}</span></td>
        <td><strong>₹${inv.amount}</strong></td>
        <td>${inv.tax_gst ? `₹${inv.tax_gst}` : '0% (On Hold)'}</td>
        <td>
          <div style="display:flex; gap:6px;">
            <a href="/api/invoices/${inv.orderNo}" target="_blank" class="btn btn-outline btn-sm">📄 PDF</a>
            <button class="btn btn-secondary btn-sm" onclick="resendInvoicePrompt('${inv.orderNo}')">📲 Resend</button>
          </div>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error('Error loading invoices:', err);
  }
}

async function resendInvoicePrompt(orderNo) {
  try {
    const res = await fetch(`${API_BASE}/invoices/${orderNo}/resend`, {
      method: 'POST',
      headers: getAuthHeaders()
    });
    const data = await res.json();
    if (data.success && data.whatsappUrl) {
      if (confirm(`${data.message}\n\nOpen WhatsApp to share directly?`)) {
        window.open(data.whatsappUrl, '_blank');
      }
    } else {
      alert(data.message || 'Invoice dispatched.');
    }
  } catch (e) {
    alert('Server error dispatching invoice.');
  }
}

// ==========================================
// 7. REPORTS & EXPORTS (Owner Only - Blueprint Section 9.2)
// ==========================================
function toggleCustomReportDates() {
  const period = document.getElementById('reportPeriodSelect')?.value || 'monthly';
  const s = document.getElementById('reportStartDate');
  const e = document.getElementById('reportEndDate');
  if (s && e) {
    s.disabled = period !== 'custom';
    e.disabled = period !== 'custom';
  }
}

async function loadReports() {
  const rpProdInit = document.getElementById('reportProductsTbody');
  const rpCustInit = document.getElementById('reportCustomersTbody');
  if (rpProdInit) rpProdInit.innerHTML = tableSkeleton(3, 3);
  if (rpCustInit) rpCustInit.innerHTML = tableSkeleton(4, 3);
  try {
    const section = document.getElementById('reportSectionSelect')?.value || 'all';
    const period = document.getElementById('reportPeriodSelect')?.value || 'monthly';
    const startDate = document.getElementById('reportStartDate')?.value || '';
    const endDate = document.getElementById('reportEndDate')?.value || '';

    const query = new URLSearchParams({ period });
    if (startDate && period === 'custom') query.set('startDate', startDate);
    if (endDate && period === 'custom') query.set('endDate', endDate);

    const res = await fetch(`${API_BASE}/reports/section/${section}?${query.toString()}`, { headers: getAuthHeaders() });
    if (res.status === 403) return alert('Restricted to Owner only.');
    const data = await res.json();

    document.getElementById('reportTotalOrders').textContent = data.total_orders || 0;
    document.getElementById('reportTotalPieces').textContent = data.total_pieces || 0;
    document.getElementById('reportTotalRevenue').textContent = `₹${(data.gross_amount || 0).toLocaleString('en-IN')}`;
    const pb = data.pricing_breakdown || { standard_orders_count: 0, special_orders_count: 0 };
    document.getElementById('reportPricingShare').textContent = `${pb.standard_orders_count} Std / ${pb.special_orders_count} Spc`;

    const prodTbody = document.getElementById('reportProductsTbody');
    const prods = data.products_breakdown || [];
    prodTbody.innerHTML = prods.length ? prods.map(p => `
      <tr>
        <td><strong>${p.name}</strong></td>
        <td>${p.pieces} pcs</td>
        <td><strong>₹${(p.amount || 0).toLocaleString('en-IN')}</strong></td>
      </tr>
    `).join('') : '<tr><td colspan="3" style="text-align:center; padding:12px;">No product sales in period.</td></tr>';

    const custTbody = document.getElementById('reportCustomersTbody');
    const custs = data.top_customers || [];
    custTbody.innerHTML = custs.length ? custs.map(c => `
      <tr>
        <td><strong>${c.name}</strong><div style="font-size:0.75rem; color:var(--muted);">${c.mobile}</div></td>
        <td>${c.orders_count} ord / ${c.pieces} pcs</td>
        <td><strong>₹${(c.amount_paid || 0).toLocaleString('en-IN')}</strong></td>
        <td>
          <a href="${API_BASE}/reports/section/${section}/statement?mobile=${encodeURIComponent(c.mobile)}&format=csv&authorization=Bearer ${localStorage.getItem('bb_admin_token') || ''}" target="_blank" class="btn btn-outline btn-sm">CSV</a>
        </td>
      </tr>
    `).join('') : '<tr><td colspan="4" style="text-align:center; padding:12px;">No customer orders in period.</td></tr>';
  } catch (err) {
    console.error('Error loading reports:', err);
  }
}

async function triggerAuthenticatedDownload(url, fallbackFilename) {
  try {
    const res = await fetch(url, { headers: getAuthHeaders() });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      alert(errData.error || 'Failed to download file.');
      return;
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = fallbackFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objUrl);
  } catch (err) {
    alert('Download failed: ' + err.message);
  }
}

function downloadConsolidatedCSV() {
  const startDate = document.getElementById('reportStartDate')?.value || '';
  const endDate = document.getElementById('reportEndDate')?.value || '';
  triggerAuthenticatedDownload(
    `${API_BASE}/reports/monthly?format=csv&startDate=${startDate}&endDate=${endDate}`,
    `Consolidated-Report-${startDate || 'All'}.csv`
  );
}

function downloadInvoicesZip() {
  triggerAuthenticatedDownload(`${API_BASE}/reports/invoices.zip`, 'Invoices-All.zip');
}

async function openAuthenticatedPdf(url, fallbackFilename) {
  try {
    const res = await fetch(url, { headers: getAuthHeaders() });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      alert(errData.error || 'Failed to load PDF.');
      return;
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const win = window.open(objUrl, '_blank');
    if (!win) {
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = fallbackFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  } catch (err) {
    alert('Failed to open PDF: ' + err.message);
  }
}

function openPackingSlip(orderNo) {
  openAuthenticatedPdf(`${API_BASE}/orders/${orderNo}/packing-slip`, `PackingSlip-${orderNo}.pdf`);
}

let currentQrBlobUrl = null;
async function openQrPoster() {
  closeMobileSidebar();
  const modal = document.getElementById('qrPosterModal');
  const body = document.getElementById('qrPosterBody');
  const downloadBtn = document.getElementById('qrPosterDownloadBtn');
  const directQrUrl = `${window.location.origin}/qr`;
  body.innerHTML = `
    <div style="display:grid; gap:12px; padding:24px; justify-items:center;">
      <span class="skeleton-bar tall" style="width:55%;"></span>
      <span class="skeleton-bar" style="width:148px; height:148px; border-radius:10px;"></span>
      <span class="skeleton-bar" style="width:45%;"></span>
    </div>
  `;
  modal.style.display = 'flex';

  try {
    const res = await fetch(`${API_BASE}/qr/poster`, { headers: getAuthHeaders() });
    if (res.status === 401) return logoutAdmin();
    if (!res.ok) throw new Error('Could not generate QR poster');
    const blob = await res.blob();
    if (currentQrBlobUrl) URL.revokeObjectURL(currentQrBlobUrl);
    currentQrBlobUrl = URL.createObjectURL(blob);
    downloadBtn.href = currentQrBlobUrl;

    body.innerHTML = `
      <div style="background:#FAF6F0; border:1px solid var(--border); border-radius:12px; padding:24px; text-align:center;">
        <div style="display:inline-block; background:#FFFFFF; border:2px solid var(--primary); border-radius:12px; padding:20px 28px; max-width:380px; width:100%; box-shadow:0 4px 14px rgba(45,35,30,0.08);">
          <div style="font-size:0.75rem; text-transform:uppercase; letter-spacing:0.08em; color:var(--primary); font-weight:800;">In-Shop Counter Standee</div>
          <h4 style="font-size:1.35rem; margin:6px 0 4px; color:var(--dark);">Backrey Bases</h4>
          <p style="font-size:0.86rem; color:var(--muted); margin-bottom:16px;">Scan to browse today's fresh batch & order directly</p>
          <div style="display:inline-flex; align-items:center; justify-content:center; width:148px; height:148px; border:2px dashed var(--primary); border-radius:10px; background:#FFF8F0; color:var(--primary); font-weight:700; font-size:0.85rem; margin-bottom:14px;">
            Counter QR PDF Ready
          </div>
          <div style="font-size:0.82rem; color:var(--muted); word-break:break-all;">${escapeHtml(directQrUrl)}</div>
        </div>
        <p style="font-size:0.82rem; color:var(--muted); margin-top:14px;">
          Use <strong>Download PDF</strong> or <strong>Print</strong> below to get the full high-resolution standee poster.
        </p>
      </div>
    `;
  } catch (err) {
    body.innerHTML = `<div style="color:var(--danger); text-align:center; padding:30px;">${escapeHtml(err.message || 'Failed to load QR poster')}</div>`;
  }
}

function closeQrPosterModal() {
  document.getElementById('qrPosterModal').style.display = 'none';
  document.getElementById('qrPosterBody').innerHTML = '';
}

function printQrPoster() {
  if (currentQrBlobUrl) {
    window.open(currentQrBlobUrl, '_blank');
  }
}

async function loadNotifications() {
  const tbody = document.getElementById('notifFailuresTbody');
  if (!tbody) return;
  if (!tbody.dataset.loaded) tbody.innerHTML = tableSkeleton(4, 3);
  try {
    const res = await fetch(`${API_BASE}/notifications/failures`, { headers: getAuthHeaders() });
    const data = await res.json();
    tbody.dataset.loaded = '1';
    const failures = data.failures || [];
    tbody.innerHTML = failures.length ? failures.map(f => `
      <tr>
        <td style="font-size:0.82rem; color:var(--muted);">${f.timestamp ? new Date(f.timestamp).toLocaleString() : '—'}</td>
        <td><span class="badge" style="background:#FAF6F0;">${f.channel || '—'}</span></td>
        <td><strong>${f.orderNo || '—'}</strong></td>
        <td style="color:var(--danger); font-size:0.85rem;">${f.error || 'Failed'}</td>
      </tr>
    `).join('') : '<tr><td colspan="4" style="text-align:center; padding:20px; color:var(--muted);">No notification delivery failures recorded.</td></tr>';
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:20px; color:var(--danger);">Error loading log: ${err.message}</td></tr>`;
  }
}

async function sendTestNotification(channel) {
  const statusEl = document.getElementById('notifTestResult');
  if (statusEl) statusEl.textContent = `Sending test ${channel} alert...`;
  try {
    const res = await fetch(`${API_BASE}/notifications/test`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ channel })
    });
    const data = await res.json();
    if (statusEl) {
      statusEl.style.color = data.success ? 'var(--success)' : 'var(--danger)';
      statusEl.textContent = data.success
        ? `✓ Test ${channel} notification logged (${data.alert?.status || 'sent'}).`
        : (data.error || 'Failed to send test notification.');
    }
    loadNotifications();
  } catch (err) {
    if (statusEl) {
      statusEl.style.color = 'var(--danger)';
      statusEl.textContent = 'Error sending test notification: ' + err.message;
    }
  }
}

// ==========================================
// 8. SETTINGS & STAFF (Owner Only)
// ==========================================
async function loadSettings() {
  try {
    const res = await fetch(`${API_BASE}/settings`, { headers: getAuthHeaders() });
    if (res.status === 403) return alert('Restricted to Owner only.');
    const data = await res.json();

    const s = data.settings;
    document.getElementById('settingBusinessName').value = s.business_name || '';
    document.getElementById('settingBusinessAddress').value = s.business_address || '';
    if (document.getElementById('settingOperatingHours')) {
      document.getElementById('settingOperatingHours').value = s.operating_hours || '8:00 AM – 9:00 PM (Daily)';
    }
    if (document.getElementById('settingDeliveryFee')) {
      document.getElementById('settingDeliveryFee').value = Number(s.delivery_charge || 0);
    }
    document.getElementById('settingWhatsApp').value = s.notifications?.whatsapp_number || s.phone || '8219775396';
    document.getElementById('settingHoldMinutes').value = s.stock_hold_minutes || 10;
    if (document.getElementById('settingWeekStartDay')) {
      document.getElementById('settingWeekStartDay').value = s.week_start_day || 'Monday';
    }
    if (document.getElementById('settingSeparateShopStock')) {
      document.getElementById('settingSeparateShopStock').value = String(s.use_separate_shop_stock !== false);
    }
    if (document.getElementById('settingInvoiceSeriesPreview') && s.invoice_series) {
      const ser = s.invoice_series;
      document.getElementById('settingInvoiceSeriesPreview').textContent =
        `Factory: ${ser.factory.prefix}/${String(ser.factory.next_number).padStart(4, '0')} • ` +
        `Shopkeepers: ${ser.shopkeeper.prefix}/${String(ser.shopkeeper.next_number).padStart(4, '0')} • ` +
        `Regular: ${ser.regular.prefix}/${String(ser.regular.next_number).padStart(4, '0')}`;
    }

    loadStaff();
  } catch (err) {
    console.error('Error loading settings:', err);
  }
}

async function saveSettings(e) {
  e.preventDefault();
  const payload = {
    business_name: document.getElementById('settingBusinessName').value.trim(),
    business_address: document.getElementById('settingBusinessAddress').value.trim(),
    operating_hours: document.getElementById('settingOperatingHours')?.value.trim() || '8:00 AM – 9:00 PM (Daily)',
    delivery_charge: Math.max(0, Number(document.getElementById('settingDeliveryFee')?.value || 0)),
    phone: document.getElementById('settingWhatsApp').value.trim(),
    stock_hold_minutes: parseInt(document.getElementById('settingHoldMinutes').value),
    week_start_day: document.getElementById('settingWeekStartDay')?.value || 'Monday',
    use_separate_shop_stock: (document.getElementById('settingSeparateShopStock')?.value || 'true') === 'true',
    notifications: {
      whatsapp_enabled: true,
      whatsapp_number: document.getElementById('settingWhatsApp').value.trim()
    }
  };

  try {
    const res = await fetch(`${API_BASE}/settings`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || 'Failed to update settings');
      return;
    }
    syncSeparateStockUI(Boolean(payload.use_separate_shop_stock));
    alert('Settings saved successfully.');
  } catch (err) {
    alert('Server error saving settings');
  }
}

let cachedStaffList = [];
async function loadStaff() {
  const staffTbodyInit = document.getElementById('staffTbody');
  if (staffTbodyInit && !staffTbodyInit.dataset.loaded) {
    staffTbodyInit.innerHTML = tableSkeleton(6, 3);
  }
  try {
    const res = await fetch(`${API_BASE}/staff`, { headers: getAuthHeaders() });
    const data = await res.json();
    if (staffTbodyInit) staffTbodyInit.dataset.loaded = '1';
    cachedStaffList = data.staff || [];

    const tbody = document.getElementById('staffTbody');
    tbody.innerHTML = cachedStaffList.map(u => {
      const isActive = u.is_active !== false;
      const isSelf = currentUser && currentUser.id === u.id;
      return `
        <tr>
          <td><strong>${escapeHtml(u.name)}</strong></td>
          <td>${escapeHtml(u.email)}</td>
          <td>
            <span class="user-role-badge role-${escapeHtml(u.role)}">${escapeHtml(u.role.toUpperCase())}</span>
          </td>
          <td>
            <span class="badge ${isActive ? 'badge-active' : 'badge-inactive'}">${isActive ? 'Active' : 'Inactive'}</span>
          </td>
          <td style="font-size:0.85rem; color:var(--muted);">
            ${u.role === 'owner' ? 'Full Access (All Tabs, Reports, Prices)' : 'Restricted (Orders, Inventory, POS only)'}
          </td>
          <td style="white-space:nowrap;">
            <button type="button" class="btn btn-outline btn-sm" onclick="openEditStaffModal('${escapeHtml(u.id)}')">Edit</button>
            ${!isSelf ? `
              <button type="button" class="btn btn-secondary btn-sm" style="margin-left:4px; ${isActive ? 'color:var(--danger);' : 'color:var(--success);'}" onclick="toggleStaffActive('${escapeHtml(u.id)}', ${!isActive})">
                ${isActive ? 'Deactivate' : 'Reactivate'}
              </button>
            ` : ''}
          </td>
        </tr>
      `;
    }).join('');
  } catch (e) {}
}

function openEditStaffModal(id) {
  const user = cachedStaffList.find(u => u.id === id);
  if (!user) return;
  document.getElementById('editStaffId').value = user.id;
  document.getElementById('editStaffName').value = user.name;
  document.getElementById('editStaffEmail').value = user.email;
  document.getElementById('editStaffRole').value = user.role;
  document.getElementById('editStaffPassword').value = '';
  document.getElementById('editStaffModal').style.display = 'flex';
}

async function submitEditStaff(e) {
  e.preventDefault();
  const id = document.getElementById('editStaffId').value;
  const payload = {
    name: document.getElementById('editStaffName').value.trim(),
    email: document.getElementById('editStaffEmail').value.trim(),
    role: document.getElementById('editStaffRole').value
  };
  const newPassword = document.getElementById('editStaffPassword').value;
  if (newPassword.trim()) payload.password = newPassword;

  try {
    const res = await fetch(`${API_BASE}/staff/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || 'Failed to update staff account');
      return;
    }
    alert('Staff account updated successfully.');
    closeModal('editStaffModal');
    loadStaff();
  } catch (err) {
    alert('Server error updating staff account');
  }
}

async function toggleStaffActive(id, nextActive) {
  const action = nextActive ? 'reactivate' : 'deactivate';
  if (!confirm(`Are you sure you want to ${action} this staff account?`)) return;
  try {
    const res = await fetch(`${API_BASE}/staff/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ is_active: nextActive })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || `Failed to ${action} staff account`);
      return;
    }
    loadStaff();
  } catch (err) {
    alert(`Server error trying to ${action} staff account`);
  }
}

function openAddStaffModal() {
  document.getElementById('staffName').value = '';
  document.getElementById('staffEmail').value = '';
  document.getElementById('staffPassword').value = '';
  document.getElementById('staffRole').value = 'staff';
  document.getElementById('staffModal').style.display = 'flex';
}

async function submitAddStaff(e) {
  e.preventDefault();
  const payload = {
    name: document.getElementById('staffName').value.trim(),
    email: document.getElementById('staffEmail').value.trim(),
    password: document.getElementById('staffPassword').value,
    role: document.getElementById('staffRole').value
  };

  try {
    const res = await fetch(`${API_BASE}/staff`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || 'Failed to create staff account');
      return;
    }
    alert('Staff account created successfully.');
    closeModal('staffModal');
    loadStaff();
  } catch (e) {
    alert('Server error creating staff account');
  }
}

// ==========================================
// UTILITY
// ==========================================
function closeModal(modalId) {
  document.getElementById(modalId).style.display = 'none';
}

// =========================================================================
// BLUEPRINT ADDENDUM: SECTIONS (FACTORY, SHOPKEEPERS, REGULAR) LOGIC
// =========================================================================
let currentActiveSection = 'wholesale';
let currentActiveInnerTab = 'Standard';

function getStandardListIdForSection(sec) {
  if (sec === 'wholesale' || sec === 'shopkeeper') return 'pl-shp-std';
  if (sec === 'factory') return 'pl-fac-std';
  return 'pl-reg-std';
}

function openSectionPage(section) {
  closeMobileSidebar();
  currentActiveSection = section.toLowerCase();
  const navTabKey = (currentActiveSection === 'factory' || currentActiveSection === 'shopkeeper')
    ? 'section-wholesale'
    : `section-${currentActiveSection}`;

  // Highlight sidebar
  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.toggle('active', link.getAttribute('data-tab') === navTabKey);
  });

  // Show section console tab pane
  document.querySelectorAll('.tab-pane').forEach(pane => {
    pane.style.display = pane.id === 'tab-section-console' ? 'block' : 'none';
  });

  const sectionLabels = {
    wholesale: 'Wholesale Section (Shopkeepers & Bulk Buyers)',
    factory: 'Factory Section (Direct Bulk Buyers)',
    shopkeeper: 'Shopkeepers Section (Area Resellers)',
    regular: 'Retail (Shop) Section (Public & VIP)'
  };

  const badgeLabels = {
    wholesale: 'WHOLESALE SECTION',
    factory: 'FACTORY SECTION',
    shopkeeper: 'SHOPKEEPERS SECTION',
    regular: 'RETAIL (SHOP) SECTION'
  };

  document.getElementById('sectionBadge').textContent = badgeLabels[currentActiveSection] || 'CUSTOMER SECTION';
  document.getElementById('sectionConsoleTitle').textContent = sectionLabels[currentActiveSection] || 'Customer Section';
  document.getElementById('pageTitle').textContent = `${sectionLabels[currentActiveSection]} - Management`;

  switchSectionInnerTab(currentActiveInnerTab);
}

function switchSectionInnerTab(innerTab) {
  currentActiveInnerTab = innerTab;

  document.querySelectorAll('.section-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.id === `secTab-${innerTab}`);
  });

  ['Standard', 'Special', 'Customers', 'Billing'].forEach(tab => {
    const pane = document.getElementById(`secInnerPane-${tab}`);
    if (pane) pane.style.display = tab === innerTab ? 'block' : 'none';
  });

  if (innerTab === 'Standard') loadSectionStandardPrices();
  if (innerTab === 'Special') loadSectionSpecialCustomers();
  if (innerTab === 'Customers') loadSectionCustomers();
  if (innerTab === 'Billing') loadSectionBilling();
}

async function loadSectionStandardPrices() {
  const tbody = document.getElementById('sectionStandardPricesTbody');
  tbody.innerHTML = tableSkeleton(6, 5);

  try {
    await ensureProductsLoaded();
    const stdListId = getStandardListIdForSection(currentActiveSection);
    const res = await fetch(`${API_BASE}/price-lists/${stdListId}`, { headers: getAuthHeaders() });
    const data = await res.json();

    if (!res.ok || !data.success) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:20px; color:var(--danger);">${data.error || 'Failed to load prices'}</td></tr>`;
      return;
    }

    const items = data.items || [];
    if (!items.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:20px;">No products configured for this price list.</td></tr>';
      return;
    }

    // Also get count of special customers with overrides
    const custRes = await fetch(`${API_BASE}/sections/${currentActiveSection}/customers`, { headers: getAuthHeaders() });
    const custData = await custRes.json();
    const specialCount = (custData.customers || []).filter(c => c.price_list_id).length;

    tbody.innerHTML = items.map(item => {
      const prod = currentProducts.find(p => p.id === item.product_id) || { name: item.product_id, code: '' };
      return `
        <tr>
          <td>
            <strong>${prod.name || item.product_id}</strong>
            <div style="font-size:0.75rem; color:var(--muted);">${prod.code || ''}</div>
          </td>
          <td>
            <span class="badge" style="background:#FAF6F0; color:var(--dark); font-weight:600;">
              ${item.unit === 'pack' ? `Pack of ${item.pack_size || 10}` : 'Per piece'}
            </span>
          </td>
          <td>
            <input type="number" class="form-input" style="max-width:110px; padding:4px 8px; font-weight:700;" value="${item.price}" id="price-${item.product_id}">
          </td>
          <td>
            <input type="number" class="form-input" style="max-width:90px; padding:4px 8px;" value="${item.moq || 1}" id="moq-${item.product_id}">
          </td>
          <td>
            <span style="font-size:0.85rem; color:var(--primary); font-weight:600;">
              ⭐ ${specialCount} Special accounts
            </span>
          </td>
          <td>
            <button class="btn btn-primary btn-sm" onclick="saveInlinePrice('${stdListId}', '${item.product_id}', '${item.unit}', ${item.pack_size || 1})">
              Save
            </button>
          </td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:20px; color:var(--danger);">Error loading price list: ${err.message}</td></tr>`;
  }
}

async function saveInlinePrice(listId, productId, unit, packSize) {
  const priceInput = document.getElementById(`price-${productId}`);
  const moqInput = document.getElementById(`moq-${productId}`);
  const price = parseFloat(priceInput.value);
  const moq = parseInt(moqInput.value, 10);

  if (isNaN(price) || price <= 0) return alert('Price must be greater than zero.');
  if (isNaN(moq) || moq < 1) return alert('MOQ must be at least 1.');

  try {
    const res = await fetch(`${API_BASE}/price-lists/${listId}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        syncWholesale: currentActiveSection === 'wholesale',
        items: [{
          product_id: productId,
          price,
          moq,
          unit,
          pack_size: packSize,
          price_paise: Math.round(price * 100)
        }]
      })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to save price');

    alert(`Price updated to ₹${price} (MOQ: ${moq}). Logged in price audit trail.`);
    loadSectionStandardPrices();
  } catch (e) {
    alert(e.message);
  }
}

async function loadSectionSpecialCustomers() {
  const tbody = document.getElementById('sectionSpecialCustomersTbody');
  tbody.innerHTML = tableSkeleton(5, 4);

  try {
    const res = await fetch(`${API_BASE}/sections/${currentActiveSection}/customers`, { headers: getAuthHeaders() });
    const data = await res.json();

    if (!res.ok || !data.success) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--danger);">${data.error || 'Failed to load'}</td></tr>`;
      return;
    }

    const specialCustomers = (data.customers || []).filter(c => c.price_list_id);
    if (!specialCustomers.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--muted);">No customers currently assigned to a Special price list. Click "Add Customer to Special" above.</td></tr>';
      return;
    }

    tbody.innerHTML = specialCustomers.map(c => `
      <tr>
        <td>
          <div style="font-weight:700;">${c.name}</div>
          <div style="font-size:0.78rem; color:var(--muted);">📞 ${c.mobile}${c.shop_name ? ` • ${c.shop_name}` : ''}</div>
        </td>
        <td>
          <button type="button" class="badge" onclick="openEditCustomerSpecialModal('${c.id}')" title="Click to edit custom prices" style="background:#FEF3C7; color:#92400E; font-weight:700; border:1px solid #FCD34D; cursor:pointer;">
            ⭐ ${c.price_list_name || 'Special List'} ✏️
          </button>
        </td>
        <td><strong>${c.custom_price_count || 'Custom'} items</strong></td>
        <td>
          <span class="badge ${c.is_active ? 'badge-in-stock' : 'badge-out-of-stock'}">
            ${c.is_active ? 'Active' : 'Deactivated'}
          </span>
        </td>
        <td>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" onclick="openEditCustomerSpecialModal('${c.id}')">✏️ Edit Prices</button>
            <button class="btn btn-outline btn-sm" onclick="moveCustomerList('${c.id}', null)">Revert</button>
          </div>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--danger);">${err.message}</td></tr>`;
  }
}

async function loadSectionCustomers() {
  const tbody = document.getElementById('sectionCustomersTbody');
  tbody.innerHTML = tableSkeleton(8, 4);

  try {
    const res = await fetch(`${API_BASE}/sections/${currentActiveSection}/customers`, { headers: getAuthHeaders() });
    const data = await res.json();

    if (!res.ok || !data.success) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:20px; color:var(--danger);">${data.error || 'Failed to load'}</td></tr>`;
      return;
    }

    const customers = data.customers || [];
    if (!customers.length) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:20px; color:var(--muted);">No registered numbers in this section. Click "+ Register Customer" to whitelist an account.</td></tr>';
      return;
    }

    tbody.innerHTML = customers.map(c => `
      <tr>
        <td><strong>${c.mobile}</strong></td>
        <td>
          <div style="font-weight:600;">${c.name}</div>
          <div style="font-size:0.78rem; color:var(--muted);">${c.shop_name || c.address || '—'}</div>
        </td>
        <td>
          <button type="button" class="badge" onclick="openEditCustomerSpecialModal('${c.id}')" title="Click to edit custom prices" style="background:${c.price_list_id ? '#FEF3C7' : '#EFF6FF'}; color:${c.price_list_id ? '#92400E' : '#1E40AF'}; font-weight:700; border:none; cursor:pointer;">
            ${c.price_list_id ? '⭐ Special ✏️' : 'Standard'}
          </button>
        </td>
        <td>${c.total_orders || 0}</td>
        <td><strong>₹${(c.total_spend || 0).toLocaleString()}</strong></td>
        <td>${c.last_order_date ? new Date(c.last_order_date).toLocaleDateString() : 'Never'}</td>
        <td>
          <button class="btn ${c.is_active ? 'btn-success' : 'btn-secondary'} btn-sm" onclick="toggleCustomerActive('${c.id}', ${!c.is_active})">
            ${c.is_active ? '✓ Active' : '✕ Disabled'}
          </button>
        </td>
        <td>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" onclick="openEditCustomerSpecialModal('${c.id}')">Edit</button>
            ${c.price_list_id 
              ? `<button class="btn btn-outline btn-sm" onclick="moveCustomerList('${c.id}', null)">Move to Standard</button>`
              : `<button class="btn btn-outline btn-sm" onclick="moveCustomerList('${c.id}', 'pl-${(c.section || 'shopkeeper').slice(0, 3)}-spc-1')">Move to Special</button>`
            }
          </div>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:20px; color:var(--danger);">${err.message}</td></tr>`;
  }
}

async function loadSectionBilling() {
  const tbody = document.getElementById('sectionBillingTbody');
  tbody.innerHTML = tableSkeleton(6, 4);

  try {
    const res = await fetch(`${API_BASE}/orders`, { headers: getAuthHeaders() });
    const data = await res.json();
    const allOrders = data.orders || [];

    const sectionOrders = allOrders.filter(o => {
      const sec = (o.section || (o.tag === 'Wholesale' ? 'shopkeeper' : 'regular')).toLowerCase();
      if (currentActiveSection === 'wholesale') return sec === 'factory' || sec === 'shopkeeper';
      if (currentActiveSection === 'factory') return sec === 'factory';
      if (currentActiveSection === 'shopkeeper') return sec === 'shopkeeper';
      return sec === 'regular';
    });

    if (!sectionOrders.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:20px; color:var(--muted);">No orders or invoices recorded in this section yet.</td></tr>';
      return;
    }

    tbody.innerHTML = sectionOrders.map(o => `
      <tr>
        <td><strong>${o.invoiceNo || 'INV-' + o.orderNo}</strong></td>
        <td>${new Date(o.createdAt).toLocaleDateString()}</td>
        <td>${(o.customer && o.customer.name) || 'Customer'}</td>
        <td><strong>₹${(o.grand_total || 0).toLocaleString()}</strong></td>
        <td><span class="badge" style="background:#FAF6F0; color:var(--dark);">${o.tag || 'Standard'}</span></td>
        <td>
          <a href="/api/invoices/${o.orderNo}" target="_blank" class="btn btn-outline btn-sm">PDF Invoice</a>
        </td>
      </tr>
    `).join('');
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:20px; color:var(--danger);">${e.message}</td></tr>`;
  }
}

function openAddSectionCustomerModal(isSpecial = false) {
  document.getElementById('modalCustomerSection').value = (currentActiveSection === 'regular') ? 'regular' : 'wholesale';
  document.getElementById('modalCustomerMobile').value = '';
  document.getElementById('modalCustomerName').value = '';
  document.getElementById('modalCustomerShopName').value = '';
  document.getElementById('modalCustomerAddress').value = '';
  document.getElementById('modalCustomerGstin').value = '';
  document.getElementById('addCustomerAlert').style.display = 'none';

  onSectionChangeInModal();

  if (isSpecial) {
    const specialSelect = document.getElementById('modalCustomerPriceList');
    if (specialSelect.options.length > 1) {
      specialSelect.selectedIndex = 1;
    }
  }

  document.getElementById('addCustomerModal').style.display = 'flex';
}

function onSectionChangeInModal() {
  const sec = document.getElementById('modalCustomerSection').value;
  const priceListSelect = document.getElementById('modalCustomerPriceList');
  priceListSelect.innerHTML = '<option value="">Standard Section Price List</option>';

  const mappedSec = sec === 'wholesale' ? 'shopkeeper' : sec;
  const specialListId = `pl-${mappedSec.slice(0, 3)}-spc-1`;
  const opt = document.createElement('option');
  opt.value = specialListId;
  opt.textContent = `⭐ Special Price List (${sec === 'wholesale' ? 'WHOLESALE' : 'RETAIL'} Custom)`;
  priceListSelect.appendChild(opt);
}

async function submitAddSectionCustomer(e) {
  e.preventDefault();
  const alertEl = document.getElementById('addCustomerAlert');
  alertEl.style.display = 'none';

  const section = document.getElementById('modalCustomerSection').value;
  const mobile = document.getElementById('modalCustomerMobile').value.trim();
  const name = document.getElementById('modalCustomerName').value.trim();
  const shop_name = document.getElementById('modalCustomerShopName').value.trim();
  const address = document.getElementById('modalCustomerAddress').value.trim();
  const gstin = document.getElementById('modalCustomerGstin').value.trim();
  const price_list_id = document.getElementById('modalCustomerPriceList').value || null;

  try {
    const res = await fetch(`${API_BASE}/sections/${section}/customers`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        mobile,
        name,
        shop_name,
        address,
        gstin,
        price_list_id
      })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      alertEl.textContent = data.error || 'Failed to register customer.';
      alertEl.style.display = 'flex';
      return;
    }

    closeModal('addCustomerModal');
    alert(`Customer ${name} (${mobile}) successfully registered in ${section.toUpperCase()} section.`);
    openSectionPage(section);
  } catch (err) {
    alertEl.textContent = 'Server error registering customer. Please try again.';
    alertEl.style.display = 'flex';
  }
}

async function toggleCustomerActive(id, newStatus) {
  try {
    const res = await fetch(`${API_BASE}/customers/${id}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ is_active: newStatus, can_login: newStatus })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to update customer status');
    loadSectionCustomers();
  } catch (e) {
    alert(e.message);
  }
}

async function moveCustomerList(id, targetPriceListId) {
  try {
    const res = await fetch(`${API_BASE}/customers/${id}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ price_list_id: targetPriceListId })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to update customer price list');
    alert(targetPriceListId ? 'Customer moved to Special Price List.' : 'Customer reverted to Standard Price List.');
    if (currentActiveInnerTab === 'Special') loadSectionSpecialCustomers();
    if (currentActiveInnerTab === 'Customers') loadSectionCustomers();
  } catch (e) {
    alert(e.message);
  }
}

function switchReportsSection(section) {
  closeMobileSidebar();
  switchTab('reports');
  const sel = document.getElementById('reportSectionSelect');
  if (sel) sel.value = section;
  document.querySelectorAll('.nav-link').forEach(link => {
    const dt = link.getAttribute('data-tab');
    link.classList.toggle('active', section === 'all' ? dt === 'reports' : dt === `reports-${section}`);
  });
  loadReports();
}

// =========================================================================
// TRANSFERS, PRICE LOG & CUSTOMER SPECIAL EDITOR (Blueprint 7.2, 7.4 & 8)
// =========================================================================
let cachedLocationData = [];
let cachedPriceLog = [];

async function loadTransfers() {
  const txTbodyInit = document.getElementById('transfersTbody');
  if (txTbodyInit && !txTbodyInit.dataset.loaded) {
    txTbodyInit.innerHTML = tableSkeleton(5, 3);
  }
  try {
    const [locRes, txRes] = await Promise.all([
      fetch(`${API_BASE}/stock/locations`, { headers: getAuthHeaders() }),
      fetch(`${API_BASE}/stock/transfers`, { headers: getAuthHeaders() })
    ]);
    if (txTbodyInit) txTbodyInit.dataset.loaded = '1';
    const locData = await locRes.json();
    const txData = await txRes.json();

    cachedLocationData = locData.locations || [];
    const prodSelect = document.getElementById('txProductId');
    if (prodSelect) {
      const factoryLoc = cachedLocationData.find(l => l.id === 'loc-factory');
      const productsList = factoryLoc ? factoryLoc.stock : [];
      prodSelect.innerHTML = productsList.map(p => `<option value="${p.product_id}">${p.product_name}</option>`).join('');
      updateTransferAvailability();
    }

    const tbody = document.getElementById('transfersTbody');
    const txs = txData.transfers || [];
    tbody.innerHTML = txs.length ? txs.map(t => `
      <tr>
        <td style="font-size:0.82rem; color:var(--muted);">${new Date(t.created_at).toLocaleString()}</td>
        <td><strong>${(currentProducts.find(p => p.id === t.product_id) || {}).name || t.product_id}</strong></td>
        <td>${t.from_location === 'loc-factory' ? 'Factory' : 'Shop'} → ${t.to_location === 'loc-shop' ? 'Shop' : 'Factory'}</td>
        <td><strong>${t.qty}</strong> pcs</td>
        <td>${t.admin_id || 'Owner'}</td>
      </tr>
    `).join('') : '<tr><td colspan="5" style="text-align:center; padding:20px; color:var(--muted);">No stock transfers logged yet.</td></tr>';
  } catch (err) {
    console.error('Error loading transfers:', err);
  }
}

function updateTransferAvailability() {
  const fromLocId = document.getElementById('txFromLocation')?.value;
  const prodId = document.getElementById('txProductId')?.value;
  const hint = document.getElementById('txAvailHint');
  if (!fromLocId || !prodId || !hint) return;
  const loc = cachedLocationData.find(l => l.id === fromLocId);
  const item = loc ? loc.stock.find(s => s.product_id === prodId) : null;
  hint.textContent = item ? `(Available: ${item.qty} pcs)` : '(Available: 0 pcs)';
}

async function submitStockTransfer(e) {
  e.preventDefault();
  const from_location = document.getElementById('txFromLocation').value;
  const to_location = document.getElementById('txToLocation').value;
  const product_id = document.getElementById('txProductId').value;
  const qty = parseInt(document.getElementById('txQuantity').value, 10);

  if (from_location === to_location) return alert('Source and destination locations must be different.');

  try {
    const res = await fetch(`${API_BASE}/stock/transfer`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ from_location, to_location, product_id, qty })
    });
    const data = await res.json();
    if (!res.ok || !data.success) return alert(data.error || 'Transfer failed');
    alert(data.message);
    document.getElementById('txQuantity').value = '';
    loadTransfers();
  } catch (err) {
    alert('Server error executing stock transfer');
  }
}

async function loadPriceLog() {
  const plTbodyInit = document.getElementById('priceLogTbody');
  if (plTbodyInit && !plTbodyInit.dataset.loaded) {
    plTbodyInit.innerHTML = tableSkeleton(7, 4);
  }
  try {
    await ensureProductsLoaded();
    const res = await fetch(`${API_BASE}/price-log`, { headers: getAuthHeaders() });
    const data = await res.json();
    if (plTbodyInit) plTbodyInit.dataset.loaded = '1';
    cachedPriceLog = data.log || [];
    renderPriceLogRows(cachedPriceLog);
  } catch (err) {
    console.error('Error loading price log:', err);
  }
}

function filterPriceLog() {
  const q = (document.getElementById('priceLogSearch')?.value || '').trim().toLowerCase();
  if (!q) return renderPriceLogRows(cachedPriceLog);
  const filtered = cachedPriceLog.filter(l => {
    const prodName = ((currentProducts.find(p => p.id === l.product_id) || {}).name || '').toLowerCase();
    return (l.section || '').toLowerCase().includes(q) ||
      (l.list_name || '').toLowerCase().includes(q) ||
      (l.product_id || '').toLowerCase().includes(q) ||
      prodName.includes(q) ||
      (l.admin_id || '').toLowerCase().includes(q);
  });
  renderPriceLogRows(filtered);
}

function renderPriceLogRows(rows) {
  const tbody = document.getElementById('priceLogTbody');
  tbody.innerHTML = rows.length ? rows.map(l => `
    <tr>
      <td style="font-size:0.82rem; color:var(--muted);">${new Date(l.created_at).toLocaleString()}</td>
      <td>${l.admin_id}</td>
      <td><span class="badge" style="background:#FAF6F0;">${(l.section || '—').toUpperCase()}</span></td>
      <td>${l.list_name || l.price_list_id}</td>
      <td><strong>${(currentProducts.find(p => p.id === l.product_id) || {}).name || l.product_id}</strong></td>
      <td>₹${l.old_price ?? '—'} → <strong>₹${l.new_price ?? '—'}</strong></td>
      <td>${l.old_moq ?? '—'} → <strong>${l.new_moq ?? '—'}</strong></td>
    </tr>
  `).join('') : '<tr><td colspan="7" style="text-align:center; padding:20px; color:var(--muted);">No price changes logged yet.</td></tr>';
}

let modalStandardItems = [];

async function openEditCustomerSpecialModal(customerId) {
  try {
    await ensureProductsLoaded();
    const [custRes, stdRes] = await Promise.all([
      fetch(`${API_BASE}/sections/${currentActiveSection}/customers`, { headers: getAuthHeaders() }),
      fetch(`${API_BASE}/price-lists/${getStandardListIdForSection(currentActiveSection)}`, { headers: getAuthHeaders() })
    ]);
    const custData = await custRes.json();
    const stdData = await stdRes.json();

    const cust = (custData.customers || []).find(c => c.id === customerId);
    if (!cust) return alert('Customer not found');

    modalStandardItems = stdData.items || [];
    let specialItems = [];
    if (cust.price_list_id) {
      const spcRes = await fetch(`${API_BASE}/price-lists/${cust.price_list_id}`, { headers: getAuthHeaders() });
      const spcData = await spcRes.json();
      specialItems = spcData.items || [];
    }

    document.getElementById('editCustId').value = cust.id;
    document.getElementById('editCustName').value = cust.name || '';
    document.getElementById('editCustMobile').value = cust.mobile || '';
    document.getElementById('editCustShopName').value = cust.shop_name || '';
    document.getElementById('editCustAddress').value = cust.address || '';

    const tbody = document.getElementById('editSpecialPricesTbody');
    tbody.innerHTML = modalStandardItems.map(std => {
      const prod = currentProducts.find(p => p.id === std.product_id) || { name: std.product_id };
      const spc = specialItems.find(i => i.product_id === std.product_id);
      return `
        <tr>
          <td><strong>${prod.name}</strong></td>
          <td>₹${std.price} / MOQ ${std.moq}</td>
          <td><input type="number" class="form-input spc-price-input" data-pid="${std.product_id}" data-std="${std.price}" value="${spc ? spc.price : ''}" placeholder="${std.price}" style="max-width:100px; padding:4px 8px;"></td>
          <td><input type="number" class="form-input spc-moq-input" data-pid="${std.product_id}" data-std="${std.moq}" value="${spc ? spc.moq : ''}" placeholder="${std.moq}" style="max-width:90px; padding:4px 8px;"></td>
        </tr>
      `;
    }).join('');

    document.getElementById('editCustomerSpecialModal').style.display = 'flex';
  } catch (err) {
    alert('Error opening customer editor: ' + err.message);
  }
}

function copyStandardPricesToModal() {
  document.querySelectorAll('.spc-price-input').forEach(inp => { inp.value = inp.dataset.std; });
  document.querySelectorAll('.spc-moq-input').forEach(inp => { inp.value = inp.dataset.std; });
}

function applyPercentToModal() {
  const pct = parseFloat(document.getElementById('pctAdjustInput').value);
  if (isNaN(pct)) return alert('Enter a percentage like -10 or 5');
  document.querySelectorAll('.spc-price-input').forEach(inp => {
    const base = parseFloat(inp.value || inp.dataset.std);
    inp.value = Math.max(1, Math.round(base * (1 + pct / 100)));
  });
}

async function resetCustomerToStandard() {
  const id = document.getElementById('editCustId').value;
  const res = await fetch(`${API_BASE}/customers/${id}/special-prices`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ action: 'reset' })
  });
  if (res.ok) {
    closeModal('editCustomerSpecialModal');
    alert('Customer reset to Section Standard prices.');
    switchSectionInnerTab(currentActiveInnerTab);
  }
}

async function saveCustomerAndSpecialPrices() {
  const id = document.getElementById('editCustId').value;
  try {
    const custRes = await fetch(`${API_BASE}/customers/${id}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        name: document.getElementById('editCustName').value.trim(),
        mobile: document.getElementById('editCustMobile').value.trim(),
        shop_name: document.getElementById('editCustShopName').value.trim(),
        address: document.getElementById('editCustAddress').value.trim()
      })
    });
    const custData = await custRes.json();
    if (!custRes.ok || !custData.success) return alert(custData.error || 'Error updating customer');

    const items = [];
    document.querySelectorAll('.spc-price-input').forEach(inp => {
      const pid = inp.dataset.pid;
      const val = inp.value.trim();
      const moqEl = document.querySelector(`.spc-moq-input[data-pid="${pid}"]`);
      const moqVal = moqEl ? moqEl.value.trim() : '';
      if (val !== '') {
        items.push({
          product_id: pid,
          price: parseFloat(val),
          moq: moqVal !== '' ? parseInt(moqVal, 10) : (moqEl ? parseInt(moqEl.dataset.std, 10) : 1)
        });
      }
    });

    if (items.length > 0) {
      await fetch(`${API_BASE}/customers/${id}/special-prices`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ items })
      });
    }

    closeModal('editCustomerSpecialModal');
    alert('Customer & special prices updated.');
    switchSectionInnerTab(currentActiveInnerTab);
  } catch (err) {
    alert('Failed to save: ' + err.message);
  }
}

