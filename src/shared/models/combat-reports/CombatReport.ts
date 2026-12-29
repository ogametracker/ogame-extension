import { Coordinates } from '../ogame/common/Coordinates';
import { ResourceType } from '../ogame/resources/ResourceType';
import { ShipType } from '../ogame/ships/ShipType';
import { CombatResultType } from './CombatResultType';

export interface CombatReport {
    date: number;
    id: number;

    coordinates: Coordinates;
    result: CombatResultType;
    lostShips: Record<ShipType, number>;

    debrisField: {
        [ResourceType.metal]: number;
        [ResourceType.crystal]: number;
        [ResourceType.deuterium]?: number;
    };

    /**
     * parts of the debris field collected by reapers in the combat, `undefined` for older reports.
     * `byPlayer` is 0 if it is unknown whether the reapers belong to the player.
     */
    collectedByReapers?: {
        total: Record<ResourceType, number>;
        byPlayer: Record<ResourceType, number>;
    };

    loot: {
        [ResourceType.metal]: number;
        [ResourceType.crystal]: number;
        [ResourceType.deuterium]: number;
    };

    isExpedition: boolean;

    /** `undefined` for reports tracked before anomalies were supported */
    isAnomaly?: boolean;
}
