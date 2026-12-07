import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const Footer = () => {
    const { t } = useLanguage();
    return (
        <footer className="footer">
            <div className="footer-container">
                {/* Brand Section */}
                <div className="footer-section footer-brand">
                    <div className="footer-logo-lockup">
                        <img src="/indrita-logo.png" alt="Indrita Fabrics emblem" className="footer-logo-img" />
                        <h2 className="footer-logo">Indrita Fabrics</h2>
                    </div>
                    <p className="footer-tagline">Weaving Tradition with Elegance</p>
                    <p className="footer-description">
                        Authentic handloom sarees crafted by skilled artisans. Experience the beauty of traditional Indian textiles.
                    </p>
                </div>

                {/* Quick Links */}
                <div className="footer-section">
                    <h3 className="footer-heading">{t('quickLinks')}</h3>
                    <ul className="footer-links">
                        <li><Link to="/">{t('home')}</Link></li>
                        <li><Link to="/categories">{t('categories')}</Link></li>
                        <li>
                            <a href="https://maps.google.com/?q=Gaighata,Baikara,Bongaon,North+24+Parganas,West+Bengal,743245" target="_blank" rel="noopener noreferrer">
                                {t('visitStore')}
                            </a>
                        </li>
                        <li><Link to="/tutorials">{t('tutorials')}</Link></li>
                        <li><Link to="/about">{t('about')}</Link></li>
                        <li><Link to="/contact">{t('contact')}</Link></li>
                    </ul>
                </div>

                {/* Policies */}
                <div className="footer-section">
                    <h3 className="footer-heading">{t('customerCare')}</h3>
                    <ul className="footer-links">
                        <li><Link to="/track-order">{t('trackOrder')}</Link></li>
                        <li><Link to="/refund">{t('refund')}</Link></li>
                        <li><Link to="/terms">Terms & Conditions</Link></li>
                        <li><Link to="/return-policy">Return Policy</Link></li>
                        <li><Link to="/shipping-policy">Shipping Policy</Link></li>
                        <li><Link to="/privacy-policy">Privacy Policy</Link></li>
                    </ul>
                </div>

                {/* Contact Info */}
                <div className="footer-section">
                    <h3 className="footer-heading">Contact Us</h3>
                    <ul className="footer-contact">
                        <li>
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                            </svg>
                            <a href="tel:+919800131516">+91 98001 31516</a>
                        </li>
                        <li>
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                                <polyline points="22,6 12,13 2,6"></polyline>
                            </svg>
                            <a href="mailto:indritafabrics@gmail.com">indritafabrics@gmail.com</a>
                        </li>
                        <li style={{ alignItems: 'flex-start' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginTop: '4px' }}>
                                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                                <circle cx="12" cy="10" r="3"></circle>
                            </svg>
                            <span>Gaighata, Baikara, Bongaon, North 24 Parganas, West Bengal, 743245</span>
                        </li>
                    </ul>

                    <div className="footer-social">
                        <a href="tel:+919800131516" className="social-icon" aria-label="Call Indrita Fabrics">
                            <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                            </svg>
                        </a>
                        <Link to="/contact" className="social-icon" aria-label="Message Us">
                            <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                                <polyline points="22,6 12,13 2,6"></polyline>
                            </svg>
                        </Link>
                        <Link to="/tutorials" className="social-icon" aria-label="Watch Video Tutorials">
                            <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"></path>
                                <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"></polygon>
                            </svg>
                        </Link>
                    </div>
                </div>
            </div>

            {/* Copyright Bar */}
            <div className="footer-bottom">
                <p>&copy; {new Date().getFullYear()} Indrita Fabrics. All rights reserved.</p>
                <p className="footer-credit">Handcrafted with care | Free Shipping Across India</p>
            </div>
        </footer>
    );
};

export default Footer;
