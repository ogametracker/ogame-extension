import type { AnomalyCollection } from '@stats/data/AnomalyStatisticsModule';
import { formatDate, getLanguage, translations } from '@stats/i18n';
import { getItemValue, shopDiscount } from '@stats/models/anomalies/itemValue';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';
import { LanguageKey } from '@ogame-tracker/shared/i18n/LanguageKey';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { getRewards } from './getRewardTexts';

/** oldest collection first, one column per reward */
export function getAnomalyCsv(collections: AnomalyCollection[], metalPerDay: number, unit: string): string {
    const { common, orion, resources } = translations().extension;
    const { table, tiles } = orion;
    const names = [...new Set(collections.flatMap(({ event }) => getRewards(event).map(reward => reward.name)))];
    const header = [
        common.date,
        orion.mission,
        table.target,
        orion.collectedWaves,
        ...names,
        ...ResourceTypes.map(resource => `${common.sum} ${resources[resource]}`),
        `${orion.value} (${unit})`,
        tiles.lithiumCosts,
        table.price,
        table.discountedPrice,
        `${orion.items} (${unit})`,
    ];

    const rows = [...collections].reverse().map(({ event, shipResources, value }) => {
        const amounts = new Map<string, number>();
        getRewards(event).forEach(({ name, amount }) => amounts.set(name, (amounts.get(name) ?? 0) + amount));
        const items = event.items.map(item => getItemValue(item, metalPerDay));
        const darkMatter = items.reduce((acc, item) => acc + item.darkMatter, 0);
        const metal = items.reduce((acc, item) => acc + item.metal, 0);
        return [
            formatDate(event.date, 'datetime'),
            event.anomaly?.name ?? event.anomalyId,
            event.target,
            event.waves,
            ...names.map(name => amounts.get(name) ?? 0),
            ...ResourceTypes.map(resource => Math.round(event.resources[resource] + shipResources[resource])),
            Math.round(value),
            event.isFromMessage ? '' : event.lithiumCost,
            darkMatter,
            Math.round(darkMatter * (1 - shopDiscount)),
            Math.round(getMsuOrDsu({ metal })),
        ];
    });

    // Excel expects a semicolon if the comma is the decimal separator
    const separator = getLanguage() == LanguageKey.en ? ',' : ';';
    return (
        '\uFEFF'
        + [header, ...rows]
            .map(row => row.map(cell => `"${`${cell}`.replace(/"/g, '""')}"`).join(separator))
            .join('\r\n')
    );
}
