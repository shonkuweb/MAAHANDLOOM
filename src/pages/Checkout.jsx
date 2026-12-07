import React, { useState, useEffect } from 'react';
import { useShop } from '../context/ShopContext';
import { useLanguage } from '../context/LanguageContext';
import { useNavigate } from 'react-router-dom';
import { getEffectivePrice } from '../utils/catalog';

const Checkout = () => {
    const { cart, products, getCartTotal } = useShop();
    const { t } = useLanguage();
    const navigate = useNavigate();
    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        address: '',
        city: '',
        zip: ''
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [serviceStatus, setServiceStatus] = useState(null);
    const [checkingService, setCheckingService] = useState(false);
    const [summary, setSummary] = useState({
        totalQty: 0,
        subtotal: 0,
        discountAmount: 0,
        appliedDiscounts: [],
        shippingFee: 0,
        freeDeliveryReason: null,
        grandTotal: getCartTotal(),
        minOrderQty: 1,
        meetsMinOrder: true
    });

    useEffect(() => {
        if (cart.length === 0) return;
        fetch('/api/checkout/preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                items: cart.map(item => ({ id: item.id, qty: item.qty, color: item.color || null }))
            })
        })
            .then(r => r.ok ? r.json() : null)
            .then(data => {
                if (data) setSummary(data);
            })
            .catch(() => {});
    }, [cart]);

    const handleChange = (e) => {
        if (e.target.name === 'zip') setServiceStatus(null);
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleCheckServiceability = async () => {
        const pin = formData.zip.trim();
        if (!pin) return;
        setCheckingService(true);
        try {
            const res = await fetch(`/api/check-serviceability?pincode=${encodeURIComponent(pin)}`);
            const data = await res.json();
            setServiceStatus(data);
        } catch {
            setServiceStatus({ serviceable: false, message: 'Unable to check serviceability right now.' });
        } finally {
            setCheckingService(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!summary.meetsMinOrder) return;
        setIsSubmitting(true);

        const orderItems = cart.map(item => {
            const product = products.find(p => p.id === item.id);
            const unitPrice = product ? getEffectivePrice(product).finalPrice : 0;
            return {
                id: item.id,
                qty: item.qty,
                price: unitPrice,
                name: product ? product.name : 'Unknown',
                color: item.color || null
            };
        });

        const payload = {
            ...formData,
            items: orderItems,
            total: summary.grandTotal
        };

        try {
            const res = await fetch('/api/payment/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await res.json();

            if (res.ok && data.tokenUrl) {
                window.location.href = data.tokenUrl;
            } else {
                alert('Order Creation Failed: ' + (data.error || 'Unknown Error'));
                setIsSubmitting(false);
            }
        } catch (err) {
            console.error(err);
            alert('Something went wrong.');
            setIsSubmitting(false);
        }
    };

    if (cart.length === 0) {
        return (
            <div style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
                <h2 style={{ color: 'var(--brand-crimson)', fontFamily: 'var(--font-display)' }}>{t('cartEmpty')}</h2>
                <button
                    onClick={() => navigate('/')}
                    style={{
                        marginTop: '1rem',
                        padding: '0.75rem 1.5rem',
                        background: 'var(--brand-crimson)',
                        color: 'var(--brand-cream)',
                        border: 'none',
                        borderRadius: '999px',
                        fontWeight: 700,
                        cursor: 'pointer'
                    }}
                >
                    Continue Shopping
                </button>
            </div>
        );
    }

    const missingQty = Math.max(0, summary.minOrderQty - summary.totalQty);

    return (
        <main style={{ padding: '1.5rem 1rem 3rem', maxWidth: '800px', margin: '0 auto' }}>
            <h1 style={{ textAlign: 'center', marginBottom: '1.75rem', fontFamily: 'var(--font-display)', color: 'var(--brand-crimson)' }}>Secure Payment by PhonePe</h1>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
                {/* Order Summary */}
                <div style={{ border: '1px solid var(--brand-border)', padding: '1.25rem', borderRadius: '14px', background: 'var(--brand-surface)' }}>
                    <h3 style={{ marginBottom: '1rem', borderBottom: '1px solid var(--brand-border)', paddingBottom: '0.5rem', color: 'var(--brand-crimson)' }}>
                        {t('orderSummary')}
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                        {cart.map(item => {
                            const product = products.find(p => p.id === item.id);
                            if (!product) return null;
                            const itemKey = item.cartItemId || item.id;
                            const unitPrice = getEffectivePrice(product).finalPrice;
                            return (
                                <div key={itemKey} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', alignItems: 'center' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <span>{product.name} ({item.qty} × ₹{unitPrice})</span>
                                        {item.color && (
                                            <span style={{ fontSize: '0.8rem', color: 'var(--brand-muted)', background: 'var(--brand-surface-subtle)', padding: '0.1rem 0.45rem', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: item.color.hex, display: 'inline-block' }}></span>
                                                {item.color.name}
                                            </span>
                                        )}
                                    </div>
                                    <span style={{ fontWeight: 600 }}>₹{unitPrice * item.qty}</span>
                                </div>
                            );
                        })}

                        <div style={{ borderTop: '1px solid var(--brand-border)', marginTop: '0.5rem', paddingTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.9rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--brand-muted)' }}>
                                <span>Subtotal ({summary.totalQty} items)</span>
                                <span>₹{summary.subtotal}</span>
                            </div>

                            {summary.appliedDiscounts?.map((d, idx) => (
                                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', color: '#15803d', fontWeight: 600 }}>
                                    <span>Discount ({d.name})</span>
                                    <span>{d.type === 'free_delivery' ? 'Free Delivery' : `- ₹${d.amount}`}</span>
                                </div>
                            ))}

                            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--brand-muted)' }}>
                                <span>Shipping Fee</span>
                                <span>
                                    {summary.shippingFee === 0
                                        ? <strong style={{ color: '#15803d' }}>FREE</strong>
                                        : `+ ₹${summary.shippingFee}`}
                                </span>
                            </div>

                            <div style={{ borderTop: '1px solid var(--brand-border)', marginTop: '0.5rem', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.1rem', color: 'var(--brand-crimson)' }}>
                                <span>Total</span>
                                <span>₹{summary.grandTotal}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Minimum Order Warning Banner */}
                {!summary.meetsMinOrder && (
                    <div style={{
                        background: 'var(--brand-gold-soft)',
                        border: '1px solid var(--brand-gold)',
                        color: 'var(--brand-ink)',
                        padding: '0.85rem 1rem',
                        borderRadius: '10px',
                        fontWeight: 700,
                        fontSize: '0.9rem',
                        textAlign: 'center'
                    }}>
                        ⚠️ Add {missingQty} more item{missingQty > 1 ? 's' : ''} to checkout (min {summary.minOrderQty})
                    </div>
                )}

                {/* Shipping Details Form */}
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', background: 'var(--brand-surface)', padding: '1.25rem', borderRadius: '14px', border: '1px solid var(--brand-border)' }}>
                    <h3 style={{ marginBottom: '0.25rem', color: 'var(--brand-crimson)' }}>{t('shippingDetails')}</h3>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                        <label htmlFor="checkout-name" style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--brand-muted)' }}>Full Name *</label>
                        <input
                            id="checkout-name" type="text" name="name" placeholder="Full Name" required autoComplete="name"
                            value={formData.name} onChange={handleChange}
                            className="modern-input" style={{ marginBottom: 0 }}
                        />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                        <label htmlFor="checkout-phone" style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--brand-muted)' }}>Phone Number *</label>
                        <input
                            id="checkout-phone" type="tel" name="phone" placeholder="10-digit mobile number" required autoComplete="tel" inputMode="tel"
                            value={formData.phone} onChange={handleChange}
                            className="modern-input" style={{ marginBottom: 0 }}
                        />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                        <label htmlFor="checkout-address" style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--brand-muted)' }}>Delivery Address *</label>
                        <textarea
                            id="checkout-address" name="address" placeholder="House/Street, Landmark" required autoComplete="street-address"
                            value={formData.address} onChange={handleChange}
                            rows="3"
                            className="modern-input" style={{ marginBottom: 0 }}
                        />
                    </div>

                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <div style={{ flex: 1, minWidth: '160px', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                            <label htmlFor="checkout-city" style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--brand-muted)' }}>City *</label>
                            <input
                                id="checkout-city" type="text" name="city" placeholder="City" required autoComplete="address-level2"
                                value={formData.city} onChange={handleChange}
                                className="modern-input" style={{ marginBottom: 0 }}
                            />
                        </div>
                        <div style={{ flex: 1, minWidth: '220px', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                            <label htmlFor="checkout-zip" style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--brand-muted)' }}>Pincode *</label>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <input
                                    id="checkout-zip" type="text" name="zip" placeholder="Pincode" required autoComplete="postal-code" inputMode="numeric"
                                    value={formData.zip} onChange={handleChange}
                                    className="modern-input" style={{ flex: 1, marginBottom: 0 }}
                                />
                                <button
                                    type="button"
                                    disabled={!formData.zip.trim() || checkingService}
                                    onClick={handleCheckServiceability}
                                    style={{
                                        padding: '0 0.9rem',
                                        background: formData.zip.trim() ? 'var(--brand-crimson)' : 'var(--brand-border)',
                                        color: formData.zip.trim() ? 'var(--brand-cream)' : 'var(--brand-muted)',
                                        border: 'none',
                                        borderRadius: '10px',
                                        fontWeight: 700,
                                        fontSize: '0.78rem',
                                        cursor: formData.zip.trim() ? 'pointer' : 'not-allowed',
                                        whiteSpace: 'nowrap'
                                    }}
                                >
                                    {checkingService ? '...' : t('checkService')}
                                </button>
                            </div>
                        </div>
                    </div>

                    {serviceStatus && (
                        <div style={{
                            padding: '0.65rem 0.9rem',
                            borderRadius: '8px',
                            fontSize: '0.84rem',
                            fontWeight: 600,
                            background: serviceStatus.serviceable ? '#DCFCE7' : '#FEE2E2',
                            color: serviceStatus.serviceable ? '#166534' : '#991B1B'
                        }}>
                            {serviceStatus.serviceable ? '✓ ' : '✕ '}
                            {serviceStatus.message}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={isSubmitting || !summary.meetsMinOrder}
                        style={{
                            marginTop: '0.5rem',
                            padding: '1rem',
                            background: (isSubmitting || !summary.meetsMinOrder) ? 'var(--brand-border)' : 'var(--brand-crimson)',
                            color: (isSubmitting || !summary.meetsMinOrder) ? 'var(--brand-muted)' : 'var(--brand-cream)',
                            border: 'none',
                            borderRadius: '12px',
                            fontWeight: 800,
                            cursor: (isSubmitting || !summary.meetsMinOrder) ? 'not-allowed' : 'pointer',
                            fontSize: '1rem'
                        }}
                    >
                        {isSubmitting ? 'Processing...' : `${t('payNow')} ₹${summary.grandTotal}`}
                    </button>
                    <p style={{ textAlign: 'center', fontSize: '0.8rem', color: 'var(--brand-muted)' }}>
                        🔒 100% Secure Payment via PhonePe
                    </p>
                </form>
            </div>
        </main>
    );
};

export default Checkout;
