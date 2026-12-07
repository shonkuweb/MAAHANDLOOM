export const DEFAULT_ORDER_RULES = {
    minOrderQty: 1,
    deliveryChargeFlat: 0,
    deliveryChargePerItem: 0,
    deliveryChargeMode: 'flat', // 'flat' | 'per_item'
    freeDeliveryEnabled: false,
    freeDeliveryStart: '',
    freeDeliveryEnd: ''
};

export const DEFAULT_SITE_SETTINGS = {
    order_rules: DEFAULT_ORDER_RULES,
    hero_video: { youtubeUrl: '' },
    category_visibility: { hiddenCategories: [] }
};

export function getEffectivePrice(product) {
    const basePrice = Number(product?.price) || 0;
    const discountPercent = Math.min(99, Math.max(0, Number(product?.discount_percent) || 0));
    if (discountPercent <= 0) {
        return { originalPrice: basePrice, finalPrice: basePrice, discountPercent: 0 };
    }
    const finalPrice = Math.round(basePrice * (1 - discountPercent / 100));
    return { originalPrice: basePrice, finalPrice, discountPercent };
}

function matchesCondition(amount, operator, minAmount, maxAmount) {
    const min = Number(minAmount) || 0;
    const hasMax = maxAmount !== null && maxAmount !== undefined && maxAmount !== '';
    const max = hasMax ? Number(maxAmount) : null;

    let passesPrimary = false;
    switch (operator) {
        case '>':
            passesPrimary = amount > min;
            break;
        case '<=':
            passesPrimary = amount <= min;
            break;
        case '<':
            passesPrimary = amount < min;
            break;
        case '>=':
        default:
            passesPrimary = amount >= min;
            break;
    }
    if (!passesPrimary) return false;
    if (max !== null && !Number.isNaN(max) && max > 0) {
        return amount <= max;
    }
    return true;
}

export function isFreeDeliveryWindowActive(orderRules, now = new Date()) {
    if (!orderRules?.freeDeliveryEnabled) return false;
    const start = orderRules.freeDeliveryStart ? new Date(orderRules.freeDeliveryStart) : null;
    const end = orderRules.freeDeliveryEnd ? new Date(orderRules.freeDeliveryEnd) : null;
    if (start && !Number.isNaN(start.getTime()) && now < start) return false;
    if (end && !Number.isNaN(end.getTime()) && now > end) return false;
    return true;
}

/**
 * Computes totals, applicable discount rules, shipping fees, and minimum order check.
 */
export function calculateCheckoutSummary(items, discountRules = [], orderRules = DEFAULT_ORDER_RULES) {
    const rules = { ...DEFAULT_ORDER_RULES, ...(orderRules || {}) };
    const totalQty = items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
    const subtotal = items.reduce((sum, item) => sum + ((Number(item.price) || 0) * (Number(item.qty) || 0)), 0);

    let totalDiscount = 0;
    let freeDeliveryFromRule = false;
    const appliedDiscounts = [];

    for (const rule of discountRules) {
        if (!rule || !rule.enabled) continue;
        const cat = rule.category || 'all';
        const matchingSubtotal = cat === 'all'
            ? subtotal
            : items
                .filter(i => (i.category || '') === cat)
                .reduce((sum, i) => sum + ((Number(i.price) || 0) * (Number(i.qty) || 0)), 0);

        if (matchingSubtotal <= 0) continue;
        if (!matchesCondition(matchingSubtotal, rule.operator, rule.min_amount, rule.max_amount)) continue;

        const val = Number(rule.discount_value) || 0;
        if (rule.discount_type === 'free_delivery') {
            freeDeliveryFromRule = true;
            appliedDiscounts.push({ id: rule.id, name: rule.name, type: 'free_delivery', amount: 0 });
        } else if (rule.discount_type === 'percent') {
            const disc = Math.round((matchingSubtotal * val) / 100);
            if (disc > 0) {
                totalDiscount += disc;
                appliedDiscounts.push({ id: rule.id, name: rule.name, type: 'percent', value: val, amount: disc });
            }
        } else if (rule.discount_type === 'fixed') {
            const disc = Math.min(matchingSubtotal, val);
            if (disc > 0) {
                totalDiscount += disc;
                appliedDiscounts.push({ id: rule.id, name: rule.name, type: 'fixed', value: val, amount: disc });
            }
        }
    }

    totalDiscount = Math.min(subtotal, Math.round(totalDiscount));
    const discountedSubtotal = Math.max(0, subtotal - totalDiscount);

    const freeWindowActive = isFreeDeliveryWindowActive(rules);
    let baseShipping = 0;
    if (rules.deliveryChargeMode === 'per_item') {
        baseShipping = (Number(rules.deliveryChargePerItem) || 0) * totalQty;
    } else {
        baseShipping = Number(rules.deliveryChargeFlat) || 0;
    }

    const shippingFee = (freeWindowActive || freeDeliveryFromRule || totalQty === 0)
        ? 0
        : Math.round(baseShipping);

    const grandTotal = Math.max(0, Math.round(discountedSubtotal + shippingFee));
    const minOrderQty = Math.max(1, parseInt(rules.minOrderQty, 10) || 1);
    const meetsMinOrder = totalQty >= minOrderQty;

    return {
        totalQty,
        subtotal: Math.round(subtotal),
        discountAmount: totalDiscount,
        appliedDiscounts,
        shippingFee,
        freeDeliveryReason: freeWindowActive ? 'window' : (freeDeliveryFromRule ? 'rule' : null),
        grandTotal,
        minOrderQty,
        meetsMinOrder
    };
}
