import React, { useState, useEffect } from 'react';
import { useShop } from '../context/ShopContext';
import { getVisibleCategories } from '../utils/catalog';

const FilterModal = ({ isOpen, onClose, onApply, initialFilters }) => {
    const { products, siteSettings } = useShop();
    const [sort, setSort] = useState(initialFilters?.sort || 'default');
    const [categories, setCategories] = useState(initialFilters?.categories || []);
    const [stock, setStock] = useState(Boolean(initialFilters?.stock));

    useEffect(() => {
        if (!isOpen) return;
        setSort(initialFilters?.sort || 'default');
        setCategories(initialFilters?.categories || []);
        setStock(Boolean(initialFilters?.stock));

        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen, initialFilters, onClose]);

    const hiddenCategories = siteSettings?.category_visibility?.hiddenCategories || [];
    const categoryOptions = getVisibleCategories(products, hiddenCategories).map(c => c.name);

    if (!isOpen) return null;

    const handleCategoryChange = (cat) => {
        if (categories.includes(cat)) {
            setCategories(categories.filter(c => c !== cat));
        } else {
            setCategories([...categories, cat]);
        }
    };

    const handleApply = () => {
        onApply({ sort, categories, stock });
        onClose();
    };

    const handleReset = () => {
        setSort('default');
        setCategories([]);
        setStock(false);
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="filter-modal-title"
            style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'rgba(43, 18, 16, 0.6)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                padding: '1rem',
                zIndex: 1000,
                overscrollBehavior: 'contain'
            }}
            onClick={onClose}
        >
            <div
                style={{
                    backgroundColor: '#FFFFFF',
                    color: 'var(--brand-ink)',
                    borderRadius: '18px',
                    width: '100%',
                    maxWidth: '420px',
                    maxHeight: '88dvh',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '0 24px 60px rgba(43, 18, 16, 0.35)',
                    border: '1px solid var(--brand-gold-border)'
                }}
                onClick={e => e.stopPropagation()}
            >
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '1.1rem 1.35rem',
                    background: 'linear-gradient(135deg, var(--brand-crimson-deep) 0%, var(--brand-crimson) 100%)',
                    color: 'var(--brand-cream)',
                    borderBottom: '2px solid var(--brand-gold)'
                }}>
                    <h2 id="filter-modal-title" style={{ fontSize: '1.1rem', fontWeight: 800, letterSpacing: '0.06em', margin: 0 }}>
                        FILTER &amp; SORT
                    </h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close filter modal"
                        style={{
                            background: 'rgba(255,255,255,0.16)',
                            color: 'var(--brand-cream)',
                            border: 'none',
                            width: '34px',
                            height: '34px',
                            borderRadius: '50%',
                            fontSize: '1.25rem',
                            lineHeight: 1,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}
                    >
                        &times;
                    </button>
                </div>

                <div style={{ padding: '1.25rem 1.35rem', overflowY: 'auto', overscrollBehavior: 'contain', accentColor: 'var(--brand-crimson)' }}>
                    <div style={{ marginBottom: '1.35rem' }}>
                        <h3 style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--brand-crimson)', marginBottom: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Categories</h3>
                        {categoryOptions.map(cat => (
                            <label key={cat} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.45rem 0', cursor: 'pointer', fontSize: '0.92rem' }}>
                                <input
                                    type="checkbox"
                                    checked={categories.includes(cat)}
                                    onChange={() => handleCategoryChange(cat)}
                                    style={{ cursor: 'pointer', width: '18px', height: '18px' }}
                                />
                                <span>{cat}</span>
                            </label>
                        ))}
                    </div>

                    {/* Sort */}
                    <div style={{ marginBottom: '1.35rem' }}>
                        <h3 style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--brand-crimson)', marginBottom: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Sort By Price</h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.92rem' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
                                <input type="radio" name="sortPrice" value="default" checked={sort === 'default'} onChange={() => setSort('default')} style={{ width: '18px', height: '18px' }} />
                                Default
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
                                <input type="radio" name="sortPrice" value="lowHigh" checked={sort === 'lowHigh'} onChange={() => setSort('lowHigh')} style={{ width: '18px', height: '18px' }} />
                                Price: Low to High
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
                                <input type="radio" name="sortPrice" value="highLow" checked={sort === 'highLow'} onChange={() => setSort('highLow')} style={{ width: '18px', height: '18px' }} />
                                Price: High to Low
                            </label>
                        </div>
                    </div>

                    {/* Stock */}
                    <div style={{ marginBottom: '1.35rem' }}>
                        <h3 style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--brand-crimson)', marginBottom: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Availability</h3>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontSize: '0.92rem' }}>
                            <input type="checkbox" checked={stock} onChange={e => setStock(e.target.checked)} style={{ width: '18px', height: '18px' }} />
                            In Stock Only
                        </label>
                    </div>

                    {/* Actions */}
                    <div style={{ display: 'flex', gap: '0.75rem', paddingTop: '0.25rem' }}>
                        <button
                            type="button"
                            onClick={handleReset}
                            style={{
                                flex: 1,
                                padding: '0.75rem',
                                border: '1.5px solid var(--brand-border)',
                                background: 'var(--brand-surface-subtle)',
                                color: 'var(--brand-ink)',
                                borderRadius: '10px',
                                fontWeight: 700,
                                cursor: 'pointer'
                            }}
                        >
                            RESET
                        </button>
                        <button
                            type="button"
                            onClick={handleApply}
                            style={{
                                flex: 1,
                                padding: '0.75rem',
                                background: 'var(--brand-crimson)',
                                color: 'var(--brand-cream)',
                                border: 'none',
                                borderRadius: '10px',
                                fontWeight: 700,
                                cursor: 'pointer'
                            }}
                        >
                            APPLY
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default FilterModal;
