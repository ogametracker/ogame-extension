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
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { ShipByTypes, ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';
import { multiplyCost } from '@ogame-tracker/shared/models/ogame/common/Cost';
import { createRecord } from '@ogame-tracker/shared/utils/createRecord';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';
import type { AnomalyReward } from '@ogame-tracker/shared/models/anomalies/AnomalyReward';

interface MissionRow {
    date: number;
    mission: string;
    rewards: string;
    lithium: number;
    darkMatter: number;
    lostShips: number;
}

const anomalyRewardStore = useAnomalyRewardStore();

const settingsStore = useSettingsStore();

const loading = ref(true);

/** resource units of the ships lost per anomaly */
const lostResourceUnitsPerAnomaly = ref<Record<number, Record<'metal' | 'crystal' | 'deuterium', number>>>({});

const i18n = computed(() => translations().extension.anomalies.missions);

const columns = computed<GridTableColumn<keyof MissionRow>[]>(() => [
    { key: 'date', label: i18n.value.date, formatter: value => formatDate(value, 'datetime') },
    { key: 'mission', label: i18n.value.mission },
    { key: 'rewards', label: i18n.value.rewards },
    { key: 'lithium', label: i18n.value.lithiumCost, formatter: value => formatNumber(value) },
    { key: 'darkMatter', label: i18n.value.darkMatterCost, formatter: value => formatNumber(value) },
    {
        key: 'lostShips',
        label: `${i18n.value.lostShips} (${settingsStore.settings.conversionRates.mode == 'msu' ? translations().extension.common.msu : translations().extension.common.dsu})`,
        formatter: value => formatNumber(value),
    },
]);

const rows = computed<MissionRow[]>(() => {
    const { factor, deuteriumFactor } = settingsStore.settings.lostShipsResourceUnits;
    const lostFactors = { metal: factor, crystal: factor, deuterium: deuteriumFactor };

    return [...anomalyRewardStore.rewards]
        .sort((a, b) => b.date - a.date)
        .map(reward => {
            const lost = lostResourceUnitsPerAnomaly.value[reward.anomalyId];
            return {
                date: reward.date,
                mission: getMissionLabel(reward),
                rewards: getRewardsLabel(reward),
                lithium: reward.cost.lithium,
                darkMatter: reward.cost.darkMatter,
                lostShips: lost != null ? getMsuOrDsu(lost, lostFactors) : 0,
            };
        });
});

function getMissionLabel(reward: AnomalyReward): string {
    const { name, level, isPvp } = reward.mission;
    const parts = [name ?? i18n.value.unknownMission];
    if (level != null) {
        parts.push(`(${i18n.value.level} ${level})`);
    }
    parts.push(isPvp ? 'PvP' : 'PvE');
    return parts.join(' ');
}

function getRewardsLabel(reward: AnomalyReward): string {
    const resources = ResourceTypes.filter(resource => reward.resources[resource] > 0).map(
        resource => `${translations().extension.resources[resource]}: ${formatNumber(reward.resources[resource])}`,
    );
    const ships = ShipTypes.filter(ship => (reward.ships[ship] ?? 0) > 0).map(
        ship => `${translations().ogame.ships[ship]}: ${formatNumber(reward.ships[ship] ?? 0)}`,
    );
    const other = reward.other.map(item => `${item.name}: ${formatNumber(item.amount)}`);
    return [...resources, ...ships, ...other].join(', ');
}

onMounted(async () => {
    await anomalyRewardStore.ready;

    const db = await getPlayerDatabase(GlobalOgameMetaData);
    const combatReports = await db.getAll('combatReports');

    const result: Record<number, Record<'metal' | 'crystal' | 'deuterium', number>> = {};
    for (const report of combatReports) {
        if (report.anomalyId == null) {
            continue;
        }

        const lost = (result[report.anomalyId] ??= createRecord(ResourceTypes, 0));
        for (const ship of ShipTypes) {
            const resourceUnits = multiplyCost(ShipByTypes[ship].cost, report.lostShips[ship]);
            ResourceTypes.forEach(resource => (lost[resource] += resourceUnits[resource]));
        }
    }
    lostResourceUnitsPerAnomaly.value = result;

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
