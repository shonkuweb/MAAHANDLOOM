export const DEFAULT_CATEGORIES = [
    {
        name: 'Surat Silk Special',
        slug: 'surat-silk',
        image: '/categories/surat-silk.jpg'
    },
    {
        name: 'Handloom Special',
        slug: 'handloom',
        image: '/categories/handloom-special.png'
    },
    {
        name: 'Shantipuri Special',
        slug: 'shantipuri',
        image: '/categories/shantipuri-special.png'
    }
];

export const SLUG_TO_CATEGORY = DEFAULT_CATEGORIES.reduce((acc, c) => {
    acc[c.slug] = c.name;
    return acc;
}, {});

export function getEffectivePrice(product) {
    const base = Number(product?.price) || 0;
    const discountPercent = Math.min(99, Math.max(0, Number(product?.discount_percent) || 0));
    if (discountPercent <= 0) {
        return { originalPrice: base, finalPrice: base, discountPercent: 0 };
    }
    return {
        originalPrice: base,
        finalPrice: Math.round(base * (1 - discountPercent / 100)),
        discountPercent
    };
}

export function extractYouTubeEmbedUrl(url) {
    if (!url || typeof url !== 'string') return null;
    const trimmed = url.trim();
    if (!trimmed) return null;

    let videoId = null;
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,15})/
    ];
    for (const regex of patterns) {
        const match = trimmed.match(regex);
        if (match?.[1]) {
            videoId = match[1];
            break;
        }
    }
    return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
}

export function getVisibleCategories(products = [], hiddenCategories = []) {
    const hiddenSet = new Set(hiddenCategories || []);
    const knownNames = new Set(DEFAULT_CATEGORIES.map(c => c.name));
    const result = [...DEFAULT_CATEGORIES];

    for (const p of products) {
        if (p.category && !knownNames.has(p.category)) {
            knownNames.add(p.category);
            result.push({
                name: p.category,
                slug: encodeURIComponent(p.category),
                image: p.image || '/categories/handloom-special.png'
            });
        }
    }
    return result.filter(c => !hiddenSet.has(c.name));
}
