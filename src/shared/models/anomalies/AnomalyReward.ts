import { Coordinates } from '../ogame/common/Coordinates';
import { ResourceType } from '../ogame/resources/ResourceType';
import { ShipType } from '../ogame/ships/ShipType';

/** reward of an anomaly mission (Project Orion), tracked from the "anomaly reward arrived" message */
export interface AnomalyReward {
    /** message id */
    id: number;
    date: number;

    /** coordinates of the anomaly the reward is from */
    coordinates: Coordinates;

    resources: Record<ResourceType, number>;
    ships: Partial<Record<ShipType, number>>;

    /** rewards that could not be recognized (e.g. dark matter, items, artifacts), kept by their displayed name */
    other: { name: string; amount: number }[];
}
