import { ResourceType } from '../ogame/resources/ResourceType';
import { ShipType } from '../ogame/ships/ShipType';

export enum AnomalyEventType {
    collection = 'collection',
    scan = 'scan',
    lithiumFind = 'lithium-find',
}

interface AnomalyEventBase<T extends AnomalyEventType> {
    id: string;
    date: number;
    type: T;
}

export interface AnomalyItem {
    name: string;
    amount: number;
    /** in the language of the game, e.g. "+40% more Crystal Mine production on one planet" */
    effect: string;
    duration: string;
    /** regular price in dark matter, unknown for items that were tracked before the price was read */
    price?: number;
}

export interface Anomaly {
    /** in the language of the game */
    name: string;
    level: number;
    stars: number;
    opponent: 'pvp' | 'pve';
    mission: 'combat' | 'delivery';
    waves: number;
    /** only known for scanned anomalies */
    lithiumCost: number | null;
}

export interface AnomalyOtherReward {
    /** null for unknown rewards */
    type: 'lifeform-experience' | 'artifacts' | null;
    name: string;
    amount: number;
}

/** rewards of one or more waves were collected */
export interface AnomalyEventCollection extends AnomalyEventBase<AnomalyEventType.collection> {
    anomalyId: string;
    anomaly: Anomaly | null;
    target: string;
    waves: number;
    lithiumCost: number;
    resources: Record<ResourceType, number>;
    ships: Partial<Record<ShipType, number>>;
    items: AnomalyItem[];
    others: AnomalyOtherReward[];
    /** id of the ingame message about the delivery, set as soon as that message was seen */
    messageId?: number;
    /** only known from the message, i.e. collected without the extension: waves, lithium costs and mission are unknown */
    isFromMessage?: boolean;
}

export interface AnomalyEventScan extends AnomalyEventBase<AnomalyEventType.scan> {
    lithiumCost: number;
    level: number | null;
    /** scanned systems, e.g. "1:100", unknown for older scans */
    area?: { systems: number; from: string; to: string };
    /** all results of the scan */
    anomalies: Anomaly[];
}

/** additional lithium found while collecting rewards */
export interface AnomalyEventLithiumFind extends AnomalyEventBase<AnomalyEventType.lithiumFind> {
    lithium: number;
}

export type AnomalyEvent = AnomalyEventCollection | AnomalyEventScan | AnomalyEventLithiumFind;
