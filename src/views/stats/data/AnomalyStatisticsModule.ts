import { addDays, differenceInCalendarDays, format, parseISO, startOfDay, subDays } from 'date-fns';
import { defineStore } from 'pinia';
import { computed, ref, shallowRef, watch } from 'vue';
import {
    AnomalyBuildingType,
    AnomalyBuildingTypes,
    getTotalAnomalyBuildingCost,
} from '@ogame-tracker/shared/models/anomalies/AnomalyBuildings';
import { AnomalyEventType } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import type {
    AnomalyEventCollection,
    AnomalyEventLithiumFind,
    AnomalyEventScan,
} from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import type { PlanetData } from '@ogame-tracker/shared/models/empire/PlanetData';
import type { ExpeditionEvent } from '@ogame-tracker/shared/models/expeditions/ExpeditionEvents';
import { ExpeditionEventType } from '@ogame-tracker/shared/models/expeditions/ExpeditionEventType';
import { PlayerClass } from '@ogame-tracker/shared/models/ogame/classes/PlayerClass';
import { getLifeformTechnologyBonus } from '@ogame-tracker/shared/models/ogame/lifeforms/buildings/getLifeformTechnologyBonus';
import { LifeformTechnologyResearchBuildingsByLifeform } from '@ogame-tracker/shared/models/ogame/lifeforms/buildings/LifeformBuildings';
import { LifeformTechnologyType } from '@ogame-tracker/shared/models/ogame/lifeforms/LifeformTechnologyType';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import type { ResourceType } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';
import type { AnomalySettings } from '@ogame-tracker/shared/models/universe-specific-settings/UniverseSpecificSettings';
import { createRecord } from '@ogame-tracker/shared/utils/createRecord';
import { getItemValue } from '@stats/models/anomalies/itemValue';
import { getNextAnomalyUpgrades, getResourceShares } from '@stats/models/anomalies/upgrades';
import type { AnomalyUpgradeParameters, AnomalyUpgradePlanet } from '@stats/models/anomalies/upgrades';
import { getProductionBreakdowns } from '@stats/models/empire/production';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';
import { isInRange } from '@stats/utils/dateRanges';
import { getShipResources, useAnomalyStore } from './AnomalyDataModule';
import { useEmpireStore } from './EmpireDataModule';
import { useExpeditionStore } from './ExpeditionDataModule';
import { useSettingsStore } from './SettingsDataModule';
import { useUniverseSpecificSettingsStore } from './UniverseSpecificSettingsDataModule';

/** a collection with its values in MSU or DSU */
export interface AnomalyCollection {
    event: AnomalyEventCollection;
    resourceValue: number;
    shipResources: Record<ResourceType, number>;
    shipValue: number;
    ships: number;
    /** 0 if items are not included */
    itemValue: number;
    value: number;
}

export interface AnomalyExpedition {
    event: ExpeditionEvent;
    resources: Record<ResourceType, number>;
    ships: number;
    value: number;
}

/** either one of the configured date ranges or the days "yyyy-MM-dd", empty days are not limited */
export type AnomalyRangeSelection = { index: number } | { from: string; to: string };

const sum = <T>(items: T[], getValue: (item: T) => number) => items.reduce((acc, item) => acc + getValue(item), 0);

const toDayString = (date: number | Date) => format(date, 'yyyy-MM-dd');

/** lithium as reward, usually there is only the separate message about additional lithium */
const getRewardedLithium = ({ others }: AnomalyEventCollection) =>
    sum(
        others.filter(other => /^lithium$/i.test(other.name)),
        other => other.amount,
    );

/** everything that is calculated by the tracked anomaly events and the settings of the player */
export const useAnomalyStatisticsStore = defineStore('anomalyStatistics', () => {
    const anomalyStore = useAnomalyStore();
    const empireStore = useEmpireStore();
    const expeditionStore = useExpeditionStore();
    const settingsStore = useSettingsStore();
    const universeSettingsStore = useUniverseSpecificSettingsStore();

    const settings = computed<AnomalySettings>(() => universeSettingsStore.settings?.anomalies ?? {});
    const includeItems = computed(() => settings.value.includeItems ?? true);
    const includeExpeditions = computed(() => settings.value.includeExpeditions ?? false);

    function updateSettings(changes: Partial<AnomalySettings>) {
        universeSettingsStore.updateSettings({
            ...universeSettingsStore.settings,
            anomalies: { ...settings.value, ...changes },
        });
    }

    // ---------- selected days ----------

    const selection = ref<AnomalyRangeSelection>({ index: 0 });

    function isSelected(date: number): boolean {
        if ('index' in selection.value) {
            const range = settingsStore.settings.dateRanges[selection.value.index];
            return range == null || isInRange(date, range);
        }
        const day = toDayString(date);
        const { from, to } = selection.value;
        return (from == '' || day >= from) && (to == '' || day <= to);
    }

    // ---------- metal production, defines the value of items ----------

    const calculatedMetalPerDay = computed(() => {
        const { empire } = empireStore;
        if (empire == null || Object.keys(empire.planets).length == 0) {
            return 0;
        }
        return Math.max(0, getProductionBreakdowns(empire, empireStore.lifeformExperience).metal.getTotal()) * 24;
    });

    const metalPerDay = computed(() => settings.value.metalPerDay ?? calculatedMetalPerDay.value);

    // ---------- events ----------

    const collections = computed<AnomalyCollection[]>(() =>
        anomalyStore.events
            .filter(event => event.type == AnomalyEventType.collection)
            .map(event => {
                const shipResources = getShipResources(event.ships);
                const resourceValue = getMsuOrDsu(event.resources);
                const shipValue = getMsuOrDsu(shipResources);
                const metal = includeItems.value
                    ? sum(event.items, item => getItemValue(item, metalPerDay.value).metal)
                    : 0;
                const itemValue = getMsuOrDsu({ metal });
                return {
                    event,
                    resourceValue,
                    shipResources,
                    shipValue,
                    ships: sum(ShipTypes, ship => event.ships[ship] ?? 0),
                    itemValue,
                    value: resourceValue + shipValue + itemValue,
                };
            })
            .sort((a, b) => b.event.date - a.event.date),
    );

    const scans = computed<AnomalyEventScan[]>(() =>
        anomalyStore.events.filter(event => event.type == AnomalyEventType.scan).sort((a, b) => b.date - a.date),
    );

    const lithiumFinds = computed<AnomalyEventLithiumFind[]>(() =>
        anomalyStore.events.filter(event => event.type == AnomalyEventType.lithiumFind),
    );

    const rawExpeditions = shallowRef<ExpeditionEvent[]>([]);
    watch(
        () => expeditionStore.count,
        async () => (rawExpeditions.value = await expeditionStore.getRawData()),
        { immediate: true },
    );

    const expeditions = computed<AnomalyExpedition[]>(() =>
        rawExpeditions.value
            .map(event => {
                const fleet = event.type == ExpeditionEventType.fleet ? event.fleet : {};
                const resources =
                    event.type == ExpeditionEventType.resources ? event.resources : createRecord(ResourceTypes, 0);
                const fleetResources = getShipResources(fleet);
                return {
                    event,
                    resources: createRecord(ResourceTypes, res => resources[res] + fleetResources[res]),
                    ships: sum(Object.values(fleet), amount => amount),
                    value: getMsuOrDsu(resources) + getMsuOrDsu(fleetResources),
                };
            })
            .sort((a, b) => b.event.date - a.event.date),
    );

    const selectedCollections = computed(() => collections.value.filter(({ event }) => isSelected(event.date)));
    const selectedScans = computed(() => scans.value.filter(scan => isSelected(scan.date)));
    const selectedLithiumFinds = computed(() => lithiumFinds.value.filter(find => isSelected(find.date)));
    const selectedExpeditions = computed(() => expeditions.value.filter(({ event }) => isSelected(event.date)));

    // ---------- value per lithium ----------

    function getSummary(
        summedCollections: AnomalyCollection[],
        summedScans: AnomalyEventScan[],
        finds: AnomalyEventLithiumFind[],
    ) {
        const lithiumForCollections = sum(summedCollections, ({ event }) => event.lithiumCost);
        const lithiumForScans = sum(summedScans, scan => scan.lithiumCost);
        const value = sum(summedCollections, collection => collection.value);
        // the lithium costs of collections from messages are unknown
        const valueWithCosts = sum(
            summedCollections.filter(({ event }) => !event.isFromMessage),
            collection => collection.value,
        );
        return {
            value,
            valueWithCosts,
            itemValue: sum(summedCollections, collection => collection.itemValue),
            shipValue: sum(summedCollections, collection => collection.shipValue),
            ships: sum(summedCollections, collection => collection.ships),
            /** including ships */
            resources: createRecord(ResourceTypes, res =>
                sum(summedCollections, ({ event, shipResources }) => event.resources[res] + shipResources[res]),
            ),
            waves: sum(summedCollections, ({ event }) => event.waves),
            lithiumForCollections,
            lithiumForScans,
            lithiumCosts: lithiumForCollections + lithiumForScans,
            lithiumIncome:
                sum(finds, find => find.lithium) + sum(summedCollections, ({ event }) => getRewardedLithium(event)),
        };
    }

    const summary = computed(() =>
        getSummary(selectedCollections.value, selectedScans.value, selectedLithiumFinds.value),
    );

    /** collections of the last 7 days or, if there are none, of the last 20 anomalies */
    const recent = computed(() => {
        const withCosts = collections.value.filter(({ event }) => !event.isFromMessage);
        const start = subDays(startOfDay(Date.now()), 6).getTime();

        let isLastWeek = true;
        let recentCollections = withCosts.filter(({ event }) => event.date >= start);
        let recentScans = scans.value.filter(scan => scan.date >= start);
        if (recentCollections.length == 0) {
            isLastWeek = false;
            const ids = [...new Set(withCosts.map(({ event }) => event.anomalyId).filter(id => id != ''))].slice(0, 20);
            recentCollections = withCosts.filter(({ event }) => ids.includes(event.anomalyId));
            const first = Math.min(...recentCollections.map(({ event }) => event.date));
            recentScans = scans.value.filter(scan => scan.date >= first);
        }

        const { value, itemValue, lithiumCosts } = getSummary(recentCollections, recentScans, []);
        const dates = recentCollections.map(({ event }) => event.date);
        return {
            isLastWeek,
            from: Math.min(...dates),
            to: Math.max(...dates),
            collections: recentCollections,
            anomalies: new Set(recentCollections.map(({ event }) => event.anomalyId)).size,
            valuePerLithium: lithiumCosts > 0 ? value / lithiumCosts : 0,
            valuePerLithiumWithoutItems: lithiumCosts > 0 ? (value - itemValue) / lithiumCosts : 0,
        };
    });

    const lithiumPerDay = computed(() => (settings.value.lithiumPerHour ?? 0) * 24);

    const possibleValuePerDay = computed(() => lithiumPerDay.value * recent.value.valuePerLithium);

    // ---------- income per day ----------

    const firstCollection = computed(() => collections.value.at(-1)?.event.date ?? null);

    function getIncome(firstDate: number | null) {
        if (firstDate == null) {
            return { days: 0, value: 0, valuePerDay: 0 };
        }
        const first = startOfDay(firstDate).getTime();
        const days = differenceInCalendarDays(Date.now(), first) + 1;
        const value = sum(
            collections.value.filter(({ event }) => event.date >= first),
            collection => collection.value,
        );
        return { days, value, valuePerDay: days > 0 ? value / days : 0 };
    }

    const totalIncome = computed(() => getIncome(firstCollection.value));

    const itemsSince = computed(() => {
        const first = settings.value.itemsSince ?? '';
        return first != '' ? first : firstCollection.value == null ? '' : toDayString(firstCollection.value);
    });

    const incomeSinceItems = computed(() =>
        getIncome(itemsSince.value == '' ? null : parseISO(itemsSince.value).getTime()),
    );

    // ---------- investment ----------

    const calculatedInvestment = computed(() => {
        const planets = anomalyStore.buildings?.planets ?? [];
        const getCosts = (types: AnomalyBuildingType[]) =>
            sum(planets, planet =>
                sum(types, type => getMsuOrDsu(getTotalAnomalyBuildingCost(type, planet.levels[type]))),
            );
        const scanner = getCosts([AnomalyBuildingType.anomalyScanner]);
        const buildings = getCosts(AnomalyBuildingTypes.filter(type => type != AnomalyBuildingType.anomalyScanner));
        return { scanner, buildings, total: scanner + buildings };
    });

    const investment = computed(() => settings.value.investment ?? calculatedInvestment.value.total);

    const amortization = computed(() => {
        const perDay = possibleValuePerDay.value;
        const reached = totalIncome.value.value;
        const remainingDays =
            investment.value > 0 && perDay > 0 ? Math.max(0, Math.ceil((investment.value - reached) / perDay)) : 0;
        return {
            days: perDay > 0 ? investment.value / perDay : 0,
            percentage: investment.value > 0 ? (100 * reached) / investment.value : 0,
            remainingDays,
            date: addDays(Date.now(), remainingDays),
        };
    });

    // ---------- next upgrades ----------

    const isGeneral = computed(
        () => settings.value.upgrades?.isGeneral ?? empireStore.empire?.playerClass == PlayerClass.general,
    );

    const upgradePlanets = computed<(AnomalyUpgradePlanet & { name: string; generalBonusPerLevel: number })[]>(() => {
        const { empire } = empireStore;
        const type = LifeformTechnologyType.mechanGeneralEnhancement;
        const isExperienceKnown = Object.values(empireStore.lifeformExperience).some(experience => experience > 0);
        const technologyBonus = getLifeformTechnologyBonus({
            ...empire,
            lifeformExperience: empireStore.lifeformExperience,
        });

        return (anomalyStore.buildings?.planets ?? []).map(({ id, name, coordinates, levels }) => {
            const planet = empire.planets[id] as PlanetData | undefined;
            const activeTechnologies = planet?.activeLifeformTechnologies ?? [];
            // the active technologies are unknown until the lifeform page was opened
            const isActive = activeTechnologies.length == 0 || activeTechnologies.includes(type);
            const researchDiscount =
                planet == null
                    ? 0
                    : sum(
                          LifeformTechnologyResearchBuildingsByLifeform[planet.activeLifeform],
                          building =>
                              building.getLifeformTechnologyResearchCostAndTimeReduction(
                                  planet.lifeformBuildings[building.type],
                              ).cost,
                      );
            // most players with these buildings have reached the maximum of 10% by experience
            const bonus = (technologyBonus[id]?.[type] ?? 0) + (isExperienceKnown ? 0 : 0.1);
            return {
                name: `${name} [${coordinates.galaxy}:${coordinates.system}:${coordinates.position}]`,
                levels: { ...levels, [type]: isActive ? (planet?.lifeformTechnologies[type] ?? 0) : 0 },
                researchDiscount,
                generalBonusPerLevel: 0.00_2 * (1 + bonus),
            };
        });
    });

    /** sum of all levels and average per level */
    const generalBonus = computed(() => {
        const type = LifeformTechnologyType.mechanGeneralEnhancement;
        const planets = upgradePlanets.value;
        const levels = sum(planets, planet => planet.levels[type]);
        const total = sum(planets, planet => planet.levels[type] * planet.generalBonusPerLevel);
        const average = sum(planets, planet => planet.generalBonusPerLevel) / Math.max(1, planets.length);
        return { total, perLevel: levels > 0 ? total / levels : average };
    });

    const upgradeParameters = computed<AnomalyUpgradeParameters>(() => {
        const { resourceBooster, shipBooster, pvpShare } = settings.value.upgrades ?? {};
        const active = anomalyStore.buildings?.boosters;

        // a few collections are not representative
        const withCosts = collections.value.filter(({ event }) => !event.isFromMessage);
        const used =
            recent.value.collections.length >= 20
                ? recent.value.collections
                : withCosts.length > 0
                  ? withCosts
                  : collections.value;
        const shares = getResourceShares({
            ...createRecord(ResourceTypes, res =>
                sum(used, ({ event }) => getMsuOrDsu({ [res]: event.resources[res] })),
            ),
            ships: sum(used, collection => collection.shipValue),
        });

        const total = getSummary(withCosts, scans.value, lithiumFinds.value);
        return {
            lithiumPerDay: lithiumPerDay.value,
            valuePerLithium: recent.value.valuePerLithiumWithoutItems,
            shares,
            // unknown without the costs of the collected waves
            cashback: total.lithiumForCollections > 0 ? total.lithiumIncome / total.lithiumCosts : 0,
            boosters: {
                resources: (resourceBooster ?? active?.resources ?? 0) / 100,
                ships: (shipBooster ?? active?.ships ?? 0) / 100,
            },
            isGeneral: isGeneral.value,
            pvpShare: (pvpShare ?? 95) / 100,
            generalBonusPerLevel: generalBonus.value.perLevel,
        };
    });

    const upgradeCount = computed(() => settings.value.upgrades?.count ?? 5);

    const nextUpgrades = computed(() => {
        const { lithiumPerDay: lithium, valuePerLithium, shares } = upgradeParameters.value;
        const canCalculate = upgradePlanets.value.length > 0 && Object.values(shares).some(share => share > 0);
        // both values only scale the result, the best order is the same without them
        return canCalculate
            ? getNextAnomalyUpgrades(
                  upgradePlanets.value,
                  { ...upgradeParameters.value, lithiumPerDay: lithium || 1, valuePerLithium: valuePerLithium || 1 },
                  cost => getMsuOrDsu(cost),
                  upgradeCount.value,
              )
            : null;
    });

    return {
        settings,
        includeItems,
        includeExpeditions,
        updateSettings,

        selection,

        calculatedMetalPerDay,
        metalPerDay,

        collections,
        scans,
        expeditions,
        selectedCollections,
        selectedScans,
        selectedLithiumFinds,
        selectedExpeditions,

        summary,
        recent,
        lithiumPerDay,
        possibleValuePerDay,

        firstCollection,
        totalIncome,
        itemsSince,
        incomeSinceItems,

        calculatedInvestment,
        investment,
        amortization,

        upgradePlanets,
        generalBonus,
        isGeneral,
        upgradeParameters,
        upgradeCount,
        nextUpgrades,

        getSummary,
    };
});
