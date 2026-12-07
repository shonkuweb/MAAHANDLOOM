import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useShop } from '../context/ShopContext';
import { useLanguage } from '../context/LanguageContext';
import { getEffectivePrice } from '../utils/catalog';

const Navbar = ({ onMenuClick, onCartClick }) => {
    const { cart, products, searchQuery, setSearchQuery } = useShop();
    const { lang, setLang, t } = useLanguage();
    const [searchOpen, setSearchOpen] = useState(false);
    const navigate = useNavigate();
    const searchRef = useRef(null);

    const cartCount = cart.reduce((acc, item) => acc + item.qty, 0);

    // Filter products based on search query
    const searchResults = searchQuery && searchQuery.trim().length >= 1
        ? products.filter(p => {
            const query = searchQuery.toLowerCase();
            return p.name.toLowerCase().includes(query) ||
                (p.description && p.description.toLowerCase().includes(query)) ||
                (p.category && p.category.toLowerCase().includes(query));
        }).slice(0, 8)
        : [];

    const handleClose = () => {
        setSearchOpen(false);
        setSearchQuery('');
    };

    const handleProductClick = (id) => {
        handleClose();
        navigate(`/product/${id}`);
    };

    // Close on click outside or Escape
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (searchRef.current && !searchRef.current.contains(e.target)) {
                handleClose();
            }
        };
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') handleClose();
        };
        if (searchOpen) {
            document.addEventListener('mousedown', handleClickOutside);
            document.addEventListener('keydown', handleKeyDown);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [searchOpen]);

    return (
        <nav className="navbar" aria-label="Primary">
            <button id="menu-btn" className="nav-icon" onClick={onMenuClick} aria-label="Open menu">
                <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="3" y1="12" x2="21" y2="12"></line>
                    <line x1="3" y1="6" x2="21" y2="6"></line>
                    <line x1="3" y1="18" x2="21" y2="18"></line>
                </svg>
            </button>

            {/* Logo */}
            <Link to="/" className="nav-logo" style={{ textDecoration: 'none' }}>
                <img src="/indrita-logo.png" alt="" className="nav-logo-badge" />
                <span className="nav-logo-text">Indrita Fabrics</span>
            </Link>

            {/* Search Bar */}
            {searchOpen && (
                <div className="search-bar-container" ref={searchRef} style={{ display: 'flex' }}>
                    <div className="search-input-wrapper pill-search">
                        <span className="pill-icon-left" aria-hidden="true">
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="11" cy="11" r="8"></circle>
                                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                            </svg>
                        </span>
                        <input
                            type="search"
                            id="navbar-search-input"
                            aria-label="Search products"
                            placeholder={t('searchPlaceholder')}
                            autoComplete="off"
                            autoFocus
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        <button type="button" className="pill-icon-right" onClick={handleClose} aria-label="Close search">
                            <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="18" y1="6" x2="6" y2="18"></line>
                                <line x1="6" y1="6" x2="18" y2="18"></line>
                            </svg>
                        </button>
                    </div>

                    {/* Search Results Dropdown */}
                    {searchResults.length > 0 && (
                        <div style={{
                            position: 'absolute',
                            top: '100%',
                            left: 0,
                            right: 0,
                            background: 'var(--brand-surface)',
                            boxShadow: '0 12px 30px rgba(43,18,16,0.18)',
                            borderTop: '2px solid var(--brand-gold)',
                            borderRadius: '0 0 14px 14px',
                            maxHeight: '60dvh',
                            overflowY: 'auto',
                            zIndex: 200,
                        }}>
                            {searchResults.map(p => {
                                const imgSrc = (p.images && p.images.length) ? p.images[0] : p.image;
                                return (
                                    <div key={p.id} onClick={() => handleProductClick(p.id)} style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.75rem',
                                        padding: '0.75rem 1rem',
                                        cursor: 'pointer',
                                        borderBottom: '1px solid var(--brand-border)',
                                        transition: 'background 0.15s',
                                    }}
                                        onMouseEnter={e => e.currentTarget.style.background = 'var(--brand-surface-subtle)'}
                                        onMouseLeave={e => e.currentTarget.style.background = 'var(--brand-surface)'}
                                    >
                                        {imgSrc ? (
                                            <img
                                                src={imgSrc}
                                                alt={p.name}
                                                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                                style={{
                                                    width: '48px', height: '48px', objectFit: 'cover',
                                                    borderRadius: '8px', flexShrink: 0, background: 'var(--brand-surface-subtle)'
                                                }}
                                            />
                                        ) : (
                                            <div style={{
                                                width: '48px', height: '48px', background: 'var(--brand-surface-subtle)',
                                                borderRadius: '8px', flexShrink: 0, display: 'flex',
                                                alignItems: 'center', justifyContent: 'center',
                                                fontSize: '0.62rem', color: 'var(--brand-muted)', fontWeight: 700
                                            }}>SAREE</div>
                                        )}
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{
                                                fontWeight: 700, fontSize: '0.85rem', color: 'var(--brand-ink)',
                                                textTransform: 'uppercase', overflow: 'hidden',
                                                textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                                            }}>{p.name}</div>
                                            <div style={{ fontSize: '0.7rem', color: 'var(--color-gold)', fontWeight: 700 }}>
                                                {p.category || ''}
                                            </div>
                                            <div style={{ fontWeight: 800, fontSize: '0.84rem', color: 'var(--brand-crimson)' }}>
                                                ₹{getEffectivePrice(p).finalPrice}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {searchQuery && searchQuery.trim().length >= 1 && searchResults.length === 0 && (
                        <div style={{
                            position: 'absolute',
                            top: '100%',
                            left: 0,
                            right: 0,
                            background: 'var(--brand-surface)',
                            boxShadow: '0 12px 30px rgba(43,18,16,0.18)',
                            borderTop: '2px solid var(--brand-gold)',
                            borderRadius: '0 0 14px 14px',
                            padding: '2rem',
                            textAlign: 'center',
                            color: 'var(--brand-muted)',
                            fontSize: '0.9rem',
                            zIndex: 200,
                        }}>
                            No products found.
                        </div>
                    )}
                </div>
            )}

            <div className="nav-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexShrink: 0 }}>
                <select
                    aria-label="Language"
                    value={lang}
                    onChange={(e) => setLang(e.target.value)}
                    style={{
                        border: '1px solid var(--brand-gold-border)',
                        background: 'var(--brand-cream)',
                        color: 'var(--brand-ink)',
                        borderRadius: '8px',
                        padding: '0.24rem 0.38rem',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                    }}
                >
                    <option value="en">EN</option>
                    <option value="hi">हिंदी</option>
                    <option value="bn">বাংলা</option>
                </select>

                <a
                    href="/admin"
                    title={t('adminPanel')}
                    className="nav-icon nav-admin-link"
                    style={{
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        textDecoration: 'none',
                        color: 'var(--brand-gold-soft)',
                        padding: '0.26rem 0.5rem',
                        borderRadius: '8px',
                        border: '1px solid rgba(245,163,0,0.55)',
                        background: 'rgba(252,245,229,0.1)',
                        minWidth: 'auto',
                        minHeight: 'auto'
                    }}
                >
                    ADMIN
                </a>

                <button id="search-toggle" className="nav-icon" onClick={() => setSearchOpen(!searchOpen)} aria-label="Search products">
                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="21" height="21" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                </button>

                <button id="cart-btn" className="nav-icon" onClick={onCartClick} aria-label={`Shopping cart, ${cartCount} items`} style={{ position: 'relative' }}>
                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="21" height="21" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="9" cy="21" r="1"></circle>
                        <circle cx="20" cy="21" r="1"></circle>
                        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                    </svg>
                    {cartCount > 0 && <span className="cart-badge">{cartCount > 99 ? '99+' : cartCount}</span>}
                </button>
            </div>
        </nav>
    );
};

export default Navbar;
