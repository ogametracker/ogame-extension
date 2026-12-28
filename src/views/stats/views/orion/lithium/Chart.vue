<template>
    <StatsChart
        :datasets="datasets"
        :firstDay="anomalyStore.firstDay"
        :itemsPerDay="anomalyStore.dailyResults"
        no-tooltip-footer
    />
</template>

<script setup lang="ts">
import StatsChart from '@stats/components/stats/StatsChart.vue';
import type { StatsChartDataset } from '@stats/components/stats/StatsChart.vue';
import { useAnomalyStore } from '@stats/data/AnomalyDataModule';
import type { DailyAnomalyResult } from '@stats/data/AnomalyDataModule';
import { translations } from '@stats/i18n';
import { computed } from 'vue';

const anomalyStore = useAnomalyStore();

const datasets = computed<StatsChartDataset<DailyAnomalyResult>[]>(() => [
    {
        key: 'collections',
        label: translations().extension.orion.lithiumForCollections,
        color: '#0891a8',
        getValue: result => result.lithium.collections,
        showAverage: true,
    },
    {
        key: 'scans',
        label: translations().extension.orion.lithiumForScans,
        color: '#d9822b',
        getValue: result => result.lithium.scans,
        showAverage: true,
    },
    {
        key: 'found',
        label: translations().extension.orion.lithiumCashback,
        color: '#33d14a',
        filled: false,
        stack: false,
        getValue: result => result.lithium.found,
        showAverage: true,
    },
]);
</script>
