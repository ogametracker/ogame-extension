import { Coordinates } from '../ogame/common/Coordinates';
import { ResourceType } from '../ogame/resources/ResourceType';

export interface DebrisFieldReport {
    date: number;
    id: number;
    [ResourceType.metal]: number;
    [ResourceType.crystal]: number;
    [ResourceType.deuterium]?: number;

    isExpeditionDebrisField?: boolean;

    /** `undefined` for reports tracked before the coordinates were saved */
    coordinates?: Coordinates;

    /** content of the debris field when the fleet arrived, `undefined` for older reports */
    availableResources?: Record<ResourceType, number>;
}
