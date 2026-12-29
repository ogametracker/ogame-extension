<template>
    <div class="missions">
        <div class="filter">
            <span v-text="translations().extension.orion.level" />
            <input type="number" min="1" :placeholder="translations().extension.orion.from" v-model="minLevel" />
            <span>–</span>
            <input type="number" min="1" :placeholder="translations().extension.orion.to" v-model="maxLevel" />
            <span v-text="translations().extension.orion.missionsInfo" class="info" />
        </div>

        <span v-if="rows.length == 0" v-text="translations().extension.orion.noData" />
        <GridTable v-else :columns="columns" :items="rows" :footer-items="footerItems" />
    </div>
</template>

<script setup lang="ts">
import GridTable from '@stats/components/common/GridTable.vue';
import type { GridTableColumn } from '@stats/components/common/GridTable.vue';
import { getShipResources, useAnomalyStore } from '@stats/data/AnomalyDataModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import { formatNumber, getLanguage, translations } from '@stats/i18n';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';
import { translateAnomalyMission } from '@ogame-tracker/shared/i18n/ogame/anomaly-missions';
import { AnomalyEventType } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import type { Anomaly } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import { computed, ref } from 'vue';

interface MissionRow {
    name: string;
    mission: string;
    found: number;
    foundPercentage: number;
    levels: string;
    pvp: number;
    pve: number;
    stars1: number;
    stars2: number;
    stars3: number;
    stars4: number;
    stars5: number;
    collected: number;
    valuePerLithium: number;
}

interface MissionStats {
    anomalies: Anomaly[];
    mission: Anomaly['mission'];
    collected: number;
    value: number;
    lithium: number;
}

const anomalyStore = useAnomalyStore();

const settingsStore = useSettingsStore();

const minLevel = ref<number | ''>('');

const maxLevel = ref<number | ''>('');

const statsByName = computed(() => {
    const result: Record<string, MissionStats> = {};
    const getStats = ({ name, mission }: Anomaly) =>
        (result[translateAnomalyMission(name, getLanguage())] ??= {
            anomalies: [],
            mission,
            collected: 0,
            value: 0,
            lithium: 0,
        });
    const isInLevelRange = ({ level }: Anomaly) =>
        level >= (minLevel.value || 0) && level <= (maxLevel.value || Infinity);

    for (const event of anomalyStore.events) {
        if (event.type == AnomalyEventType.scan) {
            event.anomalies.filter(isInLevelRange).forEach(anomaly => getStats(anomaly).anomalies.push(anomaly));
        } else if (
            event.type == AnomalyEventType.collection
            && event.anomaly != null
            && isInLevelRange(event.anomaly)
        ) {
            const stats = getStats(event.anomaly);
            stats.collected += event.waves;
            stats.value += getMsuOrDsu(event.resources) + getMsuOrDsu(getShipResources(event.ships));
            stats.lithium += event.lithiumCost;
        }
    }
    return result;
});

const totalFound = computed(() =>
    Object.values(statsByName.value).reduce((acc, stats) => acc + stats.anomalies.length, 0),
);

function getCounts(anomalies: Anomaly[]) {
    const countStars = (stars: number) => anomalies.filter(anomaly => anomaly.stars == stars).length;
    const pvp = anomalies.filter(anomaly => anomaly.opponent == 'pvp').length;
    return {
        found: anomalies.length,
        foundPercentage: (100 * anomalies.length) / Math.max(1, totalFound.value),
        levels: getLevelRange(anomalies),
        pvp,
        pve: anomalies.length - pvp,
        stars1: countStars(1),
        stars2: countStars(2),
        stars3: countStars(3),
        stars4: countStars(4),
        stars5: countStars(5),
    };
}

function getLevelRange(anomalies: Anomaly[]): string {
    if (anomalies.length == 0) {
        return '';
    }
    const levels = anomalies.map(anomaly => anomaly.level);
    return `${formatNumber(Math.min(...levels))} – ${formatNumber(Math.max(...levels))}`;
}

const rows = computed<MissionRow[]>(() =>
    Object.entries(statsByName.value)
        .map(([name, stats]) => ({
            name,
            mission: translations().extension.orion.missionTypes[stats.mission],
            ...getCounts(stats.anomalies),
            collected: stats.collected,
            valuePerLithium: stats.lithium == 0 ? 0 : stats.value / stats.lithium,
        }))
        .sort((a, b) => b.found - a.found || b.collected - a.collected),
);

const footerItems = computed<MissionRow[]>(() => {
    const allStats = Object.values(statsByName.value);
    const sum = (getValue: (stats: MissionStats) => number) =>
        allStats.reduce((acc, stats) => acc + getValue(stats), 0);
    const counts = getCounts(allStats.flatMap(stats => stats.anomalies));

    return [
        {
            name: translations().extension.common.sum,
            mission: '',
            ...counts,
            collected: sum(stats => stats.collected),
            valuePerLithium:
                sum(stats => stats.value)
                / Math.max(
                    1,
                    sum(stats => stats.lithium),
                ),
        },
        // share of all found anomalies
        {
            name: '%',
            mission: '',
            ...counts,
            found: 0,
            foundPercentage: 0,
            levels: '',
            ...Object.fromEntries(
                (['pvp', 'pve', 'stars1', 'stars2', 'stars3', 'stars4', 'stars5'] as const).map(key => [
                    key,
                    (100 * counts[key]) / Math.max(1, counts.found),
                ]),
            ),
            collected: 0,
            valuePerLithium: 0,
        },
    ];
});

const formatDecimal = (value: number) =>
    value == 0 ? '' : formatNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const columns = computed<GridTableColumn<keyof MissionRow>[]>(() => {
    const { common, orion } = translations().extension;
    const unit = settingsStore.settings.conversionRates.mode == 'msu' ? common.msu : common.dsu;
    // the percentages in the footer are the only numbers with decimals
    const formatCount = (value: number) =>
        value == 0 ? '' : formatNumber(value, { maximumFractionDigits: Number.isInteger(value) ? 0 : 1 });

    return [
        { key: 'name', label: orion.mission },
        { key: 'mission', label: '' },
        { key: 'found', label: orion.found, formatter: formatCount },
        { key: 'foundPercentage', label: '%', formatter: formatDecimal },
        { key: 'levels', label: orion.levelRange },
        { key: 'pvp', label: 'PvP', formatter: formatCount },
        { key: 'pve', label: 'PvE', formatter: formatCount },
        ...([1, 2, 3, 4, 5] as const).map(stars => ({
            key: `stars${stars}` as const,
            label: `${stars} ★`,
            formatter: formatCount,
        })),
        { key: 'collected', label: orion.collectedWaves, formatter: formatCount },
        { key: 'valuePerLithium', label: `${unit}/Li`, formatter: formatDecimal },
    ];
});
</script>

<style lang="scss" scoped>
.missions {
    display: grid;
    row-gap: 8px;
}

.filter {
    display: flex;
    align-items: center;
    gap: 8px;

    input {
        width: 80px;
    }

    .info {
        opacity: 0.7;
    }
}
</style>
