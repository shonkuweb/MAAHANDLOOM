import React, { createContext, useContext, useEffect, useState } from 'react';

const TRANSLATIONS = {
    en: {
        home: 'Home',
        categories: 'Categories',
        visitStore: 'Visit Our Store',
        tutorials: 'Video Tutorials',
        about: 'About Us',
        contact: 'Contact Us',
        refund: 'Refund & Return',
        trackOrder: 'Track Your Order',
        adminPanel: 'Admin Panel',
        searchPlaceholder: 'Search products...',
        filterSorting: 'FILTER & SORTING',
        yourCart: 'YOUR CART',
        cartEmpty: 'Your cart is empty',
        checkout: 'CHECKOUT',
        add: 'ADD',
        addToCart: 'Add to Cart',
        buyNow: 'Buy Now',
        outOfStock: 'Out of Stock',
        inStock: 'In Stock',
        youMayAlsoLike: 'You May Also Like',
        viewProduct: 'View Product',
        viewMoreTutorials: 'View More Tutorials & Video Guides',
        shippingDetails: 'Shipping Details',
        orderSummary: 'Order Summary',
        checkService: 'Check Service',
        payNow: 'PAY NOW',
        trackBtn: 'TRACK',
        quickLinks: 'Quick Links',
        customerCare: 'Customer Care',
        stayConnected: 'Stay Connected',
        sendMessage: 'Send Message'
    },
    hi: {
        home: 'होम',
        categories: 'श्रेणियाँ',
        visitStore: 'हमारे स्टोर पर जाएँ',
        tutorials: 'वीडियो ट्यूटोरियल',
        about: 'हमारे बारे में',
        contact: 'संपर्क करें',
        refund: 'रिफंड और रिटर्न',
        trackOrder: 'ऑर्डर ट्रैक करें',
        adminPanel: 'एडमिन पैनल',
        searchPlaceholder: 'उत्पाद खोजें...',
        filterSorting: 'फ़िल्टर और सॉर्टिंग',
        yourCart: 'आपका कार्ट',
        cartEmpty: 'आपका कार्ट खाली है',
        checkout: 'चेकआउट',
        add: 'जोड़ें',
        addToCart: 'कार्ट में जोड़ें',
        buyNow: 'अभी खरीदें',
        outOfStock: 'स्टॉक समाप्त',
        inStock: 'उपलब्ध',
        youMayAlsoLike: 'आपको यह भी पसंद आ सकता है',
        viewProduct: 'उत्पाद देखें',
        viewMoreTutorials: 'और वीडियो ट्यूटोरियल व गाइड देखें',
        shippingDetails: 'शिपिंग विवरण',
        orderSummary: 'ऑर्डर सारांश',
        checkService: 'सेवा जाँचें',
        payNow: 'अभी भुगतान करें',
        trackBtn: 'ट्रैक करें',
        quickLinks: 'त्वरित लिंक',
        customerCare: 'ग्राहक सेवा',
        stayConnected: 'जुड़े रहें',
        sendMessage: 'संदेश भेजें'
    },
    bn: {
        home: 'হোম',
        categories: 'ক্যাটাগরি',
        visitStore: 'আমাদের দোকানে আসুন',
        tutorials: 'ভিডিও টিউটোরিয়াল',
        about: 'আমাদের সম্পর্কে',
        contact: 'যোগাযোগ করুন',
        refund: 'রিফান্ড ও রিটার্ন',
        trackOrder: 'অর্ডার ট্র্যাক করুন',
        adminPanel: 'অ্যাডমিন প্যানেল',
        searchPlaceholder: 'পণ্য খুঁজুন...',
        filterSorting: 'ফিল্টার ও সর্টিং',
        yourCart: 'আপনার কার্ট',
        cartEmpty: 'আপনার কার্ট খালি',
        checkout: 'চেকআউট',
        add: 'যোগ করুন',
        addToCart: 'কার্টে যোগ করুন',
        buyNow: 'এখনই কিনুন',
        outOfStock: 'স্টক শেষ',
        inStock: 'স্টকে আছে',
        youMayAlsoLike: 'আপনার আরও পছন্দ হতে পারে',
        viewProduct: 'পণ্য দেখুন',
        viewMoreTutorials: 'আরও ভিডিও টিউটোরিয়াল ও গাইড দেখুন',
        shippingDetails: 'শিপিং বিবরণ',
        orderSummary: 'অর্ডার সারাংশ',
        checkService: 'সার্ভিস যাচাই',
        payNow: 'এখনই পেমেন্ট করুন',
        trackBtn: 'ট্র্যাক',
        quickLinks: 'দ্রুত লিংক',
        customerCare: 'গ্রাহক সেবা',
        stayConnected: 'যুক্ত থাকুন',
        sendMessage: 'বার্তা পাঠান'
    }
};

const LanguageContext = createContext();

export const useLanguage = () => useContext(LanguageContext);

export const LanguageProvider = ({ children }) => {
    const [lang, setLang] = useState(() => localStorage.getItem('site_lang') || 'en');

    useEffect(() => {
        localStorage.setItem('site_lang', lang);
    }, [lang]);

    const t = (key) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key;

    return (
        <LanguageContext.Provider value={{ lang, setLang, t }}>
            {children}
        </LanguageContext.Provider>
    );
};
