import React, { useState, useEffect, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { ShopProvider } from './context/ShopContext';
import { LanguageProvider } from './context/LanguageContext';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import CartSidebar from './components/CartSidebar';
import Footer from './components/Footer';
import Home from './pages/Home';

import ProductDetails from './pages/ProductDetails';
import CategoryPage from './pages/CategoryPage';
import Categories from './pages/Categories';
import Checkout from './pages/Checkout';
import OrderConfirmation from './pages/OrderConfirmation';

// Policy Pages
import About from './pages/About';
import Contact from './pages/Contact';
import Refund from './pages/Refund';
import TrackOrder from './pages/TrackOrder';
import TermsAndConditions from './pages/TermsAndConditions';
import ReturnPolicy from './pages/ReturnPolicy';
import ShippingPolicy from './pages/ShippingPolicy';
import PrivacyPolicy from './pages/PrivacyPolicy';
import Tutorials from './pages/Tutorials';

const ScrollToTop = () => {
    const { pathname } = useLocation();
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);
    return null;
};

const ToastHost = () => {
    const [toasts, setToasts] = useState([]);

    const addToast = useCallback((message, type = 'success') => {
        const id = Date.now() + Math.random();
        setToasts(prev => [...prev.slice(-2), { id, message, type }]);
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id));
        }, 2800);
    }, []);

    useEffect(() => {
        window.showToast = addToast;
        return () => {
            if (window.showToast === addToast) delete window.showToast;
        };
    }, [addToast]);

    if (toasts.length === 0) return null;

    return (
        <div className="toast-container" role="status" aria-live="polite">
            {toasts.map(t => (
                <div key={t.id} className={`toast show ${t.type}`}>
                    <span aria-hidden="true">{t.type === 'error' ? '⚠️' : '✓'}</span>
                    <span>{t.message}</span>
                </div>
            ))}
        </div>
    );
};

function AppContent() {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [cartOpen, setCartOpen] = useState(false);
    const location = useLocation();

    const showFooter = !location.pathname.includes('/admin');

    useEffect(() => {
        if (!sidebarOpen && !cartOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                setSidebarOpen(false);
                setCartOpen(false);
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [sidebarOpen, cartOpen]);

    return (
        <div className="app-container">
            <ScrollToTop />
            <Navbar
                onMenuClick={() => setSidebarOpen(true)}
                onCartClick={() => setCartOpen(true)}
            />

            <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
            <CartSidebar isOpen={cartOpen} onClose={() => setCartOpen(false)} />

            {/* Overlay for sidebars */}
            {(sidebarOpen || cartOpen) && (
                <div
                    className="overlay active"
                    onClick={() => {
                        setSidebarOpen(false);
                        setCartOpen(false);
                    }}
                ></div>
            )}

            <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/category/:slug" element={<CategoryPage />} />
                <Route path="/categories" element={<Categories />} />
                <Route path="/product/:id" element={<ProductDetails />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/track-order" element={<TrackOrder />} />
                <Route path="/order-confirmation" element={<OrderConfirmation />} />
                {/* Admin is handled by server */}
                <Route path="/about" element={<About />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/refund" element={<Refund />} />
                <Route path="/terms" element={<TermsAndConditions />} />
                <Route path="/return-policy" element={<ReturnPolicy />} />
                <Route path="/shipping-policy" element={<ShippingPolicy />} />
                <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                <Route path="/tutorials" element={<Tutorials />} />
            </Routes>

            {showFooter && <Footer />}
            <ToastHost />
        </div>
    );
}

const App = () => {
    return (
        <LanguageProvider>
            <ShopProvider>
                <Router>
                    <AppContent />
                </Router>
            </ShopProvider>
        </LanguageProvider>
    );
};

export default App;
