import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import fs from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = resolve(__dirname, 'ecommerce.db');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database ' + dbPath + ': ' + err.message);
    } else {
        console.log('Connected to the SQLite database.');
        initDb();
    }
});

function initDb() {
    db.serialize(() => {
        // Products Table
        db.run(`CREATE TABLE IF NOT EXISTS products (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT,
            price REAL NOT NULL,
            category TEXT,
            subcategory TEXT,
            colors TEXT, -- JSON string
            qty INTEGER DEFAULT 0,
            image TEXT,
            images TEXT, -- JSON string
            display_index INTEGER DEFAULT 999,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
            if (err) console.error("Error creating products table:", err);
        });

        // Orders Table
        db.run(`CREATE TABLE IF NOT EXISTS orders (
            id TEXT PRIMARY KEY,
            name TEXT,
            phone TEXT,
            address TEXT,
            city TEXT,
            zip TEXT,
            total REAL,
            status TEXT DEFAULT 'new',
            items TEXT, -- JSON string
            payment_status TEXT DEFAULT 'pending',
            transaction_id TEXT,
            razorpay_order_id TEXT,
            razorpay_payment_id TEXT,
            razorpay_signature TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
            if (err) console.error("Error creating orders table:", err);
        });

        db.run(`CREATE TABLE IF NOT EXISTS refunds (
            id TEXT PRIMARY KEY,
            order_id TEXT NOT NULL,
            refund_id TEXT NOT NULL,
            amount REAL NOT NULL,
            status TEXT DEFAULT 'pending',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
            if (err) console.error("Error creating refunds table:", err);
        });

        // Migrations
        const alterQueries = [
            `ALTER TABLE products ADD COLUMN subcategory TEXT`,
            `ALTER TABLE products ADD COLUMN colors TEXT`,
            `ALTER TABLE products ADD COLUMN display_index INTEGER DEFAULT 999`,
            `ALTER TABLE products ADD COLUMN discount_percent REAL DEFAULT 0`,
            `ALTER TABLE products ADD COLUMN videos TEXT`,
            `ALTER TABLE orders ADD COLUMN courier TEXT`,
            `ALTER TABLE orders ADD COLUMN tracking_id TEXT`,
            `ALTER TABLE orders ADD COLUMN discount_amount REAL DEFAULT 0`,
            `ALTER TABLE orders ADD COLUMN shipping_fee REAL DEFAULT 0`,
            `ALTER TABLE orders ADD COLUMN applied_discounts TEXT`
        ];
        alterQueries.forEach(q => {
            db.run(q, () => {
                // Ignore error if column already exists
            });
        });

        // Discount Rules Table
        db.run(`CREATE TABLE IF NOT EXISTS discount_rules (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            category TEXT DEFAULT 'all',
            min_amount REAL DEFAULT 0,
            operator TEXT DEFAULT '>=',
            max_amount REAL,
            discount_type TEXT DEFAULT 'percent',
            discount_value REAL DEFAULT 0,
            enabled INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Promotions / Offline & Website Customer Directory
        db.run(`CREATE TABLE IF NOT EXISTS promo_customers (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            phone TEXT NOT NULL,
            source TEXT DEFAULT 'offline',
            details TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Site Settings Table
        db.run(`CREATE TABLE IF NOT EXISTS site_settings (
            setting_key TEXT PRIMARY KEY,
            setting_value TEXT,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Video Tutorials Table
        db.run(`CREATE TABLE IF NOT EXISTS tutorials (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            youtube_url TEXT NOT NULL,
            description TEXT,
            display_order INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Contact Inquiries Table (non-WhatsApp contact form)
        db.run(`CREATE TABLE IF NOT EXISTS contact_messages (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            phone TEXT,
            message TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Admin Settings Table
        db.run(`CREATE TABLE IF NOT EXISTS admin_settings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            passcode TEXT NOT NULL,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
            if (err) {
                console.error("Error creating admin_settings table:", err);
            } else {
                // Seed with .env password if empty
                db.get("SELECT COUNT(*) as count FROM admin_settings", (err, row) => {
                    if (!err && row.count === 0) {
                        const defaultPasscode = process.env.ADMIN_PASSCODE || 'admin123';
                        db.run("INSERT INTO admin_settings (passcode) VALUES (?)", [defaultPasscode], (err) => {
                            if (!err) console.log("Seeded admin_settings with environment passcode.");
                        });
                    }
                });
            }
        });

        console.log('Database tables initialized.');
    });
}

export default db;
