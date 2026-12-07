import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useShop } from '../context/ShopContext';
import { useLanguage } from '../context/LanguageContext';
import { getEffectivePrice } from '../utils/catalog';

const ProductDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { products, addToCart } = useShop();
    const { t } = useLanguage();
    const [product, setProduct] = useState(null);
    const [currentImageIndex, setCurrentImageIndex] = useState(0);
    const [selectedColor, setSelectedColor] = useState(null);
    const [lightboxOpen, setLightboxOpen] = useState(false);
    const [isZoomed, setIsZoomed] = useState(false);

    // Swipe refs (avoids re-renders during swipe)
    const touchStartX = useRef(null);
    const touchEndX = useRef(null);

    useEffect(() => {
        if (products.length > 0) {
            const found = products.find(p => p.id === id);
            
            if (!product || product.id !== id) {
                if (found && found.colors && found.colors.length > 0) {
                    setSelectedColor(found.colors[0]);
                } else {
                    setSelectedColor(null);
                }
                setCurrentImageIndex(0);
            }
            setProduct(found);
        }
    }, [products, id, product?.id]);

    if (!product) {
        return (
            <div style={{ textAlign: 'center', padding: '2rem' }}>
                <p>Loading product details...</p>
                {products.length > 0 && <p>Product not found.</p>}
            </div>
        );
    }

    // Determine current images based on selected color or fallback to legacy
    const images = selectedColor && selectedColor.images.length > 0
        ? selectedColor.images
        : (product.images && product.images.length > 0
            ? product.images
            : (product.image ? [product.image] : []));

    // Determine current stock handling
    const currentQty = selectedColor ? selectedColor.qty : product.qty;
    const { originalPrice, finalPrice, discountPercent } = getEffectivePrice(product);
    const productVideos = Array.isArray(product.videos) ? product.videos.filter(Boolean) : [];
    const recommendations = products
        .filter(p => p.id !== product.id && p.category === product.category)
        .slice(0, 4);

    const handleAddToCart = () => {
        addToCart(product.id, selectedColor);
    };

    const handleBuyNow = () => {
        addToCart(product.id, selectedColor);
        navigate('/checkout');
    };

    // Swipe handlers
    const minSwipeDistance = 50;

    const onTouchStart = (e) => {
        touchEndX.current = null;
        touchStartX.current = e.targetTouches[0].clientX;
    };

    const onTouchMove = (e) => {
        touchEndX.current = e.targetTouches[0].clientX;
    };

    const onTouchEnd = () => {
        if (!touchStartX.current || !touchEndX.current) return;
        const distance = touchStartX.current - touchEndX.current;
        const isLeftSwipe = distance > minSwipeDistance;
        const isRightSwipe = distance < -minSwipeDistance;

        if (isLeftSwipe && currentImageIndex < images.length - 1) {
            setCurrentImageIndex(prev => prev + 1);
        }
        if (isRightSwipe && currentImageIndex > 0) {
            setCurrentImageIndex(prev => prev - 1);
        }
        
        // Reset after handling swipe
        touchStartX.current = null;
        touchEndX.current = null;
    };

    return (
        <main style={{ padding: '1rem', paddingBottom: '5rem' }}>
            <div className="product-detail-container">
                {/* Image Gallery */}
                <div className="detail-image-container"
                    onTouchStart={onTouchStart}
                    onTouchMove={onTouchMove}
                    onTouchEnd={onTouchEnd}
                    style={{ position: 'relative', overflow: 'hidden' }}>
                    {images.length > 0 ? (
                        <>
                            <img
                                src={images[currentImageIndex]}
                                alt={product.name}
                                onClick={() => { setLightboxOpen(true); setIsZoomed(false); }}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'zoom-in' }}
                            />
                            {images.length > 1 && (
                                <>
                                    <button
                                        aria-label="Previous image"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            e.preventDefault();
                                            setCurrentImageIndex(prev => Math.max(0, prev - 1));
                                        }}
                                        style={{ position: 'absolute', top: '50%', left: '10px', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.88)', border: '1px solid var(--brand-border)', borderRadius: '50%', width: '38px', height: '38px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 10, boxShadow: '0 2px 8px rgba(43,18,16,0.18)', color: 'var(--brand-crimson)', fontSize: '1.1rem', fontWeight: 'bold' }}>
                                        &#10094;
                                    </button>
                                    <button
                                        aria-label="Next image"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            e.preventDefault();
                                            setCurrentImageIndex(prev => Math.min(images.length - 1, prev + 1));
                                        }}
                                        style={{ position: 'absolute', top: '50%', right: '10px', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.88)', border: '1px solid var(--brand-border)', borderRadius: '50%', width: '38px', height: '38px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 10, boxShadow: '0 2px 8px rgba(43,18,16,0.18)', color: 'var(--brand-crimson)', fontSize: '1.1rem', fontWeight: 'bold' }}>
                                        &#10095;
                                    </button>
                                </>
                            )}
                        </>
                    ) : (
                        <div style={{ padding: '2rem', textAlign: 'center' }}>NO IMAGE</div>
                    )}
                </div>

                {/* Dots */}
                {images.length > 1 && (
                    <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
                        {images.map((_, idx) => (
                            <div
                                key={idx}
                                onClick={() => setCurrentImageIndex(idx)}
                                style={{
                                    width: '9px',
                                    height: '9px',
                                    borderRadius: '50%',
                                    background: idx === currentImageIndex ? 'var(--brand-crimson)' : 'var(--brand-border)',
                                    cursor: 'pointer'
                                }}
                            ></div>
                        ))}
                    </div>
                )}

                {/* Info */}
                <div style={{ marginBottom: '2rem', maxWidth: '820px', marginInline: 'auto' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '0.5rem', gap: '0.75rem' }}>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, fontFamily: 'var(--font-display)', color: 'var(--brand-ink)' }}>{product.name}</h1>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--brand-crimson)' }}>₹{finalPrice}</div>
                            {discountPercent > 0 && (
                                <div style={{ fontSize: '0.82rem', color: 'var(--brand-muted)' }}>
                                    <span style={{ textDecoration: 'line-through', marginRight: '0.35rem' }}>₹{originalPrice}</span>
                                    <span style={{ color: 'var(--brand-crimson)', fontWeight: 700 }}>-{discountPercent}%</span>
                                </div>
                            )}
                        </div>
                    </div>

                    <p style={{ color: 'var(--brand-muted)', fontSize: '0.95rem', lineHeight: '1.6' }}>
                        {product.description || 'No description available.'}
                    </p>
                </div>

                {/* Product 1:1 Video Showcase if present */}
                {productVideos.length > 0 && (
                    <div style={{ marginBottom: '1.5rem' }}>
                        <h3 style={{ fontSize: '0.85rem', fontWeight: 'bold', textTransform: 'uppercase', marginBottom: '0.6rem', color: '#666' }}>
                            Product Video
                        </h3>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                            {productVideos.map((vid, idx) => (
                                <video
                                    key={idx}
                                    src={vid}
                                    controls
                                    playsInline
                                    style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', borderRadius: '12px', background: '#000' }}
                                />
                            ))}
                        </div>
                    </div>
                )}

                {/* Color Variants Area */}
                {product.colors && product.colors.length > 0 && (
                    <div style={{ marginBottom: '1.5rem' }}>
                        <h3 style={{ fontSize: '0.85rem', fontWeight: 'bold', textTransform: 'uppercase', marginBottom: '0.75rem', color: '#666' }}>Available Colors</h3>
                        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                            {product.colors.map((c, i) => (
                                <div
                                    key={i}
                                    onClick={() => { setSelectedColor(c); setCurrentImageIndex(0); }}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.4rem',
                                        padding: '0.4rem 0.8rem',
                                        borderRadius: '30px',
                                        border: `2px solid ${selectedColor?.colorName === c.colorName ? 'var(--brand-crimson)' : 'var(--brand-border)'}`,
                                        cursor: 'pointer',
                                        background: selectedColor?.colorName === c.colorName ? 'var(--brand-gold-soft)' : 'var(--brand-surface)',
                                        transition: 'all 0.2s ease'
                                    }}
                                >
                                    <span style={{ width: '16px', height: '16px', borderRadius: '50%', background: c.colorHex, border: '1px solid var(--brand-border)' }}></span>
                                    <span style={{ fontSize: '0.8rem', fontWeight: selectedColor?.colorName === c.colorName ? '700' : '500', color: 'var(--brand-ink)' }}>{c.colorName}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Additional Info */}
                <div style={{ background: 'var(--brand-surface)', border: '1px solid var(--brand-border)', padding: '1rem', borderRadius: '12px', fontSize: '0.88rem', marginBottom: '2rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                        <span style={{ color: 'var(--brand-muted)' }}>Category</span>
                        <span style={{ fontWeight: 'bold', color: 'var(--brand-ink)' }}>{product.category || 'N/A'}</span>
                    </div>
                    {product.subcategory && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                            <span style={{ color: 'var(--brand-muted)' }}>Subcategory</span>
                            <span style={{ fontWeight: 'bold', color: 'var(--brand-ink)' }}>{product.subcategory}</span>
                        </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--brand-muted)' }}>Availability</span>
                        <span style={{ fontWeight: 'bold', color: currentQty > 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                            {currentQty > 0 ? `${currentQty} ${t('inStock')}` : t('outOfStock')}
                        </span>
                    </div>
                </div>

                {/* You May Also Like */}
                {recommendations.length > 0 && (
                    <section className="featured_products_recommend" style={{ marginBottom: '2.5rem' }}>
                        <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--brand-crimson)', textTransform: 'uppercase', marginBottom: '1rem' }}>
                            {t('youMayAlsoLike')}
                        </h2>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: '0.9rem' }}>
                            {recommendations.map(rec => {
                                const recPrice = getEffectivePrice(rec);
                                const recImg = (rec.images && rec.images[0]) || rec.image;
                                return (
                                    <div key={rec.id} style={{
                                        background: 'var(--brand-surface)',
                                        border: '1px solid var(--brand-border)',
                                        borderRadius: '12px',
                                        overflow: 'hidden',
                                        display: 'flex',
                                        flexDirection: 'column'
                                    }}>
                                        <Link to={`/product/${rec.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                                            {recImg ? (
                                                <img
                                                    src={recImg}
                                                    alt={rec.name}
                                                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                                    style={{ width: '100%', height: '150px', objectFit: 'cover', background: 'var(--brand-surface-subtle)' }}
                                                />
                                            ) : (
                                                <div style={{ width: '100%', height: '150px', background: 'var(--brand-surface-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--brand-muted)', fontSize: '0.75rem', fontWeight: 700 }}>NO IMG</div>
                                            )}
                                        </Link>
                                        <div style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', flex: 1 }}>
                                            <span style={{ fontSize: '0.68rem', color: 'var(--color-gold)', fontWeight: 700, textTransform: 'uppercase' }}>
                                                {rec.category}
                                            </span>
                                            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--brand-ink)' }}>{rec.name}</div>
                                            <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--brand-crimson)' }}>₹{recPrice.finalPrice}</div>
                                            <div style={{ marginTop: 'auto', display: 'flex', gap: '0.4rem', paddingTop: '0.4rem' }}>
                                                <Link to={`/product/${rec.id}`} style={{
                                                    flex: 1, textAlign: 'center', padding: '0.42rem', fontSize: '0.72rem', fontWeight: 700,
                                                    border: '1px solid var(--brand-crimson)', color: 'var(--brand-crimson)', borderRadius: '8px', textDecoration: 'none'
                                                }}>{t('viewProduct')}</Link>
                                                <button
                                                    type="button"
                                                    disabled={Number(rec.qty) <= 0}
                                                    onClick={() => addToCart(rec.id)}
                                                    style={{
                                                        flex: 1, padding: '0.42rem', fontSize: '0.72rem', fontWeight: 700,
                                                        background: 'var(--brand-crimson)', color: 'var(--brand-cream)', border: 'none', borderRadius: '8px',
                                                        cursor: Number(rec.qty) > 0 ? 'pointer' : 'not-allowed',
                                                        opacity: Number(rec.qty) > 0 ? 1 : 0.5
                                                    }}
                                                >{t('add')}</button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* Sticky Action Bar */}
                <div style={{
                    position: 'fixed',
                    bottom: 0,
                    left: 0,
                    width: '100%',
                    background: 'var(--brand-surface)',
                    borderTop: '1px solid var(--brand-border)',
                    padding: '0.85rem 1rem',
                    boxShadow: '0 -4px 20px rgba(43,18,16,0.1)',
                    display: 'flex',
                    gap: '0.85rem',
                    zIndex: 100
                }}>
                    {currentQty <= 0 ? (
                        <button style={{ flex: 1, padding: '0.9rem', background: 'var(--brand-border)', color: 'var(--brand-muted)', border: 'none', borderRadius: '10px', fontWeight: 'bold', cursor: 'not-allowed' }} disabled>
                            {t('outOfStock').toUpperCase()}
                        </button>
                    ) : (
                        <>
                            <button type="button" onClick={handleAddToCart} style={{
                                flex: 1,
                                padding: '0.9rem',
                                background: 'var(--brand-gold-soft)',
                                color: 'var(--brand-crimson)',
                                border: '1.5px solid var(--brand-gold-border)',
                                borderRadius: '10px',
                                fontWeight: 800,
                                textTransform: 'uppercase',
                                display: 'flex',
                                justifyContent: 'center',
                                alignItems: 'center',
                                gap: '0.5rem',
                                cursor: 'pointer'
                            }}>
                                {t('addToCart')}
                            </button>
                            <button type="button" onClick={handleBuyNow} style={{
                                flex: 1,
                                padding: '0.9rem',
                                background: 'var(--brand-crimson)',
                                color: 'var(--brand-cream)',
                                border: 'none',
                                borderRadius: '10px',
                                fontWeight: 800,
                                textTransform: 'uppercase',
                                cursor: 'pointer'
                            }}>
                                {t('buyNow')}
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Lightbox */}
            {lightboxOpen && (
                <div 
                    onClick={() => setLightboxOpen(false)}
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        width: '100vw',
                        height: '100vh',
                        background: 'rgba(0,0,0,0.95)',
                        zIndex: 99999,
                        display: 'flex',
                        alignItems: isZoomed ? 'flex-start' : 'center',
                        justifyContent: isZoomed ? 'flex-start' : 'center',
                        overflow: 'auto',
                        padding: '20px',
                        boxSizing: 'border-box'
                    }}
                >
                    <img 
                        src={images[currentImageIndex]} 
                        alt={product.name}
                        onClick={(e) => {
                            e.stopPropagation();
                            setIsZoomed(!isZoomed);
                        }}
                        style={{
                            maxWidth: isZoomed ? 'none' : '100%',
                            maxHeight: isZoomed ? 'none' : '100vh',
                            width: isZoomed ? '200vw' : 'auto',
                            objectFit: 'contain',
                            cursor: isZoomed ? 'zoom-out' : 'zoom-in',
                            transition: 'max-width 0.3s, max-height 0.3s'
                        }}
                    />
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            setLightboxOpen(false);
                        }}
                        style={{
                            position: 'fixed',
                            top: '20px',
                            right: '20px',
                            background: 'rgba(255,255,255,0.2)',
                            border: 'none',
                            color: 'white',
                            fontSize: '24px',
                            width: '40px',
                            height: '40px',
                            borderRadius: '50%',
                            cursor: 'pointer',
                            zIndex: 100000,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}
                    >
                        ✕
                    </button>
                </div>
            )}
        </main>
    );
};

export default ProductDetails;
