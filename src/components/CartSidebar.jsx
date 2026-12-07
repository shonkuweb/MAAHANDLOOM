import React from 'react';
import { Link } from 'react-router-dom';
import { useShop } from '../context/ShopContext';
import { useLanguage } from '../context/LanguageContext';
import { getEffectivePrice } from '../utils/catalog';

const CartSidebar = ({ isOpen, onClose }) => {
    const { cart, products, updateQty, getCartTotal } = useShop();
    const { t } = useLanguage();

    return (
        <div
            className={`cart-sidebar ${isOpen ? 'active' : ''}`}
            id="cart-sidebar"
            role="dialog"
            aria-modal={isOpen ? 'true' : undefined}
            aria-label={t('yourCart')}
            aria-hidden={!isOpen}
        >
            <div className="cart-header">
                <button className="cart-close-btn" onClick={onClose} aria-label="Close cart">
                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
                {t('yourCart')}
            </div>

            <div className="cart-items">
                {cart.length === 0 ? (
                    <div style={{ textAlign: 'center', marginTop: '3rem', padding: '1rem', color: 'var(--brand-muted)' }}>
                        <div style={{ fontSize: '2.25rem', marginBottom: '0.75rem' }} aria-hidden="true">🛍️</div>
                        <p style={{ fontWeight: 700, color: 'var(--brand-ink)', marginBottom: '0.4rem' }}>{t('cartEmpty')}</p>
                        <p style={{ fontSize: '0.84rem', marginBottom: '1.25rem' }}>
                            Explore our handloom, Surat silk, and Shantipuri collections.
                        </p>
                        <Link
                            to="/"
                            onClick={onClose}
                            style={{
                                display: 'inline-block',
                                padding: '0.65rem 1.25rem',
                                background: 'var(--brand-crimson)',
                                color: 'var(--brand-cream)',
                                borderRadius: '999px',
                                fontWeight: 700,
                                fontSize: '0.82rem',
                                textDecoration: 'none'
                            }}
                        >
                            Browse Collection
                        </Link>
                    </div>
                ) : (
                    cart.map(item => {
                        const product = products.find(p => p.id === item.id) || item;

                        let itemImage = product.image;
                        if (item.color && product.colors) {
                            const variant = product.colors.find(c => c.colorName === item.color.name);
                            if (variant && variant.images && variant.images.length > 0) {
                                itemImage = variant.images[0];
                            }
                        }

                        const updateId = item.cartItemId || item.id;
                        const unitPrice = getEffectivePrice(product).finalPrice;

                        return (
                            <div className="cart-item" key={updateId}>
                                <div className="cart-item-img" style={{ overflow: 'hidden', background: 'var(--brand-surface-subtle)' }}>
                                    {itemImage ? (
                                        <img
                                            src={itemImage}
                                            alt={product.name}
                                            onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                            style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '12px' }}
                                        />
                                    ) : (
                                        <div style={{ width: '100%', height: '100%', background: 'var(--brand-surface-subtle)', borderRadius: '12px' }} />
                                    )}
                                </div>
                                <div className="cart-item-details">
                                    <div className="cart-item-title">{product.name}</div>
                                    {item.color && (
                                        <div style={{ fontSize: '0.75rem', color: 'var(--brand-muted)', display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.1rem', marginBottom: '0.1rem' }}>
                                            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: item.color.hex, display: 'inline-block', border: '1px solid var(--brand-border)' }}></span>
                                            {item.color.name}
                                        </div>
                                    )}
                                    <div className="cart-item-text" style={{ color: 'var(--brand-crimson)' }}>
                                        Price: ₹{unitPrice}<br />
                                        Total: ₹{unitPrice * item.qty}
                                    </div>
                                </div>
                                <div className="qty-selector" style={{ borderColor: 'var(--brand-crimson)' }}>
                                    <button className="qty-btn" aria-label={`Decrease quantity of ${product.name}`} onClick={() => updateQty(updateId, item.qty - 1)}>-</button>
                                    <span>{item.qty}</span>
                                    <button className="qty-btn" aria-label={`Increase quantity of ${product.name}`} onClick={() => updateQty(updateId, item.qty + 1)}>+</button>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {cart.length > 0 && (
                <div style={{ padding: '1rem', borderTop: '1px solid var(--brand-border)', background: 'var(--brand-surface)' }}>
                    <Link to="/checkout" className="btn-add-product-modern" style={{ display: 'flex', justifyContent: 'center', textDecoration: 'none', marginBottom: 0 }} onClick={onClose}>
                        {t('checkout')} - ₹{getCartTotal()}
                    </Link>
                </div>
            )}
        </div>
    );
};

export default CartSidebar;
