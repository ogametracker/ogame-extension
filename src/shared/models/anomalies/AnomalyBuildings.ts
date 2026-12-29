import type { Coordinates } from '../ogame/common/Coordinates';
import type { ResourceType } from '../ogame/resources/ResourceType';

/** ids used by the game */
export enum AnomalyBuildingType {
    anomalyScanner = 45,
    salvageHeadquarters = 4001,
    lithiumLaboratory = 4002,
    metalRecycling = 4003,
    crystalProcessing = 4004,
    analysisCentre = 4005,
    deuteriumTanks = 4006,
    conversionCatalyst = 4007,
}

type AnomalyBuildingCost = Record<ResourceType, number>;

/** costs of level 1, every further level costs 50% more */
export const AnomalyBuildingBaseCosts: Record<AnomalyBuildingType, AnomalyBuildingCost> = {
    [AnomalyBuildingType.anomalyScanner]: { metal: 90, crystal: 45, deuterium: 15 },
    [AnomalyBuildingType.salvageHeadquarters]: { metal: 75_000, crystal: 52_500, deuterium: 22_500 },
    [AnomalyBuildingType.lithiumLaboratory]: { metal: 52_500, crystal: 37_500, deuterium: 37_500 },
    [AnomalyBuildingType.metalRecycling]: { metal: 112_500, crystal: 37_500, deuterium: 18_000 },
    [AnomalyBuildingType.crystalProcessing]: { metal: 37_500, crystal: 67_500, deuterium: 27_000 },
    [AnomalyBuildingType.analysisCentre]: { metal: 67_500, crystal: 37_500, deuterium: 22_500 },
    [AnomalyBuildingType.deuteriumTanks]: { metal: 30_000, crystal: 37_500, deuterium: 45_000 },
    [AnomalyBuildingType.conversionCatalyst]: { metal: 127_500, crystal: 112_500, deuterium: 52_500 },
};

export const AnomalyBuildingTypes = Object.keys(AnomalyBuildingBaseCosts).map(Number) as AnomalyBuildingType[];

export const anomalyBuildingCostFactor = 1.5;

export interface AnomalyBuildingPlanet {
    id: number;
    name: string;
    coordinates: Omit<Coordinates, 'type'>;
    levels: Record<AnomalyBuildingType, number>;
}

/** read from the empire page */
export interface AnomalyBuildings {
    date: number;
    planets: AnomalyBuildingPlanet[];
    /** active boosters in percent */
    boosters: { resources: number; ships: number };
}

export function getAnomalyBuildingCost(type: AnomalyBuildingType, level: number): AnomalyBuildingCost {
    const { metal, crystal, deuterium } = AnomalyBuildingBaseCosts[type];
    const factor = anomalyBuildingCostFactor ** (level - 1);
    return { metal: metal * factor, crystal: crystal * factor, deuterium: deuterium * factor };
}

/** costs of all levels up to the given level */
export function getTotalAnomalyBuildingCost(type: AnomalyBuildingType, level: number): AnomalyBuildingCost {
    const { metal, crystal, deuterium } = AnomalyBuildingBaseCosts[type];
    const factor = (anomalyBuildingCostFactor ** level - 1) / (anomalyBuildingCostFactor - 1);
    return { metal: metal * factor, crystal: crystal * factor, deuterium: deuterium * factor };
}
