import { Coordinates } from '../ogame/common/Coordinates';

/** an anomaly the player held a fleet at, tracked from the "fleet is holding" message */
export interface AnomalyMission {
    /** id of the anomaly space object, equals `CombatReport.anomalyId` and `AnomalyCost.anomalyId` */
    anomalyId: number;
    /** date of the first known holding message */
    date: number;
    coordinates: Coordinates;
    /** only known for some mission types */
    name: string | null;
}
