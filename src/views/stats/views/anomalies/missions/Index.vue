<template>
    <LoadingSpinner v-if="loading" />
    <div v-else-if="rows.length == 0" class="no-rewards" v-text="i18n.noRewardsTracked" />
    <GridTable v-else :columns="columns" :items="rows" sticky="0" row-borders class="missions-table" />
</template>

<script setup lang="ts">
import GridTable from '@stats/components/common/GridTable.vue';
import type { GridTableColumn } from '@stats/components/common/GridTable.vue';
import LoadingSpinner from '@stats/components/common/LoadingSpinner.vue';
import { computed, onMounted, ref } from 'vue';
import { formatDate, formatNumber, translations } from '@stats/i18n';
import { useAnomalyRewardStore } from '@stats/data/AnomalyRewardDataModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import { GlobalOgameMetaData } from '@stats/data/global';
import { getPlayerDatabase } from '@ogame-tracker/shared/db/access';
import { ResourceType, ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { ShipType } from '@ogame-tracker/shared/models/ogame/ships/ShipType';
import { ShipByTypes, ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';
import { multiplyCost } from '@ogame-tracker/shared/models/ogame/common/Cost';
import type { Coordinates } from '@ogame-tracker/shared/models/ogame/common/Coordinates';
import { createRecord } from '@ogame-tracker/shared/utils/createRecord';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';
import type { AnomalyReward } from '@ogame-tracker/shared/models/anomalies/AnomalyReward';
import type { AnomalyMission } from '@ogame-tracker/shared/models/anomalies/AnomalyMission';

interface MissionRow {
    date: number;
    mission: string;
    coordinates: string;
    rewards: string;
    lithium: number;
    darkMatter: number;
    lostShips: number;
}

interface MissionSummary {
    date: number;
    name: string | null;
    level: number | null;
    isPvp: boolean | null;
    coordinates: Coordinates | null;
    resources: Record<ResourceType, number>;
    ships: Record<ShipType, number>;
    other: Record<string, number>;
    lithium: number;
    darkMatter: number;
    lostResourceUnits: Record<ResourceType, number>;
}

const anomalyRewardStore = useAnomalyRewardStore();

const settingsStore = useSettingsStore();

const loading = ref(true);

/** resource units of the ships lost per anomaly */
const lostResourceUnitsPerAnomaly = ref<Record<number, Record<ResourceType, number>>>({});

/** anomalies known from combat reports, these also contain the anomaly id and position */
const combatAnomalies = ref<AnomalyMission[]>([]);

/** all anomalies with known id and position, from "fleet is holding" messages and combat reports */
const knownAnomalies = computed<AnomalyMission[]>(() => {
    const result: Record<number, AnomalyMission> = {};
    for (const anomaly of [...anomalyRewardStore.missions, ...combatAnomalies.value]) {
        const known = result[anomaly.anomalyId];
        result[anomaly.anomalyId] = {
            ...(known ?? anomaly),
            name: known?.name ?? anomaly.name,
            date: Math.min(known?.date ?? anomaly.date, anomaly.date),
        };
    }
    return Object.values(result);
});

const i18n = computed(() => translations().extension.anomalies.missions);

const columns = computed<GridTableColumn<keyof MissionRow>[]>(() => [
    { key: 'date', label: i18n.value.date, formatter: value => formatDate(value, 'datetime') },
    { key: 'mission', label: i18n.value.mission },
    { key: 'coordinates', label: '' },
    { key: 'rewards', label: i18n.value.rewards },
    { key: 'lithium', label: i18n.value.lithiumCost, formatter: value => formatNumber(value) },
    { key: 'darkMatter', label: i18n.value.darkMatterCost, formatter: value => formatNumber(value) },
    {
        key: 'lostShips',
        label: `${i18n.value.lostShips} (${settingsStore.settings.conversionRates.mode == 'msu' ? translations().extension.common.msu : translations().extension.common.dsu})`,
        formatter: value => formatNumber(value),
    },
]);

const missionsByAnomaly = computed(() => {
    const summaries: Record<string, MissionSummary> = {};
    const getSummary = (key: string, date: number) => {
        const summary = (summaries[key] ??= {
            date,
            name: null,
            level: null,
            isPvp: null,
            coordinates: null,
            resources: createRecord(ResourceTypes, 0),
            ships: createRecord(ShipTypes, 0),
            other: {},
            lithium: 0,
            darkMatter: 0,
            lostResourceUnits: createRecord(ResourceTypes, 0),
        });
        summary.date = Math.min(summary.date, date);
        return summary;
    };

    for (const anomaly of knownAnomalies.value) {
        const summary = getSummary(`${anomaly.anomalyId}`, anomaly.date);
        summary.name = anomaly.name;
        summary.coordinates = anomaly.coordinates;
    }

    for (const cost of anomalyRewardStore.costs) {
        const summary = getSummary(`${cost.anomalyId}`, cost.date);
        summary.name ??= cost.mission.name;
        summary.level ??= cost.mission.level;
        summary.isPvp ??= cost.mission.isPvp;
        summary.lithium += cost.lithium;
        summary.darkMatter += cost.darkMatter;
    }

    for (const reward of anomalyRewardStore.rewards) {
        const mission = findMission(reward, knownAnomalies.value);
        const { galaxy, system, position } = reward.coordinates;
        const summary = getSummary(
            mission != null ? `${mission.anomalyId}` : `${galaxy}:${system}:${position}`,
            reward.date,
        );
        summary.coordinates ??= reward.coordinates;

        ResourceTypes.forEach(resource => (summary.resources[resource] += reward.resources[resource]));
        ShipTypes.forEach(ship => (summary.ships[ship] += reward.ships[ship] ?? 0));
        reward.other.forEach(item => (summary.other[item.name] = (summary.other[item.name] ?? 0) + item.amount));
    }

    // summaries of known anomalies are keyed by the anomaly id, which combat reports use as well
    for (const [key, summary] of Object.entries(summaries)) {
        summary.lostResourceUnits =
            lostResourceUnitsPerAnomaly.value[parseInt(key, 10)] ?? createRecord(ResourceTypes, 0);
    }

    return Object.values(summaries);
});

/** rewards only know the position of the anomaly, so the latest anomaly at this position before the reward is used */
function findMission(reward: AnomalyReward, missions: AnomalyMission[]): AnomalyMission | null {
    const { galaxy, system, position } = reward.coordinates;
    return (
        missions
            .filter(
                mission =>
                    mission.coordinates.galaxy == galaxy
                    && mission.coordinates.system == system
                    && mission.coordinates.position == position
                    && mission.date <= reward.date,
            )
            .sort((a, b) => b.date - a.date)[0] ?? null
    );
}

const rows = computed<MissionRow[]>(() => {
    const { factor, deuteriumFactor } = settingsStore.settings.lostShipsResourceUnits;
    const lostFactors = { metal: factor, crystal: factor, deuterium: deuteriumFactor };

    return missionsByAnomaly.value
        .sort((a, b) => b.date - a.date)
        .map(summary => ({
            date: summary.date,
            mission: getMissionLabel(summary),
            coordinates:
                summary.coordinates != null
                    ? `[${summary.coordinates.galaxy}:${summary.coordinates.system}:${summary.coordinates.position}]`
                    : '',
            rewards: getRewardsLabel(summary),
            lithium: summary.lithium,
            darkMatter: summary.darkMatter,
            lostShips: getMsuOrDsu(summary.lostResourceUnits, lostFactors),
        }));
});

function getMissionLabel({ name, level, isPvp }: MissionSummary): string {
    const parts = [name ?? i18n.value.unknownMission];
    if (level != null) {
        parts.push(`(${i18n.value.level} ${level})`);
    }
    if (isPvp != null) {
        parts.push(isPvp ? 'PvP' : 'PvE');
    }
    return parts.join(' ');
}

function getRewardsLabel(summary: MissionSummary): string {
    const resources = ResourceTypes.filter(resource => summary.resources[resource] > 0).map(
        resource => `${translations().extension.resources[resource]}: ${formatNumber(summary.resources[resource])}`,
    );
    const ships = ShipTypes.filter(ship => summary.ships[ship] > 0).map(
        ship => `${translations().ogame.ships[ship]}: ${formatNumber(summary.ships[ship])}`,
    );
    const other = Object.entries(summary.other).map(([name, amount]) => `${name}: ${formatNumber(amount)}`);
    return [...resources, ...ships, ...other].join(', ');
}

onMounted(async () => {
    await anomalyRewardStore.ready;

    const db = await getPlayerDatabase(GlobalOgameMetaData);
    const combatReports = await db.getAll('combatReports');

    const result: Record<number, Record<ResourceType, number>> = {};
    const anomalies: AnomalyMission[] = [];
    for (const report of combatReports) {
        if (report.anomalyId == null) {
            continue;
        }

        anomalies.push({
            anomalyId: report.anomalyId,
            date: report.date,
            coordinates: report.coordinates,
            name: null,
        });

        const lost = (result[report.anomalyId] ??= createRecord(ResourceTypes, 0));
        for (const ship of ShipTypes) {
            const resourceUnits = multiplyCost(ShipByTypes[ship].cost, report.lostShips[ship]);
            ResourceTypes.forEach(resource => (lost[resource] += resourceUnits[resource]));
        }
    }
    lostResourceUnitsPerAnomaly.value = result;
    combatAnomalies.value = anomalies;

    loading.value = false;
});
</script>

<style lang="scss" scoped>
.no-rewards {
    padding: 16px;
}

.missions-table {
    max-height: 100%;
}
</style>
