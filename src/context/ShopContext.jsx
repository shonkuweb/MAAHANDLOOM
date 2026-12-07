import { createContext, useState, useEffect, useContext } from 'react';
import { getEffectivePrice } from '../utils/catalog';

const ShopContext = createContext();

export const useShop = () => useContext(ShopContext);

export const ShopProvider = ({ children }) => {
    const [products, setProducts] = useState([]);
    const [siteSettings, setSiteSettings] = useState({
        order_rules: { minOrderQty: 1, deliveryChargeFlat: 0, deliveryChargePerItem: 0, deliveryChargeMode: 'flat', freeDeliveryEnabled: false, freeDeliveryStart: '', freeDeliveryEnd: '' },
        hero_video: { youtubeUrl: '' },
        category_visibility: { hiddenCategories: [] }
    });
    const [discountRules, setDiscountRules] = useState([]);
    const [cart, setCart] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('cart') || '[]');
        } catch {
            return [];
        }
    });
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        fetchProducts();
        fetchSiteMeta();
    }, []);

    const fetchSiteMeta = async () => {
        try {
            const [sRes, dRes] = await Promise.all([
                fetch('/api/settings'),
                fetch('/api/discounts')
            ]);
            if (sRes.ok) {
                const sData = await sRes.json();
                setSiteSettings(prev => ({ ...prev, ...sData }));
            }
            if (dRes.ok) {
                const dData = await dRes.json();
                setDiscountRules(Array.isArray(dData) ? dData : []);
            }
        } catch (err) {
            console.error('Failed to fetch site settings/discounts', err);
        }
    };

    useEffect(() => {
        localStorage.setItem('cart', JSON.stringify(cart));
    }, [cart]);

    const fetchProducts = async () => {
        try {
            let page = 1;
            const limit = 4;
            let hasMore = true;
            let allFetchedProducts = [];

            while (hasMore) {
                const res = await fetch(`/api/products?limit=${limit}&page=${page}`, {
                    headers: {
                        'Cache-Control': 'no-cache, no-store, must-revalidate',
                        'Pragma': 'no-cache',
                        'Expires': '0'
                    }
                });

                if (!res.ok) {
                    throw new Error('Failed to fetch products');
                }

                const data = await res.json();

                if (data.length === 0) {
                    hasMore = false; // No more products to fetch
                } else {
                    allFetchedProducts = [...allFetchedProducts, ...data];
                    // Update state progressively so UI updates immediately
                    setProducts(allFetchedProducts);

                    // If we received fewer items than the limit, we've reached the end
                    if (data.length < limit) {
                        hasMore = false;
                    } else {
                        page++;
                    }
                }
            }
        } catch (error) {
            console.error('Failed to fetch products', error);
        }
    };

    const addToCart = (productId, selectedColor = null) => {
        const product = products.find(p => p.id === productId);
        if (!product) return;

        const stockToCheck = selectedColor ? selectedColor.qty : product.qty;
        if (stockToCheck <= 0) {
            window.showToast?.('Out of stock for selected option', 'error');
            return;
        }

        const cartItemId = selectedColor ? `${productId}-${selectedColor.colorName}` : productId;
        const existing = cart.find(item => item.cartItemId === cartItemId);
        if (existing && existing.qty + 1 > stockToCheck) {
            window.showToast?.('Cannot add more of this item, stock limit reached.', 'error');
            return;
        }

        setCart(prev => {
            const current = prev.find(item => item.cartItemId === cartItemId);
            if (current) {
                if (current.qty + 1 > stockToCheck) return prev;
                return prev.map(item =>
                    item.cartItemId === cartItemId ? { ...item, qty: item.qty + 1 } : item
                );
            }
            return [...prev, {
                cartItemId,
                id: productId,
                qty: 1,
                color: selectedColor ? { name: selectedColor.colorName, hex: selectedColor.colorHex } : null
            }];
        });

        window.showToast?.(
            existing ? `Added another ${product.name} to cart` : `${product.name} added to cart`,
            'success'
        );
    };

    const removeFromCart = (cartItemId) => {
        setCart(prev => prev.filter(item => item.cartItemId !== cartItemId));
    };

    const updateQty = (cartItemId, newQty) => {
        if (newQty < 1) {
            removeFromCart(cartItemId);
            return;
        }
        setCart(prev => prev.map(item =>
            item.cartItemId === cartItemId ? { ...item, qty: newQty } : item
        ));
    };

    const clearCart = () => setCart([]);

    const getCartTotal = () => {
        return cart.reduce((acc, item) => {
            const product = products.find(p => p.id === item.id);
            const price = product ? getEffectivePrice(product).finalPrice : 0;
            return acc + (price * item.qty);
        }, 0);
    };

    const value = {
        products,
        siteSettings,
        discountRules,
        cart,
        searchQuery,
        setSearchQuery,
        addToCart,
        removeFromCart,
        updateQty,
        clearCart,
        getCartTotal,
        fetchProducts,
        fetchSiteMeta
    };

    return (
        <ShopContext.Provider value={value}>
            {children}
        </ShopContext.Provider>
    );
};
