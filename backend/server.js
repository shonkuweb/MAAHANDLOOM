import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import crypto from 'crypto';
import axios from 'axios';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { createBillingRouter } from './billing-routes.js';
import { uploadToR2, normalizeProductMediaToR2, getR2Config } from './billing-r2.js';
import { migrateAllProductImagesToR2 } from './migrate-images-to-r2.js';
import { calculateCheckoutSummary, DEFAULT_SITE_SETTINGS, getEffectivePrice } from './pricing.js';

dotenv.config({ path: path.join(path.dirname(fileURLToPath(import.meta.url)), '../.env') }); // Load .env from root

// --- DATABASE SELECTION ---
let db;
if (process.env.DB_TYPE === 'postgres') {
    console.log('Using PostgreSQL Database');
    const { default: pgDb } = await import('./database.pg.js');
    db = pgDb;
} else {
    console.log('Using SQLite Database');
    const { default: sqliteDb } = await import('./database.js');
    db = sqliteDb;
}
console.log(`[INFO] Server starting with DB_TYPE: ${process.env.DB_TYPE || 'sqlite'}`);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1); // Trust first proxy (Nginx/Docker)
const PORT = process.env.PORT || 3000;

// --- SECURITY MIDDLEWARE ---
app.use(helmet({
    contentSecurityPolicy: false, // Disabled for now to prevent breaking existing inline scripts/styles
}));

// Rate Limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1000, // General API limiter
    standardHeaders: true,
    legacyHeaders: false,
});
app.use('/api', (req, res, next) => {
    // POS Billing system needs high throughput for continuous scanning and catalogue lookups
    if (req.path.startsWith('/billing')) return next();
    return limiter(req, res, next);
});

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20, // Limit login attempts
    message: "Too many login attempts, please try again after 15 minutes"
});
app.use('/api/auth', authLimiter);

// --- JWT SECRET ---
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';

// --- AUTH MIDDLEWARE (Bypassed for now) ---
const requireAuth = (req, res, next) => {
    req.admin = { role: 'admin' };
    next();
};

app.use(cors()); // In production, restrict this to your domain: { origin: 'https://yourdomain.com' }
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));
app.use(bodyParser.json({ limit: '100mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '100mb' }));

// --- STATIC FILES ---
// Static files
app.use(express.static(path.join(__dirname, '../dist')));
if (process.env.NODE_ENV !== 'production') {
    app.use(express.static(path.join(__dirname, '../pages')));
}
app.use('/assets', express.static(path.join(__dirname, '../dist/assets'))); // Explicit for Vite
app.use('/images', express.static(path.join(__dirname, '../public/images')));

app.get('/admin-login', (req, res) => {
    res.redirect('/admin');
});

app.get('/admin', (req, res) => {
    const isProd = process.env.NODE_ENV === 'production';
    const filePath = isProd
        ? path.join(__dirname, '../dist/pages/admin.html')
        : path.join(__dirname, '../pages/admin.html');

    res.sendFile(filePath, (err) => {
        if (err) res.status(404).send('Admin Panel not found. Check build.');
    });
});

// --- BILLING POS ROUTE & API ---
app.use('/api/billing', createBillingRouter(db));

app.get('/billing', (req, res) => {
    const isProd = process.env.NODE_ENV === 'production';
    const filePath = isProd
        ? path.join(__dirname, '../dist/pages/billing.html')
        : path.join(__dirname, '../pages/billing.html');

    res.sendFile(filePath, (err) => {
        if (err) res.status(404).send('Billing POS not found. Check build.');
    });
});

// Token verification endpoint
app.get('/api/auth/verify', (req, res) => {
    res.json({ valid: true, role: 'admin' });
});


// --- PHONEPE V2 CONFIGURATION ---
const PHONEPE_CLIENT_ID = process.env.PHONEPE_CLIENT_ID;
const PHONEPE_CLIENT_SECRET = process.env.PHONEPE_CLIENT_SECRET;
const PHONEPE_CLIENT_VERSION = process.env.PHONEPE_CLIENT_VERSION || 1;
const PHONEPE_ENV = (process.env.PHONEPE_ENV || 'SANDBOX').trim();

// STRICT URL CONSTRUCTION LOGIC
const PHONEPE_BASE_URL = PHONEPE_ENV === 'PRODUCTION'
    ? "https://api.phonepe.com"
    : "https://api-preprod.phonepe.com";

const PHONEPE_API_PATH = PHONEPE_ENV === 'PRODUCTION'
    ? "/apis/pg/checkout/v2"
    : "/apis/pg-sandbox/checkout/v2";


const APP_BE_URL = process.env.APP_BE_URL || `http://localhost:${PORT}`;

// Auth Token Cache
let phonePeAccessToken = null;
let phonePeTokenExpiry = null;

async function getPhonePeToken() {
    if (phonePeAccessToken && phonePeTokenExpiry && Date.now() < phonePeTokenExpiry) {
        return phonePeAccessToken;
    }

    try {
        // STRICT V2 RULE: Send client_id and client_secret in BODY
        const params = new URLSearchParams();
        params.append('grant_type', 'client_credentials');
        params.append('client_id', PHONEPE_CLIENT_ID);
        params.append('client_secret', PHONEPE_CLIENT_SECRET);
        params.append('client_version', PHONEPE_CLIENT_VERSION);

        // V2 OAuth Token Endpoint
        const tokenUrl = PHONEPE_ENV === 'PRODUCTION'
            ? "https://api.phonepe.com/apis/identity-manager/v1/oauth/token"
            : "https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token";


        console.log("----------------------------------------------------");
        console.log(`PHONEPE ENVIRONMENT: ${PHONEPE_ENV}`);
        console.log(`Using Client ID: ${PHONEPE_CLIENT_ID}`);
        console.log(`Using Token URL: ${tokenUrl}`);
        console.log("----------------------------------------------------");
        console.log("Fetching Token from:", tokenUrl);

        const response = await axios.post(tokenUrl, params, {
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            }
        });

        phonePeAccessToken = response.data.access_token;
        phonePeTokenExpiry = Date.now() + (response.data.expires_in - 60) * 1000;
        console.log("Fetched new PhonePe Access Token");
        return phonePeAccessToken;
    } catch (error) {
        console.error("PhonePe Auth Error Details:", JSON.stringify(error.response?.data || {}));
        console.error("PhonePe Auth Error Message:", error.message);
        throw new Error("Failed to get PhonePe Token");
    }
}

// --- DB PROMISE HELPERS ---
const dbAll = (sql, params = []) => new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows || []));
});
const dbGet = (sql, params = []) => new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => err ? reject(err) : resolve(row || null));
});
const dbRun = (sql, params = []) => new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
        if (err) return reject(err);
        resolve({ changes: this?.changes ?? 0 });
    });
});

function safeJsonParse(str, fallback) {
    if (!str || str === 'null') return fallback;
    try { return JSON.parse(str); } catch { return fallback; }
}

async function loadSiteSettings() {
    const rows = await dbAll("SELECT setting_key, setting_value FROM site_settings");
    const merged = {
        order_rules: { ...DEFAULT_SITE_SETTINGS.order_rules },
        hero_video: { ...DEFAULT_SITE_SETTINGS.hero_video },
        category_visibility: { ...DEFAULT_SITE_SETTINGS.category_visibility }
    };
    for (const r of rows) {
        const parsed = safeJsonParse(r.setting_value, null);
        if (parsed && typeof parsed === 'object') {
            merged[r.setting_key] = { ...(merged[r.setting_key] || {}), ...parsed };
        }
    }
    return merged;
}

async function loadDiscountRules() {
    return dbAll("SELECT * FROM discount_rules ORDER BY created_at DESC");
}

async function resolveVerifiedOrderItems(items = [], { checkStock = true } = {}) {
    const verifiedItems = [];
    for (const item of items) {
        const product = await dbGet("SELECT id, name, price, discount_percent, category, qty, colors FROM products WHERE id = ?", [item.id]);
        if (!product) {
            const err = new Error(`Product ${item.id} not found`);
            err.statusCode = 400;
            throw err;
        }
        const parsedColors = safeJsonParse(product.colors, []);
        let stockToCheck = Number(product.qty) || 0;
        if (item.color && parsedColors.length) {
            const variant = parsedColors.find(c => c.colorName === item.color.name);
            if (variant) stockToCheck = Number(variant.qty) || 0;
        }
        if (checkStock && stockToCheck < item.qty) {
            const err = new Error(`Insufficient stock for ${product.name} ${item.color ? '(' + item.color.name + ')' : ''}`);
            err.statusCode = 400;
            throw err;
        }
        const { finalPrice } = getEffectivePrice(product);
        verifiedItems.push({
            id: product.id,
            name: product.name,
            category: product.category || '',
            qty: Number(item.qty) || 1,
            price: finalPrice,
            color: item.color || null
        });
    }
    return verifiedItems;
}

// --- API ENDPOINTS ---

// PRODUCT MEDIA UPLOAD TO CLOUDFLARE R2 (Must run before saving product)
app.post('/api/products/upload', requireAuth, async (req, res) => {
    try {
        const { image, dataUrl, mimeType, fileName, folder } = req.body || {};
        const payload = image || dataUrl;
        if (!payload || typeof payload !== 'string') {
            return res.status(400).json({ error: 'Missing image or media payload' });
        }
        const resolvedMime = mimeType || 'image/jpeg';
        const targetFolder = folder || (resolvedMime.startsWith('video/') ? 'products/videos' : 'products');
        const publicUrl = await uploadToR2(payload, resolvedMime, fileName || '', targetFolder);
        res.json({ success: true, url: publicUrl });
    } catch (err) {
        console.error('Product R2 Upload Error:', err);
        res.status(500).json({ error: 'Failed to upload product media to Cloudflare R2: ' + err.message });
    }
});

app.get('/api/products/r2-status', (req, res) => {
    const cfg = getR2Config();
    res.json({
        status: 'active',
        bucket: cfg.bucketName,
        publicUrl: cfg.publicUrl,
        accountId: cfg.accountId.slice(0, 6) + '...'
    });
});

// PRODUCTS
app.get('/api/products', (req, res) => {
    let limitClause = '';
    const params = [];
    const isSummary = req.query.summary === '1' || req.query.summary === 'true';

    if (req.query.limit) {
        const limit = parseInt(req.query.limit);
        const page = parseInt(req.query.page) || 1;
        const offset = (page - 1) * limit;
        limitClause = ` LIMIT ? OFFSET ?`;
        params.push(limit, offset);
    }

    const columns = isSummary
        ? 'id, name, description, price, discount_percent, category, subcategory, colors, qty, image, display_index, created_at'
        : '*';
    const sql = `SELECT ${columns} FROM products ORDER BY display_index ASC, created_at DESC${limitClause}`;

    db.all(sql, params, (err, rows) => {
        if (err) {
            console.error("Fetch Products Error:", err);
            return res.status(500).json({ error: err.message });
        }

        try {
            const products = rows.map(p => {
                const rawColors = safeJsonParse(p.colors, []);
                return {
                    ...p,
                    discount_percent: Number(p.discount_percent) || 0,
                    images: isSummary ? [] : safeJsonParse(p.images, []),
                    colors: isSummary
                        ? rawColors.map(({ images: _imgs, ...rest }) => rest)
                        : rawColors,
                    videos: isSummary ? [] : safeJsonParse(p.videos, [])
                };
            });
            res.json(products);
        } catch (parseErr) {
            console.error("Product Parse Error:", parseErr);
            res.status(500).json({ error: "Failed to parse product data" });
        }
    });
});

app.get('/api/products/:id', async (req, res) => {
    try {
        const row = await dbGet("SELECT * FROM products WHERE id = ?", [req.params.id]);
        if (!row) return res.status(404).json({ error: 'Product not found' });
        res.json({
            ...row,
            discount_percent: Number(row.discount_percent) || 0,
            images: safeJsonParse(row.images, []),
            colors: safeJsonParse(row.colors, []),
            videos: safeJsonParse(row.videos, [])
        });
    } catch (err) {
        console.error("Fetch Single Product Error:", err);
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/products', requireAuth, async (req, res) => {
    try {
        const { id, name, description, price, discount_percent, category, subcategory, colors, qty, image, images, videos, display_index } = req.body;
        const finalId = id || 'P' + Date.now();
        const normalizedMedia = await normalizeProductMediaToR2(
            { image, images, colors, videos },
            { mirrorExternal: true }
        );
        const imagesStr = JSON.stringify(normalizedMedia.images);
        const colorsStr = JSON.stringify(normalizedMedia.colors);
        const videosStr = JSON.stringify(normalizedMedia.videos);
        const primaryImage = normalizedMedia.image;
        const discountPct = Math.min(99, Math.max(0, Number(discount_percent) || 0));
        const dIndex = parseInt(display_index) || 999;

        const existing = await dbGet("SELECT id FROM products WHERE id = ?", [finalId]);
        if (existing) {
            const sql = `UPDATE products SET name = ?, description = ?, price = ?, discount_percent = ?, category = ?, subcategory = ?, colors = ?, qty = ?, image = ?, images = ?, videos = ?, display_index = ? WHERE id = ?`;
            await dbRun(sql, [name, description, price, discountPct, category, subcategory, colorsStr, qty, primaryImage, imagesStr, videosStr, dIndex, finalId]);
            res.json({ message: 'Product updated', id: finalId, image: primaryImage, images: normalizedMedia.images });
        } else {
            const sql = `INSERT INTO products (id, name, description, price, discount_percent, category, subcategory, colors, qty, image, images, videos, display_index) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
            await dbRun(sql, [finalId, name, description, price, discountPct, category, subcategory, colorsStr, qty, primaryImage, imagesStr, videosStr, dIndex]);
            res.json({ message: 'Product created', id: finalId, image: primaryImage, images: normalizedMedia.images });
        }
    } catch (err) {
        console.error("Save Product Error:", err);
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/products/:id', requireAuth, async (req, res) => {
    try {
        const { name, description, price, discount_percent, category, subcategory, colors, qty, image, images, videos, display_index } = req.body;
        const finalId = req.params.id;
        const normalizedMedia = await normalizeProductMediaToR2(
            { image, images, colors, videos },
            { mirrorExternal: true }
        );
        const imagesStr = JSON.stringify(normalizedMedia.images);
        const colorsStr = JSON.stringify(normalizedMedia.colors);
        const videosStr = JSON.stringify(normalizedMedia.videos);
        const primaryImage = normalizedMedia.image;
        const discountPct = Math.min(99, Math.max(0, Number(discount_percent) || 0));
        const dIndex = parseInt(display_index) || 999;

        const sql = `UPDATE products SET name = ?, description = ?, price = ?, discount_percent = ?, category = ?, subcategory = ?, colors = ?, qty = ?, image = ?, images = ?, videos = ?, display_index = ? WHERE id = ?`;
        await dbRun(sql, [name, description, price, discountPct, category, subcategory, colorsStr, qty, primaryImage, imagesStr, videosStr, dIndex, finalId]);
        res.json({ message: 'Product updated', id: finalId, image: primaryImage, images: normalizedMedia.images });
    } catch (err) {
        console.error("Update Product Error:", err);
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/products/bulk-price', requireAuth, async (req, res) => {
    try {
        const { category = 'all', action = 'increase', type = 'percent', value = 0, roundToWhole = true } = req.body;
        const numVal = Number(value) || 0;
        if (numVal <= 0) {
            return res.status(400).json({ error: 'Adjustment value must be greater than 0' });
        }

        const rows = category === 'all'
            ? await dbAll("SELECT id, price FROM products")
            : await dbAll("SELECT id, price FROM products WHERE category = ?", [category]);

        let updatedCount = 0;
        for (const row of rows) {
            const current = Number(row.price) || 0;
            const delta = type === 'percent' ? (current * numVal) / 100 : numVal;
            let nextPrice = action === 'decrease' ? current - delta : current + delta;
            nextPrice = Math.max(1, roundToWhole ? Math.round(nextPrice) : Math.round(nextPrice * 100) / 100);
            await dbRun("UPDATE products SET price = ? WHERE id = ?", [nextPrice, row.id]);
            updatedCount++;
        }

        res.json({ success: true, updatedCount });
    } catch (err) {
        console.error("Bulk Price Update Error:", err);
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/products', requireAuth, async (req, res) => {
    try {
        await dbRun("DELETE FROM products");
        res.json({ success: true, message: 'All products deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// CHECKOUT PREVIEW (Server-consistent discounts, shipping, min order rules)
app.post('/api/checkout/preview', async (req, res) => {
    try {
        const items = Array.isArray(req.body?.items) ? req.body.items : [];
        const verifiedItems = await resolveVerifiedOrderItems(items, { checkStock: false });
        const [settings, discountRules] = await Promise.all([loadSiteSettings(), loadDiscountRules()]);
        const summary = calculateCheckoutSummary(verifiedItems, discountRules, settings.order_rules);
        res.json({ ...summary, items: verifiedItems });
    } catch (err) {
        res.status(err.statusCode || 500).json({ error: err.message });
    }
});

// PAYMENT & ORDERS (V2)
app.post('/api/payment/create', async (req, res) => {
    const { name, phone, address, city, zip, items } = req.body;

    // 1. Validate Items & Parse Total
    try {
        const verifiedItems = await resolveVerifiedOrderItems(items || [], { checkStock: true });
        const [settings, discountRules] = await Promise.all([loadSiteSettings(), loadDiscountRules()]);
        const summary = calculateCheckoutSummary(verifiedItems, discountRules, settings.order_rules);

        if (!summary.meetsMinOrder) {
            return res.status(400).json({
                error: `Minimum order quantity is ${summary.minOrderQty} item(s). Please add ${summary.minOrderQty - summary.totalQty} more.`
            });
        }

        const calculatedTotal = summary.grandTotal;
        const merchantOrderId = 'ORD-' + Date.now();
        const itemsStr = JSON.stringify(verifiedItems);
        const appliedDiscountsStr = JSON.stringify(summary.appliedDiscounts || []);
        const amountPaise = Math.round(calculatedTotal * 100);

        // 2. Create "Pending" Order in DB
        const sql = `INSERT INTO orders (id, name, phone, address, city, zip, total, discount_amount, shipping_fee, applied_discounts, items, status, payment_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        await dbRun(sql, [
            merchantOrderId, name, phone, address, city, zip,
            calculatedTotal, summary.discountAmount, summary.shippingFee, appliedDiscountsStr,
            itemsStr, 'new', 'pending'
        ]);

        // Also record website customer in promo_customers if not already saved
        if (phone) {
            const existingCust = await dbGet("SELECT id FROM promo_customers WHERE phone = ?", [phone]);
            if (!existingCust) {
                await dbRun(
                    "INSERT INTO promo_customers (id, name, phone, source, details) VALUES (?, ?, ?, ?, ?)",
                    ['CUST-' + Date.now(), name || 'Customer', phone, 'website', `Order #${merchantOrderId}`]
                ).catch(() => {});
            }
        }

        // 3. Initiate PhonePe Payment (V2)
        const token = await getPhonePeToken();

        const merchantTransactionId = merchantOrderId;
        const merchantUserId = 'MUID-' + phone;

        const payload = {
            merchantOrderId: merchantOrderId,
            amount: amountPaise,
            paymentFlow: {
                type: "PG_CHECKOUT",
                merchantUrls: {
                    redirectUrl: `${APP_BE_URL}/api/payment/callback?orderId=${merchantOrderId}`
                }
            }
        };


        console.log("PhonePe Payment Payload:", JSON.stringify(payload, null, 2));

        // CONSTRUCT FINAL URL
        const paymentUrl = `${PHONEPE_BASE_URL}${PHONEPE_API_PATH}/pay`;
        console.log("PHONEPE FINAL PAYMENT URL:", paymentUrl);

        const response = await axios.post(paymentUrl, payload, {
            headers: {
                'Authorization': `O-Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        const data = response.data;
        // IMPORTANT: Log full response for debugging
        console.log("FULL PHONEPE CREATE ORDER RESPONSE:", JSON.stringify(data, null, 2));

        // STRICT URL EXTRACTION
        let checkoutUrl = data.redirectUrl;


        if (!checkoutUrl) {
            console.error("Failed to generate checkout URL. redirectUrl is missing.");
            console.error("Full Response:", JSON.stringify(data, null, 2));
            return res.status(500).json({ error: 'Payment initialization failed', details: 'No redirect URL from PhonePe', rawResponse: data });
        }

        console.log("Generated PhonePe Checkout URL:", checkoutUrl);

        // SEND URL TO FRONTEND FOR SDK (Don't redirect here)
        res.json({
            merchantOrderId: merchantOrderId,
            tokenUrl: checkoutUrl
        });

    } catch (error) {
        console.error("Payment Create Error:", error.response?.data || error);
        if (error.response?.data) {
            console.error("Error Data Payload:", JSON.stringify(error.response.data));
        }
        res.status(500).json({ error: 'Payment creation failed', details: error.response?.data || error.message });
    }
});

// HELPER: Decrement Stock on Success
async function decrementStock(orderId) {
    try {
        const order = await new Promise((resolve, reject) => {
            db.get("SELECT items FROM orders WHERE id = ?", [orderId], (err, row) => err ? reject(err) : resolve(row));
        });
        if (!order || !order.items) return;

        const items = JSON.parse(order.items);
        for (const item of items) {
            const product = await new Promise((resolve, reject) => {
                db.get("SELECT id, qty, colors FROM products WHERE id = ?", [item.id], (err, row) => err ? reject(err) : resolve(row));
            });

            if (!product) continue;

            let updatedColorsStr = product.colors;
            let updatedQty = product.qty - item.qty;
            if (updatedQty < 0) updatedQty = 0;

            if (item.color && product.colors && product.colors !== 'null') {
                try {
                    const parsedColors = JSON.parse(product.colors);
                    let colorFound = false;
                    const newColors = parsedColors.map(c => {
                        if (c.colorName === item.color.name) {
                            colorFound = true;
                            let newCqty = (Number(c.qty) || 0) - item.qty;
                            return { ...c, qty: Math.max(0, newCqty) };
                        }
                        return c;
                    });

                    if (colorFound) {
                        updatedColorsStr = JSON.stringify(newColors);
                    }
                } catch (e) {
                    console.error("Error parsing product colors during stock decrement", e);
                }
            }

            await new Promise((resolve, reject) => {
                db.run("UPDATE products SET qty = ?, colors = ? WHERE id = ?", [updatedQty, updatedColorsStr, item.id], (err) => err ? reject(err) : resolve());
            });
        }
        console.log(`Stock decremented successfully for order ${orderId}`);
    } catch (e) {
        console.error(`Failed to decrement stock for order ${orderId}:`, e);
    }
}


// CALLBACK HANDLER
app.all('/api/payment/callback', async (req, res) => {
    console.log("Payment Callback Received:", req.method, "Query:", req.query, "Body:", req.body);

    // 1. Extract Order ID
    let merchantOrderId = req.query.orderId || req.body.merchantOrderId || req.body.transactionId;

    if (!merchantOrderId) {
        console.error("Callback Error: Missing merchantOrderId");
        return res.redirect('/?payment=failed&reason=missing_order_id');
    }

    console.log(`Verifying Payment for Order: ${merchantOrderId}`);

    // Check if we already processed it
    const existingOrder = await new Promise((resolve, reject) => {
        db.get("SELECT payment_status FROM orders WHERE id = ?", [merchantOrderId], (err, row) => err ? reject(err) : resolve(row));
    }).catch(e => null);

    if (existingOrder && existingOrder.payment_status === 'success') {
        console.log(`Order ${merchantOrderId} already processed previously.`);
        return res.redirect(`/order-confirmation?status=success&orderId=${merchantOrderId}`);
    }

    // 2. Call PhonePe Status API (Source of Truth)
    try {
        const token = await getPhonePeToken();

        // CONSTRUCT STATUS URL
        const statusUrl = `${PHONEPE_BASE_URL}${PHONEPE_API_PATH}/order/${merchantOrderId}/status`;

        console.log("PHONEPE FINAL STATUS URL:", statusUrl);

        const statusResponse = await axios.get(statusUrl, {
            headers: {
                'Authorization': `O-Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        const statusData = statusResponse.data;
        console.log("PhonePe Status API Response:", JSON.stringify(statusData, null, 2));

        if (statusData.state === 'COMPLETED') {
            // 3. Update Database (Success)
            console.log("Payment COMPLETED. Updating DB...");
            await new Promise((resolve, reject) => {
                db.run("UPDATE orders SET payment_status = 'success', status = 'new' WHERE id = ?", [merchantOrderId], (err) => err ? reject(err) : resolve());
            });
            await decrementStock(merchantOrderId);
            return res.redirect(`/order-confirmation?status=success&orderId=${merchantOrderId}`);
        } else if (statusData.state === 'FAILED') {
            console.log("Payment FAILED. Updating DB...");
            db.run("UPDATE orders SET payment_status = 'failed', status = 'cancelled' WHERE id = ?", [merchantOrderId], () => { });
            return res.redirect(`/order-confirmation?status=failed&orderId=${merchantOrderId}`);
        } else {
            // PENDING
            console.log(`Payment State: ${statusData.state}. Redirecting to pending.`);
            return res.redirect(`/order-confirmation?status=pending&orderId=${merchantOrderId}`);
        }

    } catch (e) {
        console.error("Callback verification failed (Status API Error)", e.response?.data || e.message);
        return res.redirect(`/order-confirmation?status=pending&orderId=${merchantOrderId}&error=verification_failed`);
    }
});

// PAYMENT STATUS CHECK
app.get('/api/payment/status/:merchantOrderId', async (req, res) => {
    const { merchantOrderId } = req.params;

    try {
        const token = await getPhonePeToken();

        // CONSTRUCT STATUS URL
        const statusUrl = `${PHONEPE_BASE_URL}${PHONEPE_API_PATH}/order/${merchantOrderId}/status`;

        console.log("PHONEPE FINAL STATUS URL (Manual Check):", statusUrl);

        const response = await axios.get(statusUrl, {
            headers: {
                'Authorization': `O-Bearer ${token}`,
                'Content-Type': 'application/json',
                'X-MERCHANT-ID': 'SU2602141521026654980820'
            }
        });

        const data = response.data;
        const state = data.state;

        // Check current DB status to avoid double-processing stock
        const existingOrder = await new Promise((resolve, reject) => {
            db.get("SELECT payment_status FROM orders WHERE id = ?", [merchantOrderId], (err, row) => err ? reject(err) : resolve(row));
        }).catch(e => null);

        let dbStatus = 'pending';
        let paymentStatus = 'pending';

        if (state === 'COMPLETED' || state === 'SUCCEEDED') {
            dbStatus = 'new';
            paymentStatus = 'success';
        } else if (state === 'FAILED') {
            dbStatus = 'cancelled';
            paymentStatus = 'failed';
        }

        if (state) {
            await new Promise((resolve, reject) => {
                db.run("UPDATE orders SET payment_status = ?, status = ? WHERE id = ?", [paymentStatus, dbStatus, merchantOrderId], (err) => err ? reject(err) : resolve());
            });

            // Only decrement stock if we newly discovered success
            if (paymentStatus === 'success' && existingOrder && existingOrder.payment_status !== 'success') {
                await decrementStock(merchantOrderId);
            }
        }

        res.json({
            status: state,
            data: data
        });

    } catch (error) {
        console.error("Payment Status Check Error:", error.response?.data || error);
        res.status(500).json({ error: 'Failed to check status' });
    }
});

// WEBHOOK
app.post('/webhook/phonepe', async (req, res) => {
    // Basic Auth Check (User Defined Custom Rule: SHA256(username:password))
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).send('Unauthorized');

    const username = process.env.PHONEPE_WEBHOOK_USERNAME;
    const password = process.env.PHONEPE_WEBHOOK_PASSWORD;

    // Construct expected hash: SHA256(username:password)
    const dataToHash = `${username}:${password}`;
    const expectedHash = crypto.createHash('sha256').update(dataToHash).digest('hex');

    // User might send "Basic <hash>" or just "<hash>" or "Bearer <hash>"? 
    // The rule says "Verify Authorization header: SHA256(username:password)".
    // Usually this means the client sends the hash directly or with Basic.
    // I will assume it sends raw hash or I need to match strictly.
    // Let's check strict equality first, then try with 'Basic ' prefix if that fails.

    // NOTE: If the user meant "Standard Basic Auth where the credentials are username:password", 
    // that would be base64. But they explicitly said SHA256. 
    // Let's implement flexible check to be safe: check if header *contains* the hash.

    const isValid = authHeader === expectedHash || authHeader === `Basic ${expectedHash}` || authHeader === `Bearer ${expectedHash}`;

    if (!isValid) {
        console.error("Webhook Auth Failed. Header:", authHeader, "Expected Hash of:", dataToHash);
        return res.status(401).send('Unauthorized');
    }

    const event = req.body;
    console.log("Webhook Received:", JSON.stringify(event));

    try {
        if (event.state === 'COMPLETED' || event.state === 'SUCCEEDED') {
            // Note: V2 Webhook structure might be flat or nested. 
            // V2 Docs usually say payload is base64 encoded string in 'response' field if using X-VERIFY.
            // BUT, if this is a custom webhook setup, it might be JSON.
            // User provided "Use payload.state (root-level)" => JSON.

            const content = event.content || event; // Fallback
            const orderId = content.merchantOrderId || content.transactionId;

            if (orderId) {
                db.run("UPDATE orders SET payment_status = 'success', status = 'new' WHERE id = ?", [orderId], (err) => {
                    if (!err) {
                        // Deduct stock here too
                        console.log(`Order ${orderId} marked success via Webhook`);
                    }
                });
            }
        }
        // Handle Refund etc.
        else if (event.type === 'pg.refund.completed' || (event.content && event.content.type === 'pg.refund.completed')) { // Defensive
            // ...
        }

        res.status(200).send('OK');
    } catch (err) {
        console.error("Webhook logic error:", err);
        res.status(500).send('Internal Error');
    }
});

// REFUND
app.post('/api/payment/refund', requireAuth, async (req, res) => {
    const { merchantOrderId, amount, reason } = req.body;

    try {
        const token = await getPhonePeToken();
        const merchantRefundId = 'REF-' + Date.now();
        const amountPaise = parseInt(amount);

        const payload = {
            merchantRefundId: merchantRefundId,
            merchantOrderId: merchantOrderId,
            originalMerchantOrderId: merchantOrderId,
            amount: amountPaise,
            message: reason || "User requested refund"
        };

        const response = await axios.post(`${PHONEPE_BASE_URL}/payments/v2/refund`, payload, {
            headers: {
                'Authorization': `O-Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        const data = response.data;
        // Store in DB
        db.run("INSERT INTO refunds (id, order_id, refund_id, amount, status) VALUES (?, ?, ?, ?, ?)",
            [merchantRefundId, merchantOrderId, merchantRefundId, amountPaise / 100, data.state || 'pending'],
            (err) => {
                if (err) console.error("Refund DB Error", err);
            });

        res.json(data);

    } catch (error) {
        console.error("Refund Error:", error.response?.data || error);
        res.status(500).json({ error: 'Refund failed', details: error.response?.data });
    }
});


// ORDERS LIST (ADMIN) - Includes both paid and pending payment orders
app.get('/api/orders', (req, res) => {
    db.all("SELECT * FROM orders ORDER BY created_at DESC", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        const orders = rows.map(o => ({
            ...o,
            items: safeJsonParse(o.items, []),
            applied_discounts: safeJsonParse(o.applied_discounts, [])
        }));
        res.json(orders);
    });
});

app.get('/api/orders/:id', (req, res) => {
    db.get("SELECT * FROM orders WHERE id = ?", [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Order not found' });

        const order = {
            ...row,
            items: safeJsonParse(row.items, []),
            applied_discounts: safeJsonParse(row.applied_discounts, [])
        };
        res.json(order);
    });
});

app.put('/api/orders/:id', requireAuth, (req, res) => {
    const { status, courier, tracking_id } = req.body;
    db.run(
        "UPDATE orders SET status = COALESCE(?, status), courier = COALESCE(?, courier), tracking_id = COALESCE(?, tracking_id) WHERE id = ?",
        [status ?? null, courier ?? null, tracking_id ?? null, req.params.id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ message: 'Order updated' });
        }
    );
});

app.post('/api/auth/login', (req, res) => {
    const { password } = req.body;

    if (!password) {
        return res.status(400).json({ success: false, error: 'Password required' });
    }

    // Default fallback from ENV in case DB is still initializing or seeding failed
    const fallbackPassword = process.env.ADMIN_PASSCODE || 'admin123';

    db.get('SELECT passcode FROM admin_settings ORDER BY id DESC LIMIT 1', [], (err, row) => {
        let validPassword = fallbackPassword;

        if (err) {
            console.error("Login DB Error (falling back to ENV):", err.message);
        } else if (row && row.passcode) {
            validPassword = row.passcode;
        } else {
            console.warn("Admin settings not initialized yet (falling back to ENV).");
        }

        if (password === validPassword) {
            const token = jwt.sign(
                { role: 'admin', loginTime: Date.now() },
                JWT_SECRET
            );
            return res.json({ success: true, token });
        } else {
            return res.status(401).json({ success: false, error: 'Invalid passcode' });
        }
    });
});

app.put('/api/admin/password', requireAuth, (req, res) => {
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
        return res.status(400).json({ success: false, error: 'Both current and new passwords are required' });
    }

    db.get('SELECT id, passcode FROM admin_settings ORDER BY id DESC LIMIT 1', [], (err, row) => {
        if (err) return res.status(500).json({ success: false, error: 'Database error' });
        if (!row) return res.status(500).json({ success: false, error: 'Admin settings not initialized' });

        if (oldPassword !== row.passcode) {
            return res.status(401).json({ success: false, error: 'Incorrect current password' });
        }

        db.run('UPDATE admin_settings SET passcode = ? WHERE id = ?', [newPassword, row.id], (err) => {
            if (err) return res.status(500).json({ success: false, error: 'Failed to update password' });
            res.json({ success: true, message: 'Password updated successfully' });
        });
    });
});

app.delete('/api/products/:id', requireAuth, (req, res) => {
    db.run("DELETE FROM products WHERE id = ?", [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Deleted' });
    });
});

app.delete('/api/orders/completed', requireAuth, async (req, res) => {
    try {
        const result = await dbRun("DELETE FROM orders WHERE status = 'completed'");
        res.json({ success: true, deleted: result.changes });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/orders/:id', requireAuth, (req, res) => {
    db.run("DELETE FROM orders WHERE id = ?", [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'Deleted' });
    });
});

// --- DISCOUNT RULES ---
app.get('/api/discounts', async (req, res) => {
    try {
        const rules = await loadDiscountRules();
        res.json(rules);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/discounts', requireAuth, async (req, res) => {
    try {
        const { name, category = 'all', min_amount = 0, operator = '>=', max_amount = null, discount_type = 'percent', discount_value = 0, enabled = 1 } = req.body;
        if (!name || !name.trim()) return res.status(400).json({ error: 'Rule name is required' });
        const id = 'DISC-' + Date.now();
        await dbRun(
            `INSERT INTO discount_rules (id, name, category, min_amount, operator, max_amount, discount_type, discount_value, enabled) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [id, name.trim(), category, Number(min_amount) || 0, operator, max_amount === '' ? null : max_amount, discount_type, Number(discount_value) || 0, enabled ? 1 : 0]
        );
        res.json({ success: true, id });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/discounts/:id', requireAuth, async (req, res) => {
    try {
        const { name, category = 'all', min_amount = 0, operator = '>=', max_amount = null, discount_type = 'percent', discount_value = 0, enabled = 1 } = req.body;
        await dbRun(
            `UPDATE discount_rules SET name = ?, category = ?, min_amount = ?, operator = ?, max_amount = ?, discount_type = ?, discount_value = ?, enabled = ? WHERE id = ?`,
            [name, category, Number(min_amount) || 0, operator, max_amount === '' ? null : max_amount, discount_type, Number(discount_value) || 0, enabled ? 1 : 0, req.params.id]
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/discounts/:id', requireAuth, async (req, res) => {
    try {
        await dbRun("DELETE FROM discount_rules WHERE id = ?", [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- PROMOTIONS & CUSTOMER DIRECTORY ---
app.get('/api/customers', async (req, res) => {
    try {
        const [savedRows, orderRows] = await Promise.all([
            dbAll("SELECT * FROM promo_customers ORDER BY created_at DESC"),
            dbAll("SELECT id, name, phone, city, created_at FROM orders WHERE phone IS NOT NULL AND phone != '' ORDER BY created_at DESC")
        ]);

        const byPhone = new Map();
        for (const c of savedRows) {
            const key = (c.phone || '').trim();
            if (!key) continue;
            byPhone.set(key, c);
        }
        for (const o of orderRows) {
            const key = (o.phone || '').trim();
            if (!key || byPhone.has(key)) continue;
            byPhone.set(key, {
                id: 'ORDCUST-' + o.id,
                name: o.name || 'Website Customer',
                phone: key,
                source: 'website',
                details: [o.city, `Order #${o.id}`].filter(Boolean).join(' · '),
                created_at: o.created_at
            });
        }
        res.json(Array.from(byPhone.values()));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/customers', requireAuth, async (req, res) => {
    try {
        const { name, phone, source = 'offline', details = 'Added manually' } = req.body;
        if (!name?.trim() || !phone?.trim()) {
            return res.status(400).json({ error: 'Name and phone number are required' });
        }
        const id = 'CUST-' + Date.now();
        await dbRun(
            "INSERT INTO promo_customers (id, name, phone, source, details) VALUES (?, ?, ?, ?, ?)",
            [id, name.trim(), phone.trim(), source, details]
        );
        res.json({ success: true, id });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/customers/:id', requireAuth, async (req, res) => {
    try {
        await dbRun("DELETE FROM promo_customers WHERE id = ?", [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- SITE SETTINGS ---
app.get('/api/settings', async (req, res) => {
    try {
        const settings = await loadSiteSettings();
        res.json(settings);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/settings/:key', requireAuth, async (req, res) => {
    try {
        const settingKey = req.params.key;
        const allowed = ['order_rules', 'hero_video', 'category_visibility'];
        if (!allowed.includes(settingKey)) {
            return res.status(400).json({ error: 'Invalid settings key' });
        }
        const valueStr = JSON.stringify(req.body || {});
        const existing = await dbGet("SELECT setting_key FROM site_settings WHERE setting_key = ?", [settingKey]);
        if (existing) {
            await dbRun("UPDATE site_settings SET setting_value = ?, updated_at = CURRENT_TIMESTAMP WHERE setting_key = ?", [valueStr, settingKey]);
        } else {
            await dbRun("INSERT INTO site_settings (setting_key, setting_value) VALUES (?, ?)", [settingKey, valueStr]);
        }
        res.json({ success: true, key: settingKey, value: req.body });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- VIDEO TUTORIALS ---
app.get('/api/tutorials', async (req, res) => {
    try {
        const rows = await dbAll("SELECT * FROM tutorials ORDER BY display_order ASC, created_at ASC");
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/tutorials', requireAuth, async (req, res) => {
    try {
        const { title, youtube_url, description = '', display_order = 0 } = req.body;
        if (!title?.trim() || !youtube_url?.trim()) {
            return res.status(400).json({ error: 'Title and YouTube URL are required' });
        }
        const id = 'TUT-' + Date.now();
        await dbRun(
            "INSERT INTO tutorials (id, title, youtube_url, description, display_order) VALUES (?, ?, ?, ?, ?)",
            [id, title.trim(), youtube_url.trim(), description.trim(), parseInt(display_order, 10) || 0]
        );
        res.json({ success: true, id });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/tutorials/:id', requireAuth, async (req, res) => {
    try {
        await dbRun("DELETE FROM tutorials WHERE id = ?", [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- PINCODE SERVICEABILITY & CONTACT FORM ---
app.get('/api/check-serviceability', (req, res) => {
    const pincode = String(req.query.pincode || '').trim();
    if (!/^[1-9][0-9]{5}$/.test(pincode)) {
        return res.json({
            serviceable: false,
            pincode,
            message: 'Please enter a valid 6-digit Indian pincode.'
        });
    }
    const firstDigit = pincode[0];
    const isWestBengal = pincode.startsWith('70') || pincode.startsWith('71') || pincode.startsWith('72') || pincode.startsWith('73') || pincode.startsWith('74');
    const estimatedDays = isWestBengal ? '2–4 business days' : (firstDigit === '7' ? '4–6 business days' : '5–8 business days');
    res.json({
        serviceable: true,
        pincode,
        estimatedDays,
        couriers: ['DTDC', 'India Post', 'Delhivery', 'Blue Dart'],
        message: `Delivery available to ${pincode} (Est. ${estimatedDays})`
    });
});

app.post('/api/contact', async (req, res) => {
    try {
        const { name, email, phone = '', message } = req.body;
        if (!name?.trim() || !email?.trim() || !message?.trim()) {
            return res.status(400).json({ error: 'Name, email, and message are required' });
        }
        const id = 'MSG-' + Date.now();
        await dbRun(
            "INSERT INTO contact_messages (id, name, email, phone, message) VALUES (?, ?, ?, ?, ?)",
            [id, name.trim(), email.trim(), String(phone).trim(), message.trim()]
        );
        res.json({ success: true, id, message: 'Thank you! Your inquiry has been received.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/contact', requireAuth, async (req, res) => {
    try {
        const rows = await dbAll("SELECT * FROM contact_messages ORDER BY created_at DESC");
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


// Fallback for SPA
app.get(/.*/, (req, res) => {
    // Try serving from dist first
    const distPath = path.join(__dirname, '../dist', 'index.html');
    res.sendFile(distPath, (err) => {
        if (err) {
            // If dist not found (dev mode maybe?), try pages? 
            // In production, everything should be in dist.
            res.status(404).send('App not built or not found');
        }
    });
});

app.listen(PORT, (err) => {
    if (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Callback Base URL: ${APP_BE_URL}`);

    // Non-blocking check to ensure any legacy product images/videos in DB are migrated to Cloudflare R2
    setTimeout(() => {
        migrateAllProductImagesToR2(db).catch((mErr) => {
            console.warn('[R2 MIGRATION] Background startup check warning:', mErr.message);
        });
    }, 2000);
});
