<template>
    <div class="anomaly-page">
        <AnomalyRangeSelect />
        <span v-if="rows.length == 0" v-text="translations().extension.orion.range.empty" />
        <GridTable v-else :columns="columns" :items="rows" row-borders />
    </div>
</template>

<script setup lang="ts">
import GridTable from '@stats/components/common/GridTable.vue';
import type { GridTableColumn } from '@stats/components/common/GridTable.vue';
import AnomalyRangeSelect from '@stats/components/orion/AnomalyRangeSelect.vue';
import { useAnomalyFormats } from '@stats/components/orion/useAnomalyFormats';
import { useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import { formatDate, translations } from '@stats/i18n';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { startOfDay } from 'date-fns';
import { computed } from 'vue';

const statisticsStore = useAnomalyStatisticsStore();

const { unit, formatInteger, formatValue, formatRatio } = useAnomalyFormats();

const rows = computed(() => {
    const { selectedCollections, selectedScans, selectedLithiumFinds } = statisticsStore;
    const getDay = ({ date }: { date: number }) => startOfDay(date).getTime();
    const days = new Set([
        ...selectedCollections.map(({ event }) => getDay(event)),
        ...selectedScans.map(getDay),
        ...selectedLithiumFinds.map(getDay),
    ]);

    return [...days]
        .sort((a, b) => b - a)
        .map(date => {
            const collections = selectedCollections.filter(({ event }) => getDay(event) == date);
            const scans = selectedScans.filter(scan => getDay(scan) == date);
            const finds = selectedLithiumFinds.filter(find => getDay(find) == date);
            const summary = statisticsStore.getSummary(collections, scans, finds);
            const getOther = (type: 'lifeform-experience' | 'artifacts') =>
                collections
                    .flatMap(({ event }) => event.others)
                    .filter(other => other.type == type)
                    .reduce((acc, other) => acc + other.amount, 0);
            return {
                date,
                collections: collections.length,
                ...summary.resources,
                value: summary.value,
                shipValue: summary.shipValue,
                ships: summary.ships,
                experience: getOther('lifeform-experience'),
                artifacts: getOther('artifacts'),
                scans: scans.length,
                lithiumCosts: summary.lithiumCosts,
                lithiumIncome: summary.lithiumIncome,
                ratio: formatRatio(summary.valueWithCosts, summary.lithiumCosts),
            };
        });
});

const columns = computed<GridTableColumn[]>(() => {
    const { common, orion, resources } = translations().extension;
    return [
        { key: 'date', label: common.date, formatter: value => formatDate(value, 'date') },
        { key: 'collections', label: orion.collections, formatter: formatInteger },
        ...ResourceTypes.map(resource => ({ key: resource, label: resources[resource], formatter: formatValue })),
        { key: 'value', label: `${orion.value} (${unit.value})`, formatter: formatValue },
        { key: 'shipValue', label: `${orion.ships} (${unit.value})`, formatter: formatValue },
        { key: 'ships', label: orion.ships, formatter: formatInteger },
        { key: 'experience', label: orion.otherRewards['lifeform-experience'], formatter: formatValue },
        { key: 'artifacts', label: orion.otherRewards.artifacts, formatter: formatValue },
        { key: 'scans', label: orion.scans, formatter: formatInteger },
        { key: 'lithiumCosts', label: orion.tiles.lithiumCosts, formatter: formatValue },
        { key: 'lithiumIncome', label: orion.tiles.lithiumIncome, formatter: formatValue },
        { key: 'ratio', label: `${unit.value}/Li` },
    ];
});
</script>

<style lang="scss" scoped>
.anomaly-page {
    display: grid;
    align-content: start;
    row-gap: 12px;
}
</style>
