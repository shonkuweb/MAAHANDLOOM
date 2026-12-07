import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const Sidebar = ({ isOpen, onClose }) => {
    const { t } = useLanguage();

    return (
        <aside
            className={`sidebar ${isOpen ? 'active' : ''}`}
            id="sidebar"
            role="dialog"
            aria-modal={isOpen ? 'true' : undefined}
            aria-label="Navigation menu"
            aria-hidden={!isOpen}
        >
            <div className="sidebar-header">
                <span className="sidebar-title">MENU</span>
                <button id="close-sidebar" className="sidebar-close" onClick={onClose} aria-label="Close menu">
                    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            </div>

            <div className="sidebar-menu">
                {/* Main Navigation */}
                <div className="menu-section">
                    <h3 className="menu-section-title">Navigation</h3>
                    <Link to="/" className="menu-item" onClick={onClose}>{t('home')}</Link>
                    <Link to="/categories" className="menu-item" onClick={onClose}>{t('categories')}</Link>
                    <a
                        href="https://maps.google.com/?q=Gaighata,Baikara,Bongaon,North+24+Parganas,West+Bengal,743245"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="menu-item"
                        onClick={onClose}
                    >
                        {t('visitStore')}
                    </a>
                    <Link to="/tutorials" className="menu-item" onClick={onClose}>{t('tutorials')}</Link>
                    <Link to="/about" className="menu-item" onClick={onClose}>{t('about')}</Link>
                    <Link to="/contact" className="menu-item" onClick={onClose}>{t('contact')}</Link>
                    <Link to="/track-order" className="menu-item" onClick={onClose}>{t('trackOrder')}</Link>
                </div>

                {/* Policies Section */}
                <div className="menu-section">
                    <h3 className="menu-section-title">Policies</h3>
                    <Link to="/terms" className="menu-item menu-item-small" onClick={onClose}>Terms & Conditions</Link>
                    <Link to="/refund" className="menu-item menu-item-small" onClick={onClose}>{t('refund')}</Link>
                    <Link to="/return-policy" className="menu-item menu-item-small" onClick={onClose}>Return Policy</Link>
                    <Link to="/shipping-policy" className="menu-item menu-item-small" onClick={onClose}>Shipping Policy</Link>
                    <Link to="/privacy-policy" className="menu-item menu-item-small" onClick={onClose}>Privacy Policy</Link>
                </div>
            </div>

            <div className="admin-link-container">
                <a href="/admin" className="admin-link" onClick={onClose}>
                    {t('adminPanel')}
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="7" y1="17" x2="17" y2="7"></line>
                        <polyline points="7 7 17 7 17 17"></polyline>
                    </svg>
                </a>
            </div>
        </aside>
    );
};

export default Sidebar;
