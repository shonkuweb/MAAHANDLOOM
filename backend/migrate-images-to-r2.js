import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { ensureAssetInR2, isR2PublicUrl, normalizeProductMediaToR2 } from './billing-r2.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

function safeJsonParse(str, fallback) {
    if (!str || str === 'null') return fallback;
    try {
        return JSON.parse(str);
    } catch {
        return fallback;
    }
}

function needsR2Migration(value) {
    if (!value || typeof value !== 'string') return false;
    const trimmed = value.trim();
    if (!trimmed) return false;
    if (isR2PublicUrl(trimmed)) return false;
    return trimmed.startsWith('data:') || trimmed.startsWith('http://') || trimmed.startsWith('https://');
}

function productNeedsMigration(row) {
    if (needsR2Migration(row.image)) return true;
    const imgs = safeJsonParse(row.images, []);
    if (Array.isArray(imgs) && imgs.some(needsR2Migration)) return true;
    const colors = safeJsonParse(row.colors, []);
    if (Array.isArray(colors) && colors.some(c => Array.isArray(c?.images) && c.images.some(needsR2Migration))) return true;
    const videos = safeJsonParse(row.videos, []);
    if (Array.isArray(videos) && videos.some(v => typeof v === 'string' && v.startsWith('data:'))) return true;
    return false;
}

export async function migrateAllProductImagesToR2(db) {
    const dbAll = (sql, params = []) => new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
    });
    const dbRun = (sql, params = []) => new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) return reject(err);
            resolve({ changes: this?.changes ?? 0 });
        });
    });

    let migratedProducts = 0;
    let migratedBillingProducts = 0;

    try {
        const products = await dbAll('SELECT id, name, image, images, colors, videos FROM products');
        for (const p of products) {
            if (!productNeedsMigration(p)) continue;

            const parsedImages = safeJsonParse(p.images, []);
            const parsedColors = safeJsonParse(p.colors, []);
            const parsedVideos = safeJsonParse(p.videos, []);

            try {
                const normalized = await normalizeProductMediaToR2(
                    {
                        image: p.image || '',
                        images: Array.isArray(parsedImages) ? parsedImages : [],
                        colors: Array.isArray(parsedColors) ? parsedColors : [],
                        videos: Array.isArray(parsedVideos) ? parsedVideos : []
                    },
                    { mirrorExternal: true }
                );

                await dbRun(
                    'UPDATE products SET image = ?, images = ?, colors = ?, videos = ? WHERE id = ?',
                    [
                        normalized.image,
                        JSON.stringify(normalized.images),
                        JSON.stringify(normalized.colors),
                        JSON.stringify(normalized.videos),
                        p.id
                    ]
                );
                migratedProducts++;
                console.log(`[R2 MIGRATION] Migrated product ${p.id} (${p.name}) to Cloudflare R2.`);
            } catch (err) {
                console.warn(`[R2 MIGRATION] Failed migrating product ${p.id} (${p.name}):`, err.message);
            }
        }
    } catch (err) {
        console.warn('[R2 MIGRATION] Products table check skipped/failed:', err.message);
    }

    try {
        const billingProducts = await dbAll('SELECT id, name, image_url FROM billing_products');
        for (const bp of billingProducts) {
            if (!needsR2Migration(bp.image_url)) continue;
            try {
                const nextUrl = await ensureAssetInR2(bp.image_url, { folder: 'billing', mirrorExternal: true });
                if (nextUrl && nextUrl !== bp.image_url) {
                    await dbRun('UPDATE billing_products SET image_url = ? WHERE id = ?', [nextUrl, bp.id]);
                    migratedBillingProducts++;
                    console.log(`[R2 MIGRATION] Migrated billing product ${bp.id} (${bp.name}) to Cloudflare R2.`);
                }
            } catch (err) {
                console.warn(`[R2 MIGRATION] Failed migrating billing product ${bp.id}:`, err.message);
            }
        }
    } catch {
        // billing_products table may not exist yet before first /api/billing request
    }

    return { migratedProducts, migratedBillingProducts };
}

// Run as standalone CLI when executed directly
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
    (async () => {
        let db;
        if (process.env.DB_TYPE === 'postgres') {
            console.log('[R2 MIGRATION] Connecting to PostgreSQL...');
            const { default: pgDb } = await import('./database.pg.js');
            db = pgDb;
            await new Promise(r => setTimeout(r, 1500));
        } else {
            console.log('[R2 MIGRATION] Connecting to SQLite...');
            const { default: sqliteDb } = await import('./database.js');
            db = sqliteDb;
            await new Promise(r => setTimeout(r, 500));
        }

        const result = await migrateAllProductImagesToR2(db);
        console.log('[R2 MIGRATION] Complete:', result);
        process.exit(0);
    })().catch((err) => {
        console.error('[R2 MIGRATION] Fatal error:', err);
        process.exit(1);
    });
}
