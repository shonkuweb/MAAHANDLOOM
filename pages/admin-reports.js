const INVOICE_LABELS = {
    en: {
        invoice: 'TAX INVOICE / ORDER RECEIPT',
        orderId: 'Order ID',
        date: 'Date',
        customer: 'Customer',
        phone: 'Phone',
        address: 'Address',
        courier: 'Courier / Tracking',
        item: 'Item',
        qty: 'Qty',
        price: 'Price',
        total: 'Total',
        subtotal: 'Subtotal',
        discount: 'Discount',
        shipping: 'Shipping Fee',
        grandTotal: 'Grand Total',
        thankYou: 'Thank you for shopping with Indrita Fabrics!'
    },
    hi: {
        invoice: 'ऑर्डर रसीद / चालान',
        orderId: 'ऑर्डर आईडी',
        date: 'तारीख',
        customer: 'ग्राहक',
        phone: 'फ़ोन',
        address: 'पता',
        courier: 'कूरियर / ट्रैकिंग',
        item: 'उत्पाद',
        qty: 'मात्रा',
        price: 'मूल्य',
        total: 'कुल',
        subtotal: 'उप-योग',
        discount: 'छूट',
        shipping: 'शिपिंग शुल्क',
        grandTotal: 'कुल राशि',
        thankYou: 'इंद्रिता फैब्रिक्स से खरीदारी के लिए धन्यवाद!'
    },
    bn: {
        invoice: 'অর্ডার রসিদ / ইনভয়েস',
        orderId: 'অর্ডার আইডি',
        date: 'তারিখ',
        customer: 'গ্রাহক',
        phone: 'ফোন',
        address: 'ঠিকানা',
        courier: 'কুরিয়ার / ট্র্যাকিং',
        item: 'পণ্য',
        qty: 'পরিমাণ',
        price: 'মূল্য',
        total: 'মোট',
        subtotal: 'উপ-মোট',
        discount: 'ছাড়',
        shipping: 'শিপিং ফি',
        grandTotal: 'সর্বমোট',
        thankYou: 'ইন্দ্রিতা ফ্যাব্রিক্স থেকে কেনাকাটার জন্য ধন্যবাদ!'
    }
};

function escapeHtml(val) {
    return String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function openPrintWindow(title, bodyHtml) {
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
        window.showToast?.('Popup blocked. Please allow popups to download/print PDF.', 'error');
        return;
    }
    win.document.write(`<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
    body { font-family: 'Inter', Arial, sans-serif; color: #222; padding: 28px; max-width: 820px; margin: 0 auto; }
    h1, h2, h3 { margin: 0 0 8px; color: #2C1B10; }
    .meta { display: flex; justify-content: space-between; margin: 16px 0; padding: 12px; background: #FAF7F2; border: 1px solid #E5DDD3; border-radius: 8px; font-size: 13px; gap: 16px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
    th, td { border: 1px solid #DDD; padding: 8px 10px; text-align: left; }
    th { background: #2C1B10; color: white; font-size: 12px; text-transform: uppercase; }
    .right { text-align: right; }
    .totals { margin-top: 16px; margin-left: auto; width: 280px; font-size: 13px; }
    .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
    .totals .grand { font-weight: 800; font-size: 15px; border-top: 2px solid #2C1B10; padding-top: 8px; margin-top: 6px; }
    .footer { margin-top: 28px; text-align: center; font-size: 12px; color: #666; }
    @media print { .no-print { display: none; } body { padding: 10px; } }
</style>
</head>
<body>
    <div class="no-print" style="text-align:right;margin-bottom:12px;">
        <button onclick="window.print()" style="background:#2C1B10;color:#fff;border:none;padding:8px 14px;border-radius:6px;cursor:pointer;font-weight:700;">Print / Save PDF</button>
    </div>
    ${bodyHtml}
    <script>setTimeout(() => window.print(), 250);</script>
</body>
</html>`);
    win.document.close();
}

export function generateOrderInvoicePdf(order, lang = 'en') {
    const L = INVOICE_LABELS[lang] || INVOICE_LABELS.en;
    const items = Array.isArray(order.items) ? order.items : [];
    const itemsSubtotal = items.reduce((sum, i) => sum + ((Number(i.price) || 0) * (Number(i.qty) || 1)), 0);
    const discount = Number(order.discount_amount) || 0;
    const shipping = Number(order.shipping_fee) || 0;
    const total = Number(order.total) || Math.max(0, itemsSubtotal - discount + shipping);
    const dateStr = order.created_at ? new Date(order.created_at).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN');

    const rowsHtml = items.map((item, idx) => {
        const qty = Number(item.qty) || 1;
        const price = Number(item.price) || 0;
        const colorTag = item.color?.name ? ` (${escapeHtml(item.color.name)})` : '';
        return `<tr>
            <td>${idx + 1}</td>
            <td>${escapeHtml(item.name)}${colorTag}</td>
            <td class="right">${qty}</td>
            <td class="right">₹${price}</td>
            <td class="right">₹${price * qty}</td>
        </tr>`;
    }).join('');

    const html = `
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #2C1B10;padding-bottom:12px;">
            <div>
                <h2>INDRITA FABRICS</h2>
                <div style="font-size:12px;color:#666;">Gaighata, Baikara, North 24 Parganas, WB 743245 · +91 98001 31516</div>
            </div>
            <div style="text-align:right;">
                <div style="font-weight:800;font-size:14px;color:#2C1B10;">${escapeHtml(L.invoice)}</div>
                <div style="font-size:12px;color:#666;">${escapeHtml(L.orderId)}: <strong>${escapeHtml(order.id)}</strong></div>
                <div style="font-size:12px;color:#666;">${escapeHtml(L.date)}: ${escapeHtml(dateStr)}</div>
            </div>
        </div>
        <div class="meta">
            <div>
                <div><strong>${escapeHtml(L.customer)}:</strong> ${escapeHtml(order.name || 'Guest')}</div>
                <div><strong>${escapeHtml(L.phone)}:</strong> ${escapeHtml(order.phone || 'N/A')}</div>
                <div><strong>${escapeHtml(L.address)}:</strong> ${escapeHtml([order.address, order.city, order.zip].filter(Boolean).join(', ') || 'N/A')}</div>
            </div>
            <div style="text-align:right;">
                <div><strong>${escapeHtml(L.courier)}:</strong> ${escapeHtml(order.courier || 'Standard')}</div>
                <div><strong>AWB:</strong> ${escapeHtml(order.tracking_id || 'Pending')}</div>
                <div><strong>Status:</strong> ${escapeHtml((order.status || 'new').toUpperCase())}</div>
            </div>
        </div>
        <table>
            <thead>
                <tr><th>#</th><th>${escapeHtml(L.item)}</th><th class="right">${escapeHtml(L.qty)}</th><th class="right">${escapeHtml(L.price)}</th><th class="right">${escapeHtml(L.total)}</th></tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>
        <div class="totals">
            <div><span>${escapeHtml(L.subtotal)}</span><span>₹${itemsSubtotal}</span></div>
            ${discount > 0 ? `<div style="color:#15803d;"><span>${escapeHtml(L.discount)}</span><span>- ₹${discount}</span></div>` : ''}
            <div><span>${escapeHtml(L.shipping)}</span><span>${shipping === 0 ? 'FREE' : `₹${shipping}`}</span></div>
            <div class="grand"><span>${escapeHtml(L.grandTotal)}</span><span>₹${total}</span></div>
        </div>
        <div class="footer">${escapeHtml(L.thankYou)}</div>
    `;
    openPrintWindow(`Invoice_${order.id}`, html);
}

export function generateSalesReportPdf(orders, startDate, endDate) {
    const startMs = startDate ? new Date(startDate).setHours(0, 0, 0, 0) : null;
    const endMs = endDate ? new Date(endDate).setHours(23, 59, 59, 999) : null;

    const filtered = orders.filter(o => {
        if (!o.created_at) return true;
        const t = new Date(o.created_at).getTime();
        if (startMs && t < startMs) return false;
        if (endMs && t > endMs) return false;
        return true;
    });

    const totalRevenue = filtered.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const rowsHtml = filtered.map(o => `
        <tr>
            <td>${escapeHtml(o.id)}</td>
            <td>${escapeHtml(o.created_at ? new Date(o.created_at).toLocaleDateString('en-IN') : 'N/A')}</td>
            <td>${escapeHtml(o.name || 'Guest')}</td>
            <td>${escapeHtml(o.phone || '')}</td>
            <td>${escapeHtml((o.status || 'new').toUpperCase())}</td>
            <td>${escapeHtml((o.payment_status || 'pending').toUpperCase())}</td>
            <td class="right">₹${Number(o.total) || 0}</td>
        </tr>
    `).join('');

    const html = `
        <h1>INDRITA FABRICS - SALES REPORT</h1>
        <div class="meta">
            <div><strong>Range:</strong> ${escapeHtml(startDate || 'All Time')} to ${escapeHtml(endDate || 'Present')}</div>
            <div><strong>Total Orders:</strong> ${filtered.length}</div>
            <div><strong>Total Revenue:</strong> ₹${totalRevenue}</div>
        </div>
        <table>
            <thead>
                <tr><th>Order ID</th><th>Date</th><th>Customer</th><th>Phone</th><th>Status</th><th>Payment</th><th class="right">Total</th></tr>
            </thead>
            <tbody>${rowsHtml || '<tr><td colspan="7" style="text-align:center;">No orders in selected range.</td></tr>'}</tbody>
        </table>
    `;
    openPrintWindow('Sales_Report', html);
}

export function generateProductPriceListPdf(products, lang = 'en') {
    const titles = { en: 'PRODUCT PRICE LIST', hi: 'उत्पाद मूल्य सूची', bn: 'পণ্যের মূল্য তালিকা' };
    const rowsHtml = products.map((p, idx) => `
        <tr>
            <td>${idx + 1}</td>
            <td>${escapeHtml(p.name)}</td>
            <td>${escapeHtml(p.category || 'Uncategorized')}</td>
            <td class="right">${Number(p.qty) || 0}</td>
            <td class="right">${Number(p.discount_percent) > 0 ? `${p.discount_percent}%` : '-'}</td>
            <td class="right">₹${Number(p.price) || 0}</td>
        </tr>
    `).join('');

    const html = `
        <h1>INDRITA FABRICS - ${escapeHtml(titles[lang] || titles.en)}</h1>
        <div class="meta">
            <div><strong>Total Products:</strong> ${products.length}</div>
            <div><strong>Generated:</strong> ${new Date().toLocaleDateString('en-IN')}</div>
        </div>
        <table>
            <thead>
                <tr><th>#</th><th>Product Name</th><th>Category</th><th class="right">Stock</th><th class="right">Discount</th><th class="right">Price</th></tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
        </table>
    `;
    openPrintWindow('Product_Price_List', html);
}
