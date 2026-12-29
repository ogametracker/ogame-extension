import type { AnomalyItem } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import { getKnownItemPrice, parseItemDuration } from '@ogame-tracker/shared/models/anomalies/itemPrices';

/** price of a metal package, which contains the metal production of one day */
export const metalPackagePrice = 60_000;

/** usual discount in the shop */
export const shopDiscount = 0.3;

/** weaker metal boosters are not worth anything */
const minBoosterPercentage = 40;

export type ItemValueType = 'production' | 'price' | 'missing-price' | 'not-counted';

export interface ItemValue {
    /** of all items, 0 if unknown */
    darkMatter: number;
    metal: number;
    type: ItemValueType;
    /** hours of metal production, only for the type "production" */
    hours: number;
}

export function getItemPrice(item: AnomalyItem): number {
    return item.price ?? getKnownItemPrice(item.name, item.duration) ?? 0;
}

/**
 * Only useful items have a value: finished metal, metal boosters from 40% and fleet slots.
 * Boosters and slots are compared with metal packages by their price.
 */
export function getItemValue(item: AnomalyItem, metalPerDay: number): ItemValue {
    const darkMatter = getItemPrice(item) * item.amount;
    const text = `${item.name} ${item.effect}`;
    const isMetal = /metal/i.test(item.name);

    if (isMetal && !/\d\s*%/.test(text)) {
        const hours =
            [item.effect, item.name, item.duration].map(parseItemDuration).find(h => h > 0)
            ?? (/paket|package|tagesproduktion|daily production/i.test(text) ? 24 : 0);
        if (hours > 0) {
            return { darkMatter, metal: (metalPerDay / 24) * hours * item.amount, type: 'production', hours };
        }
    }

    const percentage = Number(text.match(/(\d+)\s*%/)?.[1] ?? 0);
    const isUseful =
        /(?:flotten|fleet)[-\s]?(?:slot|pl[aä]tz)/i.test(text) || (isMetal && percentage >= minBoosterPercentage);
    if (!isUseful) {
        return { darkMatter, metal: 0, type: 'not-counted', hours: 0 };
    }
    return {
        darkMatter,
        metal: (darkMatter / metalPackagePrice) * metalPerDay,
        type: darkMatter > 0 ? 'price' : 'missing-price',
        hours: 0,
    };
}
