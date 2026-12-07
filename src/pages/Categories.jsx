import React from 'react';
import { Link } from 'react-router-dom';
import { useShop } from '../context/ShopContext';
import { useLanguage } from '../context/LanguageContext';
import { getVisibleCategories } from '../utils/catalog';

const Categories = () => {
    const { products, siteSettings } = useShop();
    const { t } = useLanguage();
    const hiddenCategories = siteSettings?.category_visibility?.hiddenCategories || [];
    const categories = getVisibleCategories(products, hiddenCategories);

    return (
        <main style={{ padding: '1.5rem 1rem 3rem', maxWidth: '1080px', margin: '0 auto' }}>
            <h1 style={{ textAlign: 'center', marginBottom: '2rem', fontFamily: 'var(--font-display)', fontSize: '2.2rem', color: 'var(--brand-crimson)' }}>
                {t('categories')}
            </h1>

            <div className="category-grid-page" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: '1.5rem' }}>
                {categories.map(cat => {
                    const count = products.filter(p => p.category === cat.name).length;
                    return (
                        <Link key={cat.name} to={`/category/${cat.slug}`} className="cat-page-card">
                            <div className="cat-page-circle" style={{ overflow: 'hidden' }}>
                                <img src={cat.image} alt={cat.name}
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            </div>
                            <div className="cat-page-label">{cat.name}</div>
                            <div style={{ fontSize: '0.78rem', color: 'var(--brand-muted)', marginTop: '-0.35rem', fontWeight: 600 }}>
                                {count} {count === 1 ? 'Product' : 'Products'}
                            </div>
                        </Link>
                    );
                })}
            </div>
        </main>
    );
};

export default Categories;
