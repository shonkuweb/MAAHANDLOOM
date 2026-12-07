import React, { useEffect, useState } from 'react';
import { useShop } from '../context/ShopContext';
import { useLanguage } from '../context/LanguageContext';
import ProductCard from '../components/ProductCard';
import { Link } from 'react-router-dom';
import FilterModal from '../components/FilterModal';
import { extractYouTubeEmbedUrl, getEffectivePrice, getVisibleCategories } from '../utils/catalog';

const Home = () => {
    const { products, searchQuery, siteSettings } = useShop();
    const { t } = useLanguage();
    const [filteredProducts, setFilteredProducts] = useState([]);
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [activeFilters, setActiveFilters] = useState({});

    const hiddenCategories = siteSettings?.category_visibility?.hiddenCategories || [];
    const visibleCategories = getVisibleCategories(products, hiddenCategories);
    const heroEmbedUrl = extractYouTubeEmbedUrl(siteSettings?.hero_video?.youtubeUrl);

    useEffect(() => {
        let result = [...products];

        if (hiddenCategories.length > 0) {
            const hiddenSet = new Set(hiddenCategories);
            result = result.filter(p => !hiddenSet.has(p.category));
        }

        // 1. Search Query
        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            result = result.filter(p =>
                p.name.toLowerCase().includes(query) ||
                (p.description && p.description.toLowerCase().includes(query)) ||
                (p.category && p.category.toLowerCase().includes(query))
            );
        }

        // 2. Category Filter
        if (activeFilters.categories && activeFilters.categories.length > 0) {
            result = result.filter(p => activeFilters.categories.includes(p.category));
        }

        // 3. Stock Filter
        if (activeFilters.stock) {
            result = result.filter(p => Number(p.qty) > 0);
        }

        // 4. Sort
        if (activeFilters.sort === 'lowHigh') {
            result.sort((a, b) => getEffectivePrice(a).finalPrice - getEffectivePrice(b).finalPrice);
        } else if (activeFilters.sort === 'highLow') {
            result.sort((a, b) => getEffectivePrice(b).finalPrice - getEffectivePrice(a).finalPrice);
        }

        setFilteredProducts(result);
    }, [products, searchQuery, activeFilters, hiddenCategories]);

    const handleApplyFilter = (filters) => {
        setActiveFilters(filters);
        setIsFilterOpen(false);
    };

    const activeFilterCount = (activeFilters.categories?.length || 0) + (activeFilters.stock ? 1 : 0) + (activeFilters.sort && activeFilters.sort !== 'default' ? 1 : 0);

    return (
        <main className="home-main" style={{ maxWidth: 'none' }}>
            {/* Hero Banner */}
            <section className="hero-showcase">
                <div className="hero-inner">
                    {heroEmbedUrl ? (
                        <div className="hero-video-frame">
                            <iframe
                                src={heroEmbedUrl}
                                title="Featured Store Video"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                                style={{ width: '100%', height: '100%', border: 0 }}
                            />
                        </div>
                    ) : (
                        <div className="hero-media-frame">
                            <img
                                src="/hero/slide1.jpg"
                                alt="Exquisite Handloom Sarees - Timeless Elegance"
                                className="hero-slide"
                            />
                        </div>
                    )}
                </div>
            </section>

            {/* Video Guides CTA */}
            <div style={{ textAlign: 'center', margin: '0.9rem 1rem 0.1rem' }}>
                <Link
                    to="/tutorials"
                    style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        padding: '0.55rem 1.2rem',
                        borderRadius: '999px',
                        background: 'var(--brand-gold-soft)',
                        color: 'var(--brand-crimson)',
                        border: '1.5px solid var(--brand-gold-border)',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        textDecoration: 'none',
                        boxShadow: '0 2px 8px rgba(126, 17, 19, 0.08)'
                    }}
                >
                    <span aria-hidden="true">🎬</span>
                    <span>{t('viewMoreTutorials')}</span>
                </Link>
            </div>

            {/* Categories Slider */}
            <section className="category-list" aria-label="Saree categories">
                {visibleCategories.map(cat => {
                    const count = products.filter(p => p.category === cat.name).length;
                    return (
                        <Link key={cat.name} to={`/category/${cat.slug}`} className="category-item" style={{ textDecoration: 'none' }}>
                            <div className="cat-circle">
                                <img src={cat.image} alt={cat.name}
                                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
                            </div>
                            <span className="cat-label">{cat.name}</span>
                            <span className="cat-count" style={{ fontSize: '0.75rem', color: 'var(--brand-muted)', marginTop: '-0.15rem', fontWeight: '600' }}>
                                {count} {count === 1 ? 'Product' : 'Products'}
                            </span>
                        </Link>
                    );
                })}
            </section>

            {/* Catalog Toolbar */}
            <section className="catalog-toolbar">
                <h2 className="catalog-heading">Featured Sarees</h2>
                <div className="filter-section">
                    <button id="filter-btn" className="filter-btn" onClick={() => setIsFilterOpen(true)}>
                        <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="4" y1="21" x2="4" y2="14"></line>
                            <line x1="4" y1="10" x2="4" y2="3"></line>
                            <line x1="12" y1="21" x2="12" y2="12"></line>
                            <line x1="12" y1="8" x2="12" y2="3"></line>
                            <line x1="20" y1="21" x2="20" y2="16"></line>
                            <line x1="20" y1="12" x2="20" y2="3"></line>
                            <line x1="1" y1="14" x2="7" y2="14"></line>
                            <line x1="9" y1="8" x2="15" y2="8"></line>
                            <line x1="17" y1="16" x2="23" y2="16"></line>
                        </svg>
                        <span>{t('filterSorting')}{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
                    </button>
                </div>
            </section>

            {/* Product Grid */}
            <section id="product-grid" className="product-grid">
                {products.length === 0 ? (
                    <p style={{ gridColumn: '1/-1', textAlign: 'center', color: 'var(--brand-muted)', padding: '2rem 0' }}>Loading products...</p>
                ) : (
                    filteredProducts.length > 0 ? (
                        filteredProducts.map(p => <ProductCard key={p.id} product={p} />)
                    ) : (
                        <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--brand-muted)' }}>
                            <p style={{ marginBottom: '0.75rem', fontWeight: 600 }}>No products match your filters.</p>
                            <button
                                type="button"
                                className="filter-btn"
                                onClick={() => setActiveFilters({})}
                            >
                                Clear Filters
                            </button>
                        </div>
                    )
                )}
            </section>

            <FilterModal
                isOpen={isFilterOpen}
                onClose={() => setIsFilterOpen(false)}
                onApply={handleApplyFilter}
                initialFilters={activeFilters}
            />
        </main>
    );
};

export default Home;
