import React, { useState } from 'react';
import { useShop } from '../context/ShopContext';
import { useLanguage } from '../context/LanguageContext';
import { Link } from 'react-router-dom';
import { getEffectivePrice } from '../utils/catalog';

const ProductCard = ({ product }) => {
    const { addToCart } = useShop();
    const { t } = useLanguage();
    const [imgFailed, setImgFailed] = useState(false);
    const [justAdded, setJustAdded] = useState(false);
    const { originalPrice, finalPrice, discountPercent } = getEffectivePrice(product);
    const inStock = Number(product.qty) > 0;
    const hasValidImage = Boolean(product.image) && !imgFailed;

    const handleAddClick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        addToCart(product.id);
        setJustAdded(true);
        setTimeout(() => setJustAdded(false), 1100);
    };

    return (
        <article className="product-card" style={{ position: 'relative' }}>
            <Link to={`/product/${product.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                <div className="product-image-placeholder" style={{ position: 'relative' }}>
                    {hasValidImage ? (
                        <img
                            src={product.image}
                            alt={product.name}
                            loading="lazy"
                            onError={() => setImgFailed(true)}
                        />
                    ) : (
                        <div className="product-no-img">
                            <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="3" y="3" width="18" height="18" rx="3" ry="3"></rect>
                                <circle cx="8.5" cy="8.5" r="1.5"></circle>
                                <polyline points="21 15 16 10 5 21"></polyline>
                            </svg>
                            <span>Photo Coming Soon</span>
                        </div>
                    )}
                    {discountPercent > 0 && (
                        <span style={{
                            position: 'absolute',
                            top: '8px',
                            left: '8px',
                            background: 'var(--brand-crimson)',
                            color: 'var(--brand-gold-soft)',
                            border: '1px solid var(--brand-gold)',
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            padding: '0.2rem 0.5rem',
                            borderRadius: '999px'
                        }}>
                            -{discountPercent}%
                        </span>
                    )}
                    {!inStock && (
                        <span style={{
                            position: 'absolute',
                            bottom: '8px',
                            left: '8px',
                            background: 'rgba(43, 18, 16, 0.85)',
                            color: 'var(--brand-cream)',
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            padding: '0.22rem 0.55rem',
                            borderRadius: '999px'
                        }}>
                            {t('outOfStock')}
                        </span>
                    )}
                </div>
            </Link>

            <div className="product-info">
                {product.category && (
                    <span className="product-category-micro">{product.category}</span>
                )}
                <Link to={`/product/${product.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <h3 className="product-name">{product.name}</h3>
                </Link>
                <div className="product-row">
                    <div className="product-price-wrap" style={{ display: 'flex', alignItems: 'baseline', gap: '0.35rem', flexWrap: 'wrap' }}>
                        <span className="product-price">₹{finalPrice}</span>
                        {discountPercent > 0 && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--brand-muted)', textDecoration: 'line-through' }}>
                                ₹{originalPrice}
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        className="add-cart-pill"
                        disabled={!inStock}
                        style={!inStock ? { opacity: 0.45, cursor: 'not-allowed' } : justAdded ? { background: 'var(--brand-gold)', color: 'var(--brand-ink)' } : undefined}
                        onClick={handleAddClick}
                    >
                        <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            {justAdded ? (
                                <polyline points="20 6 9 17 4 12"></polyline>
                            ) : (
                                <>
                                    <circle cx="9" cy="21" r="1"></circle>
                                    <circle cx="20" cy="21" r="1"></circle>
                                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                                </>
                            )}
                        </svg>
                        {justAdded ? 'Added' : t('add')}
                    </button>
                </div>
            </div>
        </article>
    );
};

export default ProductCard;
