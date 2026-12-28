import { ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';
import type { ShipType } from '@ogame-tracker/shared/models/ogame/ships/ShipType';
import type { AnomalyCollection } from '@stats/data/AnomalyStatisticsModule';

/** all collected waves of the same anomaly */
export interface AnomalyGroup {
    id: string;
    name: string | null;
    target: string;
    firstDate: number;
    lastDate: number;
    collections: number;
    waves: number;
    resourceValue: number;
    shipValue: number;
    itemValue: number;
    value: number;
    /** without collections from messages, because their lithium costs are unknown */
    valueWithCosts: number;
    lithium: number;
    ships: Partial<Record<ShipType, number>>;
    shipCount: number;
}

/** newest collection first */
export function groupCollections(collections: AnomalyCollection[]): AnomalyGroup[] {
    const groups = new Map<string, AnomalyGroup>();
    for (const { event, resourceValue, shipValue, itemValue, value, ships } of collections) {
        let group = groups.get(event.anomalyId);
        if (group == null) {
            group = {
                id: event.anomalyId,
                name: null,
                target: event.target,
                firstDate: event.date,
                lastDate: event.date,
                collections: 0,
                waves: 0,
                resourceValue: 0,
                shipValue: 0,
                itemValue: 0,
                value: 0,
                valueWithCosts: 0,
                lithium: 0,
                ships: {},
                shipCount: 0,
            };
            groups.set(event.anomalyId, group);
        }
        group.name ??= event.anomaly?.name ?? null;
        group.firstDate = Math.min(group.firstDate, event.date);
        group.lastDate = Math.max(group.lastDate, event.date);
        group.collections++;
        group.waves += event.waves;
        group.resourceValue += resourceValue;
        group.shipValue += shipValue;
        group.itemValue += itemValue;
        group.value += value;
        group.valueWithCosts += event.isFromMessage ? 0 : value;
        group.lithium += event.lithiumCost;
        group.shipCount += ships;
        for (const ship of ShipTypes) {
            if (event.ships[ship]) {
                group.ships[ship] = (group.ships[ship] ?? 0) + event.ships[ship];
            }
        }
    }
    return [...groups.values()];
}
