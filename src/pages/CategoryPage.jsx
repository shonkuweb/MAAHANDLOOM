import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useShop } from '../context/ShopContext';
import ProductCard from '../components/ProductCard';
import { SLUG_TO_CATEGORY } from '../utils/catalog';

const CategoryPage = () => {
    const { slug } = useParams();
    const { products } = useShop();
    const [filteredProducts, setFilteredProducts] = useState([]);

    const categoryName = SLUG_TO_CATEGORY[slug] || decodeURIComponent(slug || '');

    useEffect(() => {
        if (products && categoryName) {
            const filtered = products.filter(p => p.category === categoryName);
            setFilteredProducts(filtered);
        }
    }, [products, categoryName]);

    return (
        <main style={{ padding: '1.5rem 1rem', minHeight: '60vh' }}>
            <div style={{ maxWidth: '1360px', margin: '0 auto' }}>
                <div style={{ marginBottom: '0.75rem' }}>
                    <Link to="/" style={{ color: 'var(--brand-crimson)', textDecoration: 'none', fontWeight: 700, fontSize: '0.88rem' }}>
                        ← Home
                    </Link>
                </div>

                <h1 style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 'clamp(1.75rem, 1.3rem + 1.5vw, 2.5rem)',
                    textAlign: 'center',
                    marginBottom: '0.45rem',
                    color: 'var(--brand-crimson)'
                }}>
                    {categoryName}
                </h1>

                <p style={{
                    textAlign: 'center',
                    color: 'var(--brand-muted)',
                    marginBottom: '1.5rem',
                    fontFamily: 'var(--font-family)'
                }}>
                    {filteredProducts.length} product{filteredProducts.length !== 1 ? 's' : ''} found
                </p>

                {filteredProducts.length > 0 ? (
                    <div className="product-grid">
                        {filteredProducts.map(product => (
                            <ProductCard key={product.id} product={product} />
                        ))}
                    </div>
                ) : (
                    <div style={{
                        textAlign: 'center',
                        padding: '3rem 1rem',
                        color: 'var(--brand-muted)'
                    }}>
                        <p style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>
                            No products found in this category yet.
                        </p>
                        <Link to="/" style={{
                            color: 'var(--brand-crimson)',
                            textDecoration: 'underline',
                            fontWeight: '600'
                        }}>
                            Browse all products
                        </Link>
                    </div>
                )}
            </div>
        </main>
    );
};

export default CategoryPage;
