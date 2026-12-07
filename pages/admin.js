import { generateOrderInvoicePdf, generateSalesReportPdf, generateProductPriceListPdf } from './admin-reports.js';

const BASE_CATEGORIES = ['Surat Silk Special', 'Handloom Special', 'Shantipuri Special'];
const CATEGORY_MAP = {
    'Surat Silk Special': [
        'PAPER SILK', 'BHAGALPURI SILK', 'TUSHAR SILK JHALAR', 'SOFT DHAKAI', 'COTTON DHAKAI',
        'REDO SILK', 'LEELAN SILK', 'MEENAKARI DHAKAI', 'SUPRIYA SILK', 'SUPERHIT SILK',
        'SILKY JHALAR', 'MALAI COTTON', 'GOVINDA SILK', 'SHAGUN SAREE', 'KAKINADA SILK',
        'CASHLESS SILK', 'BALUCHARI SILK', 'MULBERRY SILK', 'MARIA SILK', 'DIGITAL LEELAN SILK',
        'KANI SILK', 'DEBBANI SILK', 'BD Queen silk', 'PURE WHITE LEYLEN SILK', 'KAATAN BANARASI',
        'PRISTAL JHALAR', 'SAMBALPURI SILK', 'SHUBH MANGAL SILK', 'MAHI CHECK SILK', 'PUSHPA 2 SILK',
        'MUSHRU SILK', 'ZINDAGI JHALAR', 'SHAKUNTALA WORK'
    ],
    'Handloom Special': [
        'Sambalpuri silk', 'PAPA SILK', 'Bangalore silk', 'Garoud silk', 'KAKINADA BANARASI SILK',
        'ANARKALI', 'MEKHLA SAREE', 'BANARASI SATON', 'BENARASI WORK', '52-52 SILK SAREE',
        'RANGEELA BUTI', 'DOCTOR SILK'
    ],
    'Shantipuri Special': [
        'TAANT ARI WORK', 'HANDLOOM TAANT SAREE', 'TANGAIL TAANT SAREE', 'MALMAL COTTON WORK',
        'SPECIAL GIFT COTTON SAREE', 'SHANTIPURI DHAKAI JAMDANI'
    ]
};

let products = [];
let orders = [];
let discountRules = [];
let customers = [];
let tutorials = [];
let siteSettings = {
    order_rules: { minOrderQty: 1, deliveryChargeFlat: 0, deliveryChargePerItem: 0, deliveryChargeMode: 'flat', freeDeliveryEnabled: false, freeDeliveryStart: '', freeDeliveryEnd: '' },
    hero_video: { youtubeUrl: '' },
    category_visibility: { hiddenCategories: [] }
};

let currentView = 'products';
let currentProductFilter = 'all';
let currentOrderFilter = 'all';
let currentPromoFilter = 'all';
let editingId = null;
let editingDiscountId = null;
let currentVariants = [];
let currentProductImages = [];
let currentProductVideos = [];
let pendingMediaUploads = 0;
let isLoadingProducts = true;
let isLoadingOrders = true;
let productsLoadId = 0;

const getAuthHeaders = () => {
    const token = sessionStorage.getItem('adminToken');
    return {
        'Content-Type': 'application/json',
        'Authorization': token ? `Bearer ${token}` : ''
    };
};

const toast = (msg, type = 'success') => {
    let container = document.querySelector('.toast-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span>${msg}</span>`;
    container.appendChild(el);
    setTimeout(() => el.classList.add('show'), 10);
    setTimeout(() => {
        el.classList.remove('show');
        setTimeout(() => el.remove(), 350);
    }, 3000);
};
window.showToast = toast;

function getAllCategoryNames() {
    const set = new Set(BASE_CATEGORIES);
    products.forEach(p => { if (p.category) set.add(p.category); });
    return Array.from(set);
}

async function fetchJsonSafe(url, options) {
    const res = await fetch(url, options);
    const text = await res.text();
    let data = null;
    try {
        data = text ? JSON.parse(text) : null;
    } catch {
        data = null;
    }
    if (!res.ok) {
        throw new Error(data?.error || `Request failed (${res.status})`);
    }
    return data;
}

async function fetchProductsPaginated() {
    const loadId = ++productsLoadId;
    isLoadingProducts = true;
    if (currentView === 'products' && products.length === 0) renderProducts();

    const limit = 12;
    let page = 1;
    let hasMore = true;
    const loaded = [];

    try {
        while (hasMore) {
            if (loadId !== productsLoadId) return;
            const batch = await fetchJsonSafe(`/api/products?limit=${limit}&page=${page}&summary=1`, {
                headers: { 'Cache-Control': 'no-cache' }
            });
            if (loadId !== productsLoadId) return;

            if (!Array.isArray(batch) || batch.length === 0) {
                hasMore = false;
            } else {
                loaded.push(...batch);
                products = [...loaded];
                updateKpisAndCounters();
                if (currentView === 'products') renderProducts();
                if (currentView === 'settings') populateSettingsUI();
                if (batch.length < limit) {
                    hasMore = false;
                } else {
                    page++;
                }
            }
        }
        if (loadId === productsLoadId && loaded.length === 0) {
            products = [];
        }
    } catch (err) {
        if (loadId !== productsLoadId) return;
        console.error('Admin products fetch error:', err);
        toast('Failed to load products', 'error');
    } finally {
        if (loadId === productsLoadId) {
            isLoadingProducts = false;
            updateKpisAndCounters();
            if (currentView === 'products') renderProducts();
            if (currentView === 'settings') populateSettingsUI();
        }
    }
}

async function fetchOrders() {
    isLoadingOrders = true;
    if (currentView === 'orders' && orders.length === 0) renderOrders();
    try {
        const oData = await fetchJsonSafe('/api/orders', { headers: { 'Cache-Control': 'no-cache' } });
        orders = Array.isArray(oData) ? oData : [];
    } catch (err) {
        console.error('Admin orders fetch error:', err);
        toast('Failed to load orders', 'error');
    } finally {
        isLoadingOrders = false;
        updateKpisAndCounters();
        if (currentView === 'orders') renderOrders();
    }
}

async function fetchMetadata() {
    const results = await Promise.allSettled([
        fetchJsonSafe('/api/discounts'),
        fetchJsonSafe('/api/customers'),
        fetchJsonSafe('/api/settings'),
        fetchJsonSafe('/api/tutorials')
    ]);

    if (results[0].status === 'fulfilled' && Array.isArray(results[0].value)) {
        discountRules = results[0].value;
    }
    if (results[1].status === 'fulfilled' && Array.isArray(results[1].value)) {
        customers = results[1].value;
    }
    if (results[2].status === 'fulfilled' && results[2].value && typeof results[2].value === 'object') {
        siteSettings = { ...siteSettings, ...results[2].value };
    }
    if (results[3].status === 'fulfilled' && Array.isArray(results[3].value)) {
        tutorials = results[3].value;
    }

    updateKpisAndCounters();
    populateSettingsUI();
    if (currentView === 'discounts' || currentView === 'promotions') renderCurrentView();
}

async function fetchAllData() {
    await Promise.allSettled([
        fetchOrders(),
        fetchMetadata(),
        fetchProductsPaginated()
    ]);
}

function updateKpisAndCounters() {
    const paidOrders = orders.filter(o => o.payment_status === 'success' || o.status === 'completed');
    const lifetimeSales = (paidOrders.length ? paidOrders : orders).reduce((sum, o) => sum + (Number(o.total) || 0), 0);

    document.getElementById('kpi-lifetime-sales').textContent = `₹${lifetimeSales.toLocaleString('en-IN')}`;
    document.getElementById('kpi-total-orders').textContent = String(orders.length);

    document.getElementById('btn-products').innerHTML = `PRODUCTS <span class="order-counter">${products.length}</span>`;
    document.getElementById('btn-orders').innerHTML = `ORDERS <span class="order-counter">${orders.length}</span>`;
    document.getElementById('btn-discounts').innerHTML = `DISCOUNTS <span class="order-counter">${discountRules.length}</span>`;
    document.getElementById('btn-promotions').innerHTML = `PROMOTIONS <span class="order-counter">${customers.length}</span>`;
}

function switchView(view) {
    currentView = view;
    const tabs = ['products', 'orders', 'discounts', 'promotions', 'settings'];
    tabs.forEach(t => {
        const btn = document.getElementById(`btn-${t}`);
        if (!btn) return;
        const active = t === view;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
        if (active) {
            btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
    });

    document.getElementById('products-toolbar').style.display = view === 'products' ? 'block' : 'none';
    document.getElementById('order-filters').style.display = view === 'orders' ? 'flex' : 'none';
    document.getElementById('admin-list').style.display = (view === 'products' || view === 'orders') ? 'block' : 'none';
    document.getElementById('discounts-section').style.display = view === 'discounts' ? 'block' : 'none';
    document.getElementById('promotions-section').style.display = view === 'promotions' ? 'block' : 'none';
    document.getElementById('settings-section').style.display = view === 'settings' ? 'block' : 'none';

    renderCurrentView();
}

function renderCurrentView() {
    if (currentView === 'products') renderProducts();
    else if (currentView === 'orders') renderOrders();
    else if (currentView === 'discounts') renderDiscountRules();
    else if (currentView === 'promotions') renderCustomers();
    else if (currentView === 'settings') populateSettingsUI();
}

function renderProductCategoryChips() {
    const container = document.getElementById('product-category-chips');
    const cats = getAllCategoryNames();
    const chips = [
        { key: 'all', label: 'ALL' },
        ...cats.map(c => ({ key: c, label: c })),
        { key: 'out-of-stock', label: 'OUT OF STOCK', danger: true }
    ];
    container.innerHTML = chips.map(ch => `
        <button class="filter-chip ${currentProductFilter === ch.key ? 'active' : ''}" data-type="product" data-filter="${ch.key}"
            style="${ch.danger ? 'border-color:#ef4444;color:#b91c1c;' : ''}">${ch.label}</button>
    `).join('');
}

function renderProducts() {
    renderProductCategoryChips();
    const listContainer = document.getElementById('admin-list');
    const query = (document.getElementById('product-search-input')?.value || '').trim().toLowerCase();

    let items = [...products];
    if (currentProductFilter === 'out-of-stock') {
        items = items.filter(p => Number(p.qty) <= 0);
    } else if (currentProductFilter !== 'all') {
        items = items.filter(p => p.category === currentProductFilter);
    }
    if (query) {
        items = items.filter(p => (p.name || '').toLowerCase().includes(query));
    }

    if (items.length === 0) {
        listContainer.innerHTML = isLoadingProducts
            ? '<p style="text-align:center; padding: 2rem; color:#777;">Loading products...</p>'
            : '<p style="text-align:center; padding: 2rem; color:#777;">No products found.</p>';
        return;
    }

    listContainer.innerHTML = items.map(item => {
        const imgHtml = item.image
            ? `<img src="${item.image}" alt="${item.name}" onerror="this.parentElement.innerHTML='<div class=\\'no-image\\'>No Image</div>'">`
            : `<div class="no-image">No Image</div>`;
        const disc = Number(item.discount_percent) || 0;
        const stockQty = Number(item.qty) || 0;
        return `
            <div class="admin-list-item">
                <div class="admin-item-image">${imgHtml}</div>
                <div class="admin-item-details">
                    <p class="item-id">ID #${item.id}</p>
                    <p style="font-size:0.72rem; color:var(--color-gold); font-weight:700; text-transform:uppercase; margin:0;">${item.category || 'Uncategorized'}</p>
                    <h3 class="item-name">${item.name}</h3>
                    <div class="item-meta">
                        <span style="color:var(--brand-crimson); font-weight:800;">₹${item.price}</span>
                        ${disc > 0 ? `<span style="color:#DC2626; font-weight:800;">-${disc}%</span>` : ''}
                        <span>Stock: ${stockQty}</span>
                        ${stockQty <= 0 ? '<span style="color:#DC2626; font-weight:700;">⚠️ Out of Stock</span>' : ''}
                    </div>
                </div>
                <div class="view-btn-container">
                    <button class="view-btn edit-btn" data-id="${item.id}">EDIT</button>
                    <button class="view-btn delete-btn" data-id="${item.id}">DEL</button>
                </div>
            </div>
        `;
    }).join('');
}

function renderOrders() {
    const listContainer = document.getElementById('admin-list');
    const query = (document.getElementById('order-search-input')?.value || '').trim().toLowerCase();

    let items = [...orders];
    if (currentOrderFilter === 'pending-payment') {
        items = items.filter(o => o.payment_status !== 'success');
    } else if (currentOrderFilter !== 'all') {
        items = items.filter(o => o.status === currentOrderFilter);
    }

    if (query) {
        items = items.filter(o =>
            String(o.id).toLowerCase().includes(query) ||
            String(o.name || '').toLowerCase().includes(query)
        );
    }

    if (items.length === 0) {
        listContainer.innerHTML = isLoadingOrders
            ? '<p style="text-align:center; padding: 2rem; color:#777;">Loading orders...</p>'
            : '<p style="text-align:center; padding: 2rem; color:#777;">No orders found.</p>';
        return;
    }

    listContainer.innerHTML = items.map(o => {
        const totalItems = (o.items || []).reduce((s, i) => s + (Number(i.qty) || 1), 0);
        const dateStr = o.created_at ? new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'N/A';
        const isPaid = o.payment_status === 'success';
        return `
            <div class="admin-list-item">
                <div class="admin-item-details">
                    <div style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
                        <span class="item-id">${o.id}</span>
                        <span style="font-size:0.72rem; color:#777;">${dateStr}</span>
                        <span class="status-badge status-${o.status || 'new'}">${o.status || 'new'}</span>
                        <span class="status-badge" style="background:${isPaid ? '#dcfce7' : '#fef3c7'}; color:${isPaid ? '#15803d' : '#a16207'};">
                            ${isPaid ? '💳 PAID' : '⏳ PENDING'}
                        </span>
                        ${o.courier ? `<span class="status-badge" style="background:#f3e8ff; color:#6b21a8;">🚚 ${o.courier}</span>` : ''}
                    </div>
                    <h3 class="item-name">${o.name || 'Guest'} ${o.phone ? `· ${o.phone}` : ''}</h3>
                    <div class="item-meta">
                        <span>Items: ${totalItems}</span>
                        <span>Total: ₹${o.total || 0}</span>
                    </div>
                </div>
                <div class="view-btn-container">
                    ${o.phone ? `<a href="tel:${o.phone}" class="view-btn call-btn">📞 Call</a>` : ''}
                    <button class="view-btn view-order-btn" data-id="${o.id}">👁️ View Details</button>
                </div>
            </div>
        `;
    }).join('');
}

function renderDiscountRules() {
    const tbody = document.getElementById('discount-rules-tbody');
    if (discountRules.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:1.5rem; color:#777;">No discount rules configured.</td></tr>';
        return;
    }
    tbody.innerHTML = discountRules.map(rule => {
        const cond = `${rule.operator || '>='} ₹${rule.min_amount || 0}${rule.max_amount ? ` to ₹${rule.max_amount}` : ''}`;
        const valText = rule.discount_type === 'free_delivery'
            ? 'Free Delivery'
            : (rule.discount_type === 'percent' ? `${rule.discount_value}%` : `₹${rule.discount_value}`);
        return `
            <tr>
                <td><strong>${rule.name}</strong></td>
                <td>${rule.category === 'all' ? 'All Categories' : rule.category}</td>
                <td>${cond}</td>
                <td>${rule.discount_type}</td>
                <td>${valText}</td>
                <td>
                    <span class="status-badge" style="background:${rule.enabled ? '#dcfce7' : '#f3f4f6'}; color:${rule.enabled ? '#15803d' : '#6b7280'};">
                        ${rule.enabled ? 'ACTIVE' : 'DISABLED'}
                    </span>
                </td>
                <td>
                    <div style="display:flex; gap:0.35rem; flex-wrap:wrap;">
                        <button class="view-btn" data-action="toggle-discount" data-id="${rule.id}" style="background:var(--brand-gold-soft); color:var(--brand-crimson); border:1px solid var(--brand-gold-border);">${rule.enabled ? 'Disable' : 'Enable'}</button>
                        <button class="view-btn edit-btn" data-action="edit-discount" data-id="${rule.id}">Edit</button>
                        <button class="view-btn delete-btn" data-action="delete-discount" data-id="${rule.id}">Delete</button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function renderCustomers() {
    const total = customers.length;
    const websiteCount = customers.filter(c => c.source === 'website').length;
    const offlineCount = customers.filter(c => c.source === 'offline').length;

    document.getElementById('promo-summary-badges').innerHTML = `
        <span class="status-badge" style="background:var(--brand-surface-subtle); color:var(--brand-ink);">Total: ${total}</span>
        <span class="status-badge" style="background:#e0f2fe; color:#0369a1;">Website: ${websiteCount}</span>
        <span class="status-badge" style="background:#fef3c7; color:#92400e;">Offline: ${offlineCount}</span>
    `;

    const query = (document.getElementById('promo-customer-search')?.value || '').trim().toLowerCase();
    let list = [...customers];
    if (currentPromoFilter !== 'all') {
        list = list.filter(c => c.source === currentPromoFilter);
    }
    if (query) {
        list = list.filter(c =>
            (c.name || '').toLowerCase().includes(query) ||
            (c.phone || '').toLowerCase().includes(query)
        );
    }

    const tbody = document.getElementById('promo-customers-tbody');
    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:1.5rem; color:#777;">No customers found.</td></tr>';
        return;
    }

    tbody.innerHTML = list.map((c, idx) => `
        <tr>
            <td>${idx + 1}</td>
            <td><strong>${c.name}</strong></td>
            <td>${c.phone}</td>
            <td><span class="status-badge" style="background:${c.source === 'website' ? '#e0f2fe' : '#fef3c7'}; color:${c.source === 'website' ? '#0369a1' : '#92400e'};">${c.source}</span></td>
            <td>${c.details || '-'}</td>
            <td>
                <div style="display:flex; gap:0.35rem;">
                    <a href="tel:${c.phone}" class="view-btn call-btn">📞 Call</a>
                    ${!String(c.id).startsWith('ORDCUST-') ? `<button class="view-btn delete-btn" data-action="delete-customer" data-id="${c.id}">Del</button>` : ''}
                </div>
            </td>
        </tr>
    `).join('');
}

function populateSettingsUI() {
    // Bulk Price category select
    const cats = getAllCategoryNames();
    const bulkSel = document.getElementById('bulk-price-category');
    bulkSel.innerHTML = `<option value="all">All Categories (${products.length})</option>` +
        cats.map(c => `<option value="${c}">${c} (${products.filter(p => p.category === c).length})</option>`).join('');
    updateBulkPriceImpact();

    // Category Visibility
    renderCategoryVisibilityList();

    // Order Rules
    const rules = siteSettings.order_rules || {};
    document.getElementById('setting-min-order-qty').value = rules.minOrderQty ?? 1;
    document.getElementById('setting-delivery-mode').value = rules.deliveryChargeMode || 'flat';
    document.getElementById('setting-delivery-charge').value =
        (rules.deliveryChargeMode === 'per_item' ? rules.deliveryChargePerItem : rules.deliveryChargeFlat) ?? 0;
    document.getElementById('setting-free-delivery-enabled').checked = Boolean(rules.freeDeliveryEnabled);
    document.getElementById('setting-free-start').value = rules.freeDeliveryStart || '';
    document.getElementById('setting-free-end').value = rules.freeDeliveryEnd || '';

    // Hero Video
    document.getElementById('setting-hero-youtube').value = siteSettings.hero_video?.youtubeUrl || '';

    // Tutorials
    renderTutorialsAdminList();
}

function updateBulkPriceImpact() {
    const cat = document.getElementById('bulk-price-category')?.value || 'all';
    const action = document.getElementById('bulk-price-action')?.value || 'increase';
    const type = document.getElementById('bulk-price-type')?.value || 'percent';
    const val = Number(document.getElementById('bulk-price-value')?.value) || 0;
    const count = cat === 'all' ? products.length : products.filter(p => p.category === cat).length;
    const el = document.getElementById('bulk-price-impact');
    if (!el) return;
    if (val <= 0) {
        el.textContent = `Impact: ${count} product(s) selected. Enter an adjustment value to preview.`;
    } else {
        const sign = action === 'decrease' ? '-' : '+';
        const unit = type === 'percent' ? '%' : '₹';
        el.textContent = `Impact: Will update ${count} product(s) by ${sign}${val}${unit}.`;
    }
}

function renderCategoryVisibilityList() {
    const cats = getAllCategoryNames();
    const hidden = new Set(siteSettings.category_visibility?.hiddenCategories || []);
    const search = (document.getElementById('cat-vis-search')?.value || '').trim().toLowerCase();
    const visibleCount = cats.filter(c => !hidden.has(c)).length;

    document.getElementById('cat-vis-counters').textContent =
        `Visible: ${visibleCount} · Hidden: ${cats.length - visibleCount} · Total: ${cats.length}`;

    const filtered = cats.filter(c => c.toLowerCase().includes(search));
    document.getElementById('cat-vis-list').innerHTML = filtered.map(c => {
        const isVisible = !hidden.has(c);
        return `
            <div class="switch-row">
                <span style="font-weight:600; font-size:0.88rem; color:var(--brand-ink);">${c}</span>
                <label style="display:flex; align-items:center; gap:0.45rem; cursor:pointer; font-size:0.8rem;">
                    <input type="checkbox" class="cat-vis-toggle" data-category="${c}" ${isVisible ? 'checked' : ''}>
                    <span>${isVisible ? 'Visible' : 'Hidden'}</span>
                </label>
            </div>
        `;
    }).join('');
}

function renderTutorialsAdminList() {
    const el = document.getElementById('tutorials-admin-list');
    if (tutorials.length === 0) {
        el.innerHTML = '<p style="font-size:0.84rem; color:#777; margin:0;">No tutorial chapters yet.</p>';
        return;
    }
    el.innerHTML = tutorials.map((tut, i) => `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; padding:0.65rem; border:1px solid #eee; border-radius:8px; margin-bottom:0.5rem;">
            <div>
                <div style="font-weight:700; font-size:0.88rem; color:var(--brand-ink);">${i + 1}. ${tut.title}</div>
                <div style="font-size:0.75rem; color:var(--color-gold);">Order: ${tut.display_order || 0} · ${tut.youtube_url}</div>
            </div>
            <button class="view-btn delete-btn" data-action="delete-tutorial" data-id="${tut.id}">🗑️ Delete</button>
        </div>
    `).join('');
}

// --- PRODUCT MODAL & VARIANTS ---
function compressImage(file, maxWidth = 800, quality = 0.72) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (e) => {
            const img = new Image();
            img.src = e.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let w = img.width;
                let h = img.height;
                if (w > maxWidth) {
                    h = (h * maxWidth) / w;
                    w = maxWidth;
                }
                canvas.width = w;
                canvas.height = h;
                canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.onerror = reject;
        };
        reader.onerror = reject;
    });
}

function syncSaveButtonUploadState() {
    const saveBtn = document.querySelector('#product-form button[type="submit"]');
    if (!saveBtn) return;
    if (pendingMediaUploads > 0) {
        saveBtn.disabled = true;
        saveBtn.textContent = 'UPLOADING TO R2...';
    } else {
        saveBtn.disabled = false;
        saveBtn.textContent = 'SAVE PRODUCT';
    }
}

async function uploadMediaToR2(dataUrl, mimeType, fileName) {
    const res = await fetch('/api/products/upload', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
            image: dataUrl,
            mimeType: mimeType || 'image/jpeg',
            fileName: fileName || ''
        })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success || !data.url) {
        throw new Error(data.error || 'Failed to upload to Cloudflare R2');
    }
    return data.url;
}

function renderProductImages() {
    const container = document.getElementById('product-image-previews');
    const uploadingPlaceholder = pendingMediaUploads > 0
        ? `<div style="width:56px; height:56px; border-radius:6px; border:1px dashed var(--brand-gold-border); background:var(--brand-cream); display:flex; align-items:center; justify-content:center; font-size:0.65rem; font-weight:700; color:var(--brand-crimson); text-align:center; padding:2px;">R2...</div>`
        : '';
    container.innerHTML = currentProductImages.map((src, idx) => `
        <div style="position:relative; width:56px; height:56px; border-radius:6px; overflow:hidden; border:1px solid #ddd;">
            <img src="${src}" style="width:100%; height:100%; object-fit:cover;">
            <button type="button" data-remove-pimg="${idx}" style="position:absolute; top:2px; right:2px; background:rgba(0,0,0,0.65); color:white; border:none; border-radius:50%; width:18px; height:18px; font-size:11px; cursor:pointer;">&times;</button>
        </div>
    `).join('') + uploadingPlaceholder;
}

function renderProductVideos() {
    const container = document.getElementById('product-video-preview');
    container.innerHTML = currentProductVideos.map((src, idx) => `
        <div style="display:flex; align-items:center; gap:0.6rem; background:#F9F7F4; padding:0.45rem; border-radius:8px; margin-bottom:0.35rem;">
            <video src="${src}" style="width:52px; height:52px; object-fit:cover; border-radius:6px; background:#000;" muted></video>
            <span style="flex:1; font-size:0.78rem; font-weight:600; color:var(--brand-ink);">Video #${idx + 1}</span>
            <button type="button" data-remove-pvid="${idx}" class="view-btn delete-btn" style="padding:0.25rem 0.5rem; font-size:0.7rem;">Remove</button>
        </div>
    `).join('');
}

function renderVariantBlocks() {
    const container = document.getElementById('variants-container');
    container.innerHTML = currentVariants.map((v, idx) => `
        <div style="background:#F9F7F4; border:1px solid #EAE3DA; border-radius:8px; padding:0.65rem; margin-bottom:0.5rem;">
            <div style="display:flex; gap:0.4rem; align-items:center; flex-wrap:wrap;">
                <input type="text" data-vfield="colorName" data-vidx="${idx}" value="${v.colorName || ''}" placeholder="Color Name" class="modern-input" style="flex:2; min-width:110px; margin:0; padding:0.45rem;">
                <input type="color" data-vfield="colorHex" data-vidx="${idx}" value="${v.colorHex || '#cccccc'}" style="width:38px; height:34px; border:none; background:none; cursor:pointer;">
                <input type="number" data-vfield="qty" data-vidx="${idx}" value="${v.qty ?? 1}" min="0" placeholder="Qty" class="modern-input" style="width:70px; margin:0; padding:0.45rem;">
                <button type="button" data-remove-variant="${idx}" class="view-btn delete-btn" style="padding:0.4rem 0.55rem;">&times;</button>
            </div>
        </div>
    `).join('');
}

async function openProductModal(id = null) {
    const modal = document.getElementById('product-modal');
    const form = document.getElementById('product-form');
    const subSelect = document.getElementById('product-subcategory');
    const catSelect = document.getElementById('product-category');

    // Ensure dynamic categories exist in select
    const cats = getAllCategoryNames();
    catSelect.innerHTML = '<option value="" disabled selected>Select Category</option>' +
        cats.map(c => `<option value="${c}">${c}</option>`).join('');

    editingId = id;
    if (id) {
        const summaryProduct = products.find(item => String(item.id) === String(id));
        if (!summaryProduct) return;

        let p = summaryProduct;
        try {
            const fullProduct = await fetchJsonSafe(`/api/products/${encodeURIComponent(id)}`, {
                headers: { 'Cache-Control': 'no-cache' }
            });
            if (fullProduct && fullProduct.id) p = fullProduct;
        } catch (err) {
            console.warn('Could not load full product details, falling back to summary:', err);
        }

        document.getElementById('modal-title').textContent = 'EDIT PRODUCT';
        document.getElementById('product-name').value = p.name || '';
        document.getElementById('product-desc').value = p.description || '';
        document.getElementById('product-price').value = p.price ?? '';
        document.getElementById('product-discount').value = p.discount_percent ?? 0;
        document.getElementById('product-qty').value = p.qty ?? 0;
        document.getElementById('product-index').value = p.display_index ?? 999;
        catSelect.value = p.category || '';
        catSelect.dispatchEvent(new Event('change'));
        if (p.subcategory) subSelect.value = p.subcategory;

        currentVariants = Array.isArray(p.colors) ? JSON.parse(JSON.stringify(p.colors)) : [];
        currentProductImages = Array.isArray(p.images) && p.images.length ? [...p.images] : (p.image ? [p.image] : []);
        currentProductVideos = Array.isArray(p.videos) ? [...p.videos] : [];
    } else {
        document.getElementById('modal-title').textContent = 'ADD PRODUCT';
        form.reset();
        document.getElementById('product-discount').value = 0;
        document.getElementById('product-qty').value = 0;
        document.getElementById('product-index').value = 999;
        subSelect.style.display = 'none';
        const subLabel = document.getElementById('product-subcategory-label');
        if (subLabel) subLabel.style.display = 'none';
        currentVariants = [];
        currentProductImages = [];
        currentProductVideos = [];
    }

    renderProductImages();
    renderProductVideos();
    renderVariantBlocks();
    modal.style.display = 'flex';
    modal.classList.add('active');
}

function closeProductModal() {
    const modal = document.getElementById('product-modal');
    modal.style.display = 'none';
    modal.classList.remove('active');
    editingId = null;
}

async function saveProduct(e) {
    e.preventDefault();
    if (pendingMediaUploads > 0) {
        toast('Please wait for image upload to Cloudflare R2 to finish', 'info');
        return;
    }
    const saveBtn = document.querySelector('#product-form button[type="submit"]');
    saveBtn.disabled = true;
    saveBtn.textContent = 'SAVING...';

    try {
        const name = document.getElementById('product-name').value.trim();
        const description = document.getElementById('product-desc').value;
        const price = parseFloat(document.getElementById('product-price').value) || 0;
        const discount_percent = parseFloat(document.getElementById('product-discount').value) || 0;
        const category = document.getElementById('product-category').value;
        const subcategory = document.getElementById('product-subcategory').value || '';
        const display_index = parseInt(document.getElementById('product-index').value, 10) || 999;
        const directQty = parseInt(document.getElementById('product-qty').value, 10) || 0;

        const variantsTotalQty = currentVariants.reduce((sum, v) => sum + (Number(v.qty) || 0), 0);
        const qty = currentVariants.length > 0 ? variantsTotalQty : directQty;
        const image = currentProductImages[0] || '';

        const payload = {
            name,
            description,
            price,
            discount_percent,
            category,
            subcategory,
            colors: currentVariants,
            qty,
            image,
            images: currentProductImages,
            videos: currentProductVideos,
            display_index
        };

        const url = editingId ? `/api/products/${editingId}` : '/api/products';
        const method = editingId ? 'PUT' : 'POST';
        const res = await fetch(url, {
            method,
            headers: getAuthHeaders(),
            body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error('Failed to save product');

        closeProductModal();
        toast('Product Saved Successfully!', 'success');
        await fetchProductsPaginated();
    } catch (err) {
        toast(err.message || 'Error saving product', 'error');
    } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'SAVE PRODUCT';
    }
}

// --- ORDER MODAL ---
function openOrderModal(id) {
    const o = orders.find(item => String(item.id) === String(id));
    if (!o) return;
    editingId = id;
    const modal = document.getElementById('order-modal');
    modal.style.display = 'flex';
    modal.classList.add('active');

    document.getElementById('view-order-id').textContent = o.id;
    const statusEl = document.getElementById('view-order-status');
    statusEl.textContent = (o.status || 'new').toUpperCase();
    statusEl.className = `status-badge status-${o.status || 'new'}`;

    const d = o.created_at ? new Date(o.created_at) : new Date();
    document.getElementById('view-order-date').textContent = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    document.getElementById('view-order-total').textContent = `₹${o.total || 0}`;
    document.getElementById('view-transaction-id').textContent = o.transaction_id || o.razorpay_payment_id || 'Pending / COD';
    document.getElementById('view-customer-name').textContent = o.name || 'Guest';
    document.getElementById('view-customer-phone').textContent = o.phone || 'N/A';
    document.getElementById('view-customer-location').textContent = [o.address, o.city, o.zip].filter(Boolean).join(', ') || 'N/A';

    document.getElementById('view-order-items').innerHTML = (o.items || []).map(item => `
        <div style="display:flex; justify-content:space-between; padding:0.55rem 0.75rem; border-bottom:1px solid #F0EDE8; font-size:0.83rem;">
            <div>
                <strong>${item.name}</strong>${item.color?.name ? ` (${item.color.name})` : ''}
                <div style="font-size:0.74rem; color:#777;">Qty: ${item.qty}</div>
            </div>
            <strong>₹${(Number(item.price) || 0) * (Number(item.qty) || 1)}</strong>
        </div>
    `).join('');

    document.getElementById('modal-status-select').value = o.status || 'new';
    document.getElementById('modal-courier-select').value = o.courier || '';
    document.getElementById('modal-tracking-id').value = o.tracking_id || '';
}

function closeOrderModal() {
    const modal = document.getElementById('order-modal');
    modal.style.display = 'none';
    modal.classList.remove('active');
    editingId = null;
}

// --- DISCOUNT MODAL ---
function openDiscountModal(id = null) {
    const modal = document.getElementById('discount-modal');
    const catSelect = document.getElementById('discount-category');
    const cats = getAllCategoryNames();
    catSelect.innerHTML = '<option value="all">All Categories (Entire Cart)</option>' +
        cats.map(c => `<option value="${c}">${c}</option>`).join('');

    editingDiscountId = id;
    if (id) {
        const rule = discountRules.find(r => String(r.id) === String(id));
        if (!rule) return;
        document.getElementById('discount-modal-title').textContent = 'EDIT DISCOUNT RULE';
        document.getElementById('discount-name').value = rule.name || '';
        catSelect.value = rule.category || 'all';
        document.getElementById('discount-amount1').value = rule.min_amount ?? 0;
        document.getElementById('discount-operator').value = rule.operator || '>=';
        document.getElementById('discount-amount2').value = rule.max_amount ?? '';
        document.getElementById('discount-type').value = rule.discount_type || 'percent';
        document.getElementById('discount-value').value = rule.discount_value ?? 0;
        document.getElementById('discount-enabled').checked = Boolean(rule.enabled);
    } else {
        document.getElementById('discount-modal-title').textContent = 'ADD DISCOUNT RULE';
        document.getElementById('discount-form').reset();
        document.getElementById('discount-enabled').checked = true;
    }

    modal.style.display = 'flex';
    modal.classList.add('active');
}

function closeDiscountModal() {
    const modal = document.getElementById('discount-modal');
    modal.style.display = 'none';
    modal.classList.remove('active');
    editingDiscountId = null;
}

// --- CONFIRM HELPER ---
function showConfirm(msg, onConfirm) {
    const modal = document.getElementById('confirm-modal');
    document.getElementById('confirm-msg').textContent = msg;
    const yesBtn = document.getElementById('confirm-yes');
    const cancelBtn = document.getElementById('confirm-cancel');
    const newYes = yesBtn.cloneNode(true);
    const newCancel = cancelBtn.cloneNode(true);
    yesBtn.parentNode.replaceChild(newYes, yesBtn);
    cancelBtn.parentNode.replaceChild(newCancel, cancelBtn);

    modal.classList.add('active');
    const close = () => modal.classList.remove('active');
    newYes.addEventListener('click', async () => { await onConfirm(); close(); });
    newCancel.addEventListener('click', close);
}

// --- LISTENERS ---
function setupListeners() {
    // Sidebar
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('overlay');
    const closeSidebar = () => { sidebar?.classList.remove('active'); overlay?.classList.remove('active'); };
    document.getElementById('menu-btn')?.addEventListener('click', () => { sidebar?.classList.add('active'); overlay?.classList.add('active'); });
    document.getElementById('close-sidebar')?.addEventListener('click', closeSidebar);
    overlay?.addEventListener('click', closeSidebar);

    // Light dismiss + Escape key for modals & sidebar
    const bindModalDismiss = (modalId, closeFn) => {
        const modal = document.getElementById(modalId);
        if (!modal) return;
        let pressedOutside = false;
        modal.addEventListener('pointerdown', (e) => {
            pressedOutside = e.target === modal;
        });
        modal.addEventListener('pointerup', (e) => {
            if (pressedOutside && e.target === modal) closeFn();
            pressedOutside = false;
        });
    };
    bindModalDismiss('product-modal', closeProductModal);
    bindModalDismiss('order-modal', closeOrderModal);
    bindModalDismiss('discount-modal', closeDiscountModal);

    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if (document.getElementById('confirm-modal')?.classList.contains('active')) {
            document.getElementById('confirm-modal')?.classList.remove('active');
            return;
        }
        if (document.getElementById('product-modal')?.classList.contains('active')) {
            closeProductModal();
            return;
        }
        if (document.getElementById('order-modal')?.classList.contains('active')) {
            closeOrderModal();
            return;
        }
        if (document.getElementById('discount-modal')?.classList.contains('active')) {
            closeDiscountModal();
            return;
        }
        if (sidebar?.classList.contains('active')) {
            closeSidebar();
        }
    });

    // Logout
    document.getElementById('admin-logout-btn')?.addEventListener('click', () => {
        sessionStorage.removeItem('adminToken');
        document.getElementById('auth-modal')?.classList.add('active');
    });

    // Auth Modal submit
    document.getElementById('auth-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const password = document.getElementById('auth-pass').value;
        const errEl = document.getElementById('auth-error');
        errEl.textContent = '';
        try {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                sessionStorage.setItem('adminToken', data.token);
                document.getElementById('auth-modal')?.classList.remove('active');
                document.getElementById('auth-pass').value = '';
                toast('Unlocked Admin Access', 'success');
            } else {
                errEl.textContent = data.error || 'Invalid passcode';
            }
        } catch {
            errEl.textContent = 'Login error';
        }
    });

    // Main Tabs
    ['products', 'orders', 'discounts', 'promotions', 'settings'].forEach(tab => {
        document.getElementById(`btn-${tab}`)?.addEventListener('click', () => switchView(tab));
    });

    // Product Toolbar & Filters
    document.getElementById('add-product-btn')?.addEventListener('click', () => openProductModal());
    document.getElementById('fab-add-product')?.addEventListener('click', () => openProductModal());
    document.getElementById('toggle-product-filters-btn')?.addEventListener('click', () => {
        const pf = document.getElementById('product-filters');
        pf.style.display = pf.style.display === 'none' ? 'flex' : 'none';
    });
    document.getElementById('product-search-input')?.addEventListener('input', renderProducts);
    document.getElementById('product-category-chips')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.filter-chip');
        if (!btn) return;
        currentProductFilter = btn.dataset.filter;
        renderProducts();
    });

    // Order Filters
    document.getElementById('order-search-input')?.addEventListener('input', renderOrders);
    document.getElementById('order-filters')?.addEventListener('click', (e) => {
        const btn = e.target.closest('.filter-chip');
        if (!btn) return;
        currentOrderFilter = btn.dataset.filter;
        document.querySelectorAll('#order-filters .filter-chip').forEach(b => b.classList.toggle('active', b.dataset.filter === currentOrderFilter));
        renderOrders();
    });

    document.getElementById('delete-completed-btn')?.addEventListener('click', () => {
        const count = orders.filter(o => o.status === 'completed').length;
        if (!count) return toast('No completed orders to delete.', 'info');
        showConfirm(`Delete ${count} completed order(s)?`, async () => {
            const res = await fetch('/api/orders/completed', { method: 'DELETE', headers: getAuthHeaders() });
            if (res.ok) {
                toast('Completed orders deleted', 'success');
                await fetchOrders();
            }
        });
    });

    document.getElementById('sidebar-reset-products-btn')?.addEventListener('click', () => {
        showConfirm('WARNING: Delete ALL products from database?', async () => {
            const res = await fetch('/api/products', { method: 'DELETE', headers: getAuthHeaders() });
            if (res.ok) {
                closeSidebar();
                toast('All products reset', 'success');
                await fetchProductsPaginated();
            }
        });
    });

    // List Delegation (Products & Orders)
    document.getElementById('admin-list')?.addEventListener('click', (e) => {
        const editBtn = e.target.closest('.edit-btn');
        const delBtn = e.target.closest('.delete-btn');
        const viewOrderBtn = e.target.closest('.view-order-btn');

        if (editBtn) openProductModal(editBtn.dataset.id);
        else if (delBtn) {
            const id = delBtn.dataset.id;
            showConfirm('Delete this product?', async () => {
                const res = await fetch(`/api/products/${id}`, { method: 'DELETE', headers: getAuthHeaders() });
                if (res.ok) { toast('Product deleted'); await fetchProductsPaginated(); }
            });
        } else if (viewOrderBtn) openOrderModal(viewOrderBtn.dataset.id);
    });

    // Product Modal Listeners
    document.getElementById('close-modal')?.addEventListener('click', closeProductModal);
    document.getElementById('product-form')?.addEventListener('submit', saveProduct);
    document.getElementById('product-category')?.addEventListener('change', (e) => {
        const subSelect = document.getElementById('product-subcategory');
        const subLabel = document.getElementById('product-subcategory-label');
        const subs = CATEGORY_MAP[e.target.value] || [];
        if (subs.length) {
            subSelect.style.display = 'block';
            if (subLabel) subLabel.style.display = 'block';
            subSelect.innerHTML = '<option value="" disabled selected>Select Subcategory</option>' +
                subs.map(s => `<option value="${s}">${s}</option>`).join('');
        } else {
            subSelect.style.display = 'none';
            if (subLabel) subLabel.style.display = 'none';
        }
    });

    document.getElementById('take-photo-btn')?.addEventListener('click', () => document.getElementById('camera-input')?.click());
    const handleImageFiles = async (files) => {
        const imageFiles = files.filter(f => f && f.type && f.type.startsWith('image/'));
        if (imageFiles.length === 0) return;

        for (const f of imageFiles) {
            if (currentProductImages.length >= 3) {
                toast('Maximum 3 images allowed per product', 'info');
                break;
            }
            pendingMediaUploads++;
            syncSaveButtonUploadState();
            renderProductImages();
            try {
                const compressedDataUrl = await compressImage(f);
                const r2Url = await uploadMediaToR2(compressedDataUrl, 'image/jpeg', f.name);
                if (currentProductImages.length < 3) {
                    currentProductImages.push(r2Url);
                    toast('Image uploaded to Cloudflare R2!', 'success');
                }
            } catch (err) {
                console.error('Product R2 upload error:', err);
                toast(err.message || 'Failed to upload image to Cloudflare R2', 'error');
            } finally {
                pendingMediaUploads = Math.max(0, pendingMediaUploads - 1);
                syncSaveButtonUploadState();
                renderProductImages();
            }
        }
    };
    const dropZone = document.getElementById('product-drop-zone');
    if (dropZone) {
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.style.borderColor = 'var(--brand-crimson)';
        });
        dropZone.addEventListener('dragleave', () => {
            dropZone.style.borderColor = 'var(--brand-gold-border)';
        });
        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.style.borderColor = 'var(--brand-gold-border)';
            if (e.dataTransfer?.files?.length) {
                handleImageFiles(Array.from(e.dataTransfer.files));
            }
        });
    }
    document.getElementById('product-images-input')?.addEventListener('change', (e) => { handleImageFiles(Array.from(e.target.files)); e.target.value = ''; });
    document.getElementById('camera-input')?.addEventListener('change', (e) => { handleImageFiles(Array.from(e.target.files)); e.target.value = ''; });
    document.getElementById('product-image-previews')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-remove-pimg]');
        if (!btn) return;
        currentProductImages.splice(Number(btn.dataset.removePimg), 1);
        renderProductImages();
    });

    document.getElementById('product-video-input')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async () => {
            pendingMediaUploads++;
            syncSaveButtonUploadState();
            try {
                toast('Uploading video to Cloudflare R2...', 'info');
                const r2Url = await uploadMediaToR2(reader.result, file.type || 'video/mp4', file.name);
                currentProductVideos = [r2Url];
                renderProductVideos();
                toast('Video uploaded to Cloudflare R2!', 'success');
            } catch (err) {
                console.error('Product video R2 upload error:', err);
                toast(err.message || 'Failed to upload video to Cloudflare R2', 'error');
            } finally {
                pendingMediaUploads = Math.max(0, pendingMediaUploads - 1);
                syncSaveButtonUploadState();
            }
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    });
    document.getElementById('product-video-preview')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-remove-pvid]');
        if (!btn) return;
        currentProductVideos.splice(Number(btn.dataset.removePvid), 1);
        renderProductVideos();
    });

    document.getElementById('btn-add-variant')?.addEventListener('click', () => {
        currentVariants.push({ id: Date.now(), colorName: '', colorHex: '#cccccc', qty: 1, images: [] });
        renderVariantBlocks();
    });
    document.getElementById('variants-container')?.addEventListener('input', (e) => {
        const field = e.target.dataset.vfield;
        const idx = Number(e.target.dataset.vidx);
        if (!field || Number.isNaN(idx) || !currentVariants[idx]) return;
        currentVariants[idx][field] = field === 'qty' ? Number(e.target.value) : e.target.value;
    });
    document.getElementById('variants-container')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-remove-variant]');
        if (!btn) return;
        currentVariants.splice(Number(btn.dataset.removeVariant), 1);
        renderVariantBlocks();
    });

    // Order Modal Listeners
    document.getElementById('close-order-modal')?.addEventListener('click', closeOrderModal);
    document.getElementById('modal-update-status-btn')?.addEventListener('click', async () => {
        if (!editingId) return;
        const status = document.getElementById('modal-status-select').value;
        const courier = document.getElementById('modal-courier-select').value;
        const tracking_id = document.getElementById('modal-tracking-id').value.trim();
        const res = await fetch(`/api/orders/${editingId}`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify({ status, courier, tracking_id })
        });
        if (res.ok) {
            toast('Order updated!', 'success');
            closeOrderModal();
            await fetchOrders();
        } else toast('Failed to update order', 'error');
    });
    document.getElementById('modal-invoice-pdf-btn')?.addEventListener('click', () => {
        const order = orders.find(o => String(o.id) === String(editingId));
        if (!order) return;
        const lang = document.getElementById('modal-invoice-lang')?.value || 'en';
        generateOrderInvoicePdf(order, lang);
    });
    document.getElementById('delete-order-btn')?.addEventListener('click', () => {
        const id = editingId;
        if (!id) return;
        showConfirm('Delete this order?', async () => {
            const res = await fetch(`/api/orders/${id}`, { method: 'DELETE', headers: getAuthHeaders() });
            if (res.ok) {
                closeOrderModal();
                toast('Order deleted', 'success');
                await fetchOrders();
            }
        });
    });

    // Discount Rules Listeners
    document.getElementById('open-discount-modal-btn')?.addEventListener('click', () => openDiscountModal());
    document.getElementById('close-discount-modal')?.addEventListener('click', closeDiscountModal);
    document.getElementById('cancel-discount-btn')?.addEventListener('click', closeDiscountModal);
    document.getElementById('discount-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            name: document.getElementById('discount-name').value.trim(),
            category: document.getElementById('discount-category').value,
            min_amount: Number(document.getElementById('discount-amount1').value) || 0,
            operator: document.getElementById('discount-operator').value,
            max_amount: document.getElementById('discount-amount2').value || null,
            discount_type: document.getElementById('discount-type').value,
            discount_value: Number(document.getElementById('discount-value').value) || 0,
            enabled: document.getElementById('discount-enabled').checked
        };
        const url = editingDiscountId ? `/api/discounts/${editingDiscountId}` : '/api/discounts';
        const method = editingDiscountId ? 'PUT' : 'POST';
        const res = await fetch(url, { method, headers: getAuthHeaders(), body: JSON.stringify(payload) });
        if (res.ok) {
            closeDiscountModal();
            toast('Discount rule saved', 'success');
            await fetchMetadata();
        } else toast('Failed to save discount rule', 'error');
    });
    document.getElementById('discount-rules-tbody')?.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const { action, id } = btn.dataset;
        const rule = discountRules.find(r => String(r.id) === String(id));
        if (action === 'edit-discount') openDiscountModal(id);
        else if (action === 'toggle-discount' && rule) {
            const res = await fetch(`/api/discounts/${id}`, {
                method: 'PUT',
                headers: getAuthHeaders(),
                body: JSON.stringify({ ...rule, enabled: !rule.enabled })
            });
            if (res.ok) { toast('Rule status updated'); await fetchMetadata(); }
        } else if (action === 'delete-discount') {
            showConfirm('Delete this discount rule?', async () => {
                const res = await fetch(`/api/discounts/${id}`, { method: 'DELETE', headers: getAuthHeaders() });
                if (res.ok) { toast('Rule deleted'); await fetchMetadata(); }
            });
        }
    });

    // Promotions & Customers Listeners
    document.getElementById('promo-add-customer-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('promo-customer-name').value.trim();
        const phone = document.getElementById('promo-customer-phone').value.trim();
        const res = await fetch('/api/customers', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ name, phone, source: 'offline', details: 'Offline Store Customer' })
        });
        if (res.ok) {
            e.target.reset();
            toast('Customer added to directory');
            await fetchMetadata();
        }
    });
    document.getElementById('promotions-section')?.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-type="promo"]');
        if (chip) {
            currentPromoFilter = chip.dataset.filter;
            document.querySelectorAll('[data-type="promo"]').forEach(b => b.classList.toggle('active', b.dataset.filter === currentPromoFilter));
            renderCustomers();
        }
        const delBtn = e.target.closest('[data-action="delete-customer"]');
        if (delBtn) {
            showConfirm('Remove this customer from directory?', async () => {
                const res = await fetch(`/api/customers/${delBtn.dataset.id}`, { method: 'DELETE', headers: getAuthHeaders() });
                if (res.ok) { toast('Customer removed'); await fetchMetadata(); }
            });
        }
    });
    document.getElementById('promo-customer-search')?.addEventListener('input', renderCustomers);
    document.getElementById('promo-copy-numbers-btn')?.addEventListener('click', async () => {
        const nums = customers.map(c => c.phone).filter(Boolean).join(', ');
        await navigator.clipboard.writeText(nums);
        toast(`Copied ${customers.length} phone numbers!`);
    });
    document.getElementById('promo-export-csv-btn')?.addEventListener('click', () => {
        const rows = [['Name', 'Phone', 'Source', 'Details'], ...customers.map(c => [c.name, c.phone, c.source, c.details || ''])];
        const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'indrita_customers.csv';
        a.click();
    });

    // Settings Listeners
    document.getElementById('generate-sales-report-btn')?.addEventListener('click', () => {
        generateSalesReportPdf(
            orders,
            document.getElementById('report-start-date').value,
            document.getElementById('report-end-date').value
        );
    });
    document.getElementById('download-pricelist-pdf-btn')?.addEventListener('click', () => {
        generateProductPriceListPdf(products, document.getElementById('pricelist-lang-select').value);
    });

    ['bulk-price-category', 'bulk-price-action', 'bulk-price-type', 'bulk-price-value'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', updateBulkPriceImpact);
        document.getElementById(id)?.addEventListener('change', updateBulkPriceImpact);
    });
    document.getElementById('apply-bulk-price-btn')?.addEventListener('click', () => {
        const payload = {
            category: document.getElementById('bulk-price-category').value,
            action: document.getElementById('bulk-price-action').value,
            type: document.getElementById('bulk-price-type').value,
            value: Number(document.getElementById('bulk-price-value').value) || 0,
            roundToWhole: document.getElementById('bulk-price-round').checked
        };
        if (payload.value <= 0) return toast('Enter a valid adjustment value', 'error');
        showConfirm('Apply bulk price update to selected products?', async () => {
            const res = await fetch('/api/products/bulk-price', { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(payload) });
            const data = await res.json();
            if (res.ok) {
                toast(`Updated ${data.updatedCount} product price(s)!`);
                await fetchProductsPaginated();
            } else toast(data.error || 'Bulk update failed', 'error');
        });
    });

    document.getElementById('cat-vis-search')?.addEventListener('input', renderCategoryVisibilityList);
    const saveCategoryVisibility = async (hiddenCategories) => {
        siteSettings.category_visibility = { hiddenCategories };
        await fetch('/api/settings/category_visibility', {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify({ hiddenCategories })
        });
        renderCategoryVisibilityList();
        toast('Category visibility updated');
    };
    document.getElementById('cat-vis-list')?.addEventListener('change', (e) => {
        const cb = e.target.closest('.cat-vis-toggle');
        if (!cb) return;
        const hidden = new Set(siteSettings.category_visibility?.hiddenCategories || []);
        if (cb.checked) hidden.delete(cb.dataset.category);
        else hidden.add(cb.dataset.category);
        saveCategoryVisibility(Array.from(hidden));
    });
    document.getElementById('cat-vis-show-all')?.addEventListener('click', () => saveCategoryVisibility([]));
    document.getElementById('cat-vis-hide-all')?.addEventListener('click', () => saveCategoryVisibility(getAllCategoryNames()));

    document.getElementById('save-order-settings-btn')?.addEventListener('click', async () => {
        const mode = document.getElementById('setting-delivery-mode').value;
        const charge = Number(document.getElementById('setting-delivery-charge').value) || 0;
        const payload = {
            minOrderQty: Math.max(1, parseInt(document.getElementById('setting-min-order-qty').value, 10) || 1),
            deliveryChargeMode: mode,
            deliveryChargeFlat: mode === 'flat' ? charge : 0,
            deliveryChargePerItem: mode === 'per_item' ? charge : 0,
            freeDeliveryEnabled: document.getElementById('setting-free-delivery-enabled').checked,
            freeDeliveryStart: document.getElementById('setting-free-start').value,
            freeDeliveryEnd: document.getElementById('setting-free-end').value
        };
        const res = await fetch('/api/settings/order_rules', { method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify(payload) });
        if (res.ok) {
            siteSettings.order_rules = payload;
            toast('Order rules saved!');
        }
    });

    document.getElementById('save-hero-video-btn')?.addEventListener('click', async () => {
        const youtubeUrl = document.getElementById('setting-hero-youtube').value.trim();
        const res = await fetch('/api/settings/hero_video', {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify({ youtubeUrl })
        });
        if (res.ok) {
            siteSettings.hero_video = { youtubeUrl };
            toast('Hero video setting saved!');
        }
    });

    document.getElementById('add-tutorial-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            title: document.getElementById('tutorial-title').value.trim(),
            youtube_url: document.getElementById('tutorial-url').value.trim(),
            description: document.getElementById('tutorial-desc').value.trim(),
            display_order: parseInt(document.getElementById('tutorial-order').value, 10) || 0
        };
        const res = await fetch('/api/tutorials', { method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(payload) });
        if (res.ok) {
            e.target.reset();
            toast('Tutorial chapter added!');
            await fetchMetadata();
        }
    });
    document.getElementById('tutorials-admin-list')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action="delete-tutorial"]');
        if (!btn) return;
        showConfirm('Delete this tutorial chapter?', async () => {
            const res = await fetch(`/api/tutorials/${btn.dataset.id}`, { method: 'DELETE', headers: getAuthHeaders() });
            if (res.ok) { toast('Tutorial deleted'); await fetchMetadata(); }
        });
    });

    document.getElementById('submit-password-btn')?.addEventListener('click', async () => {
        const oldPassword = document.getElementById('current-password').value;
        const newPassword = document.getElementById('new-password').value;
        const confirmPass = document.getElementById('confirm-new-password').value;
        if (!oldPassword || !newPassword || !confirmPass) return toast('Please fill all password fields', 'error');
        if (newPassword !== confirmPass) return toast('New passwords do not match', 'error');
        const res = await fetch('/api/admin/password', {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify({ oldPassword, newPassword })
        });
        const data = await res.json();
        if (res.ok && data.success) {
            toast('Password updated successfully!');
            document.getElementById('change-password-form').reset();
        } else toast(data.error || 'Failed to update password', 'error');
    });

    // Admin Language selector
    const langSel = document.getElementById('admin-lang-select');
    if (langSel) {
        langSel.value = localStorage.getItem('site_lang') || 'en';
        langSel.addEventListener('change', (e) => {
            localStorage.setItem('site_lang', e.target.value);
            document.getElementById('modal-invoice-lang').value = e.target.value;
            document.getElementById('pricelist-lang-select').value = e.target.value;
            toast(`Language set to ${e.target.options[e.target.selectedIndex].text}`);
        });
    }
}

setupListeners();
fetchAllData();
switchView('products');
