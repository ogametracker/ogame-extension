import { AnomalyBuildingType, getAnomalyBuildingCost } from '@ogame-tracker/shared/models/anomalies/AnomalyBuildings';
import { LifeformTechnologyType } from '@ogame-tracker/shared/models/ogame/lifeforms/LifeformTechnologyType';
import { ResourceType, ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';

// What is the next best upgrade to get more out of the daily lithium?
//
// loot = base × (1 + buildings + booster) × (1 + class bonus × (1 + general enhancement))
//
// The formulas were compared with the values shown in the game. An upgrade always contains all planets with the
// currently lowest level. The best upgrade is the one that is paid off first by its additional loot.

type Cost = Record<ResourceType, number>;

export type RewardCategory = ResourceType | 'ships';

const generalEnhancement = LifeformTechnologyType.mechanGeneralEnhancement;

/** the other two buildings (analysis centre and conversion catalyst) do not increase the loot */
export const AnomalyUpgradeTypes = [
    AnomalyBuildingType.anomalyScanner,
    AnomalyBuildingType.salvageHeadquarters,
    AnomalyBuildingType.lithiumLaboratory,
    AnomalyBuildingType.metalRecycling,
    AnomalyBuildingType.crystalProcessing,
    AnomalyBuildingType.deuteriumTanks,
    generalEnhancement,
] as const;
export type AnomalyUpgradeType = (typeof AnomalyUpgradeTypes)[number];

const categoryByUpgrade: Partial<Record<AnomalyUpgradeType, RewardCategory>> = {
    [AnomalyBuildingType.salvageHeadquarters]: 'ships',
    [AnomalyBuildingType.metalRecycling]: ResourceType.metal,
    [AnomalyBuildingType.crystalProcessing]: ResourceType.crystal,
    [AnomalyBuildingType.deuteriumTanks]: ResourceType.deuterium,
};

/** loot, cashback etc. per building level */
const bonusPerLevel = 0.00_2;

export interface AnomalyUpgradePlanet {
    levels: Record<AnomalyUpgradeType, number>;
    /** factor, e.g. 0.05 for 5% */
    researchDiscount: number;
}

export interface AnomalyUpgradeParameters {
    lithiumPerDay: number;
    /** in MSU or DSU, without items */
    valuePerLithium: number;
    /** share of every category in the value of the rewards, 1 in total */
    shares: Record<RewardCategory, number>;
    /** lithium cashback per spent lithium */
    cashback: number;
    /** factors, e.g. 0.4 for 40% */
    boosters: { resources: number; ships: number };
    isGeneral: boolean;
    /** factor, the general has 100% bonus in PvP missions and 50% in PvE missions */
    pvpShare: number;
    /** factor per level */
    generalBonusPerLevel: number;
}

export interface AnomalyUpgrade {
    type: AnomalyUpgradeType;
    fromLevel: number;
    /** differs from fromLevel if other planets joined after the first levels */
    maxFromLevel: number;
    toLevel: number;
    planetIndices: number[];
    cost: Cost;
    costConverted: number;
    /** additional value per day */
    additionalValue: number;
    days: number;
    /** days of the last level only */
    lastLevelDays: number;
    /** costs of this and all previous upgrades */
    totalCostConverted: number;
    /** value per day after this upgrade */
    valuePerDay: number;
}

type Levels = Record<AnomalyUpgradeType, number[]>;

const sum = (values: number[]) => values.reduce((acc, value) => acc + value, 0);

const addCosts = (a: Cost, b: Cost): Cost => ({
    metal: a.metal + b.metal,
    crystal: a.crystal + b.crystal,
    deuterium: a.deuterium + b.deuterium,
});

function getUpgradeCost(type: AnomalyUpgradeType, level: number, planet: AnomalyUpgradePlanet): Cost {
    if (type != generalEnhancement) {
        return getAnomalyBuildingCost(type as AnomalyBuildingType, level);
    }
    const factor = 1.7 ** (level - 1) * level * (1 - planet.researchDiscount);
    return { metal: 300_000 * factor, crystal: 180_000 * factor, deuterium: 120_000 * factor };
}

export function getNextAnomalyUpgrades(
    planets: AnomalyUpgradePlanet[],
    parameters: AnomalyUpgradeParameters,
    convert: (cost: Cost) => number,
    count: number,
): { valuePerDay: number; upgrades: AnomalyUpgrade[] } {
    const { isGeneral, pvpShare, generalBonusPerLevel, boosters, shares } = parameters;
    const types = AnomalyUpgradeTypes.filter(type => type != generalEnhancement || isGeneral);
    const start = Object.fromEntries(
        AnomalyUpgradeTypes.map(type => [type, planets.map(planet => planet.levels[type])]),
    ) as Levels;

    const getLithiumFactor = (levels: Levels) =>
        sum(levels[AnomalyBuildingType.anomalyScanner].map(level => level * 1.1 ** level));
    const getLootFactor = (levels: Levels, type: AnomalyUpgradeType) =>
        1
        + bonusPerLevel * sum(levels[type])
        + (type == AnomalyBuildingType.salvageHeadquarters ? boosters.ships : boosters.resources);
    const getClassFactor = (levels: Levels, bonus: number) =>
        isGeneral ? 1 + bonus * (1 + generalBonusPerLevel * sum(levels[generalEnhancement])) : 1;
    const getCashbackFactor = (levels: Levels) =>
        1 + bonusPerLevel * sum(levels[AnomalyBuildingType.lithiumLaboratory]);

    function getValuePerDay(levels: Levels): number {
        const classFactor =
            (pvpShare * getClassFactor(levels, 1)) / getClassFactor(start, 1)
            + ((1 - pvpShare) * getClassFactor(levels, 0.5)) / getClassFactor(start, 0.5);
        const lootFactor = sum(
            types
                .filter(type => categoryByUpgrade[type] != null)
                .map(
                    type =>
                        (shares[categoryByUpgrade[type]!] * getLootFactor(levels, type)) / getLootFactor(start, type),
                ),
        );
        const startLithium = getLithiumFactor(start);
        const lithiumFactor = startLithium > 0 ? getLithiumFactor(levels) / startLithium : 1;
        const cashback = 1 + (parameters.cashback * getCashbackFactor(levels)) / getCashbackFactor(start);
        return (
            parameters.lithiumPerDay * lithiumFactor * cashback * parameters.valuePerLithium * lootFactor * classFactor
        );
    }

    const upgrades: AnomalyUpgrade[] = [];
    let levels = start;
    let totalCostConverted = 0;

    // consecutive upgrades of the same building are combined, therefore more steps than upgrades are necessary
    for (let step = 0; step < count * 20; step++) {
        const value = getValuePerDay(levels);
        let best: { upgrade: AnomalyUpgrade; levels: Levels } | null = null;
        for (const type of types) {
            const fromLevel = Math.min(...levels[type]);
            const planetIndices = levels[type].flatMap((level, i) => (level == fromLevel ? [i] : []));
            const nextLevels: Levels = {
                ...levels,
                [type]: levels[type].map(level => (level == fromLevel ? level + 1 : level)),
            };
            const cost = planetIndices
                .map(i => getUpgradeCost(type, fromLevel + 1, planets[i]))
                .reduce(addCosts, { metal: 0, crystal: 0, deuterium: 0 });
            const costConverted = convert(cost);
            const valuePerDay = getValuePerDay(nextLevels);
            const additionalValue = valuePerDay - value;
            const days = costConverted / additionalValue;
            if (additionalValue > 0 && (best == null || days < best.upgrade.days)) {
                const upgrade: AnomalyUpgrade = {
                    type,
                    fromLevel,
                    maxFromLevel: fromLevel,
                    toLevel: fromLevel + 1,
                    planetIndices,
                    cost,
                    costConverted,
                    additionalValue,
                    days,
                    lastLevelDays: days,
                    totalCostConverted: totalCostConverted + costConverted,
                    valuePerDay,
                };
                best = { upgrade, levels: nextLevels };
            }
        }
        if (best == null) {
            break;
        }

        const { upgrade } = best;
        const previous = upgrades.at(-1);
        // scanner and general enhancement are expensive and only combined if the planets are the same
        const isCheap = upgrade.type != AnomalyBuildingType.anomalyScanner && upgrade.type != generalEnhancement;
        const isCombined =
            previous?.type == upgrade.type
            && (isCheap || previous.planetIndices.join() == upgrade.planetIndices.join());
        if (!isCombined && upgrades.length == count) {
            break;
        }

        totalCostConverted = upgrade.totalCostConverted;
        if (previous != null && isCombined) {
            for (const index of upgrade.planetIndices) {
                if (!previous.planetIndices.includes(index)) {
                    previous.planetIndices.push(index);
                    previous.maxFromLevel = Math.max(previous.maxFromLevel, levels[upgrade.type][index]);
                }
            }
            previous.toLevel = upgrade.toLevel;
            previous.cost = addCosts(previous.cost, upgrade.cost);
            previous.costConverted += upgrade.costConverted;
            previous.additionalValue += upgrade.additionalValue;
            previous.days = previous.costConverted / previous.additionalValue;
            previous.lastLevelDays = upgrade.days;
            previous.totalCostConverted = totalCostConverted;
            previous.valuePerDay = upgrade.valuePerDay;
        } else {
            upgrades.push(upgrade);
        }
        levels = best.levels;
    }

    return { valuePerDay: getValuePerDay(start), upgrades };
}

export function getResourceShares(values: Record<RewardCategory, number>): Record<RewardCategory, number> {
    const total = sum(Object.values(values));
    const getShare = (category: RewardCategory) => (total > 0 ? values[category] / total : 0);
    return {
        ...(Object.fromEntries(ResourceTypes.map(resource => [resource, getShare(resource)])) as Cost),
        ships: getShare('ships'),
    };
}
