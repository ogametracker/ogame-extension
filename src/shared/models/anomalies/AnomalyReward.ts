import { ResourceType } from '../ogame/resources/ResourceType';
import { ShipType } from '../ogame/ships/ShipType';

export interface AnomalyRewardMission {
    name: string | null;
    level: number | null;
    isPvp: boolean;
}

/** a reward the player collected from an anomaly mission (Project Orion) */
export interface AnomalyReward {
    /** `${anomalyId}-${date}`, there can be multiple (partial) collections per anomaly */
    id: string;
    date: number;

    /** id of the anomaly space object, equals `CombatReport.anomalyId` of combats at this anomaly */
    anomalyId: number;
    mission: AnomalyRewardMission;

    resources: Record<ResourceType, number>;
    ships: Partial<Record<ShipType, number>>;

    /** rewards that could not be recognized (e.g. dark matter, items, artifacts), kept by their displayed name */
    other: { name: string; amount: number }[];

    cost: {
        lithium: number;
        darkMatter: number;
    };
}
