<template>
    <div class="chart-container">
        <StatsChart :datasets="datasets" :firstDay="firstDay" :itemsPerDay="rewardsPerDay" />

        <FloatingMenu v-model="showSettings" left>
            <template #activator>
                <button @click="showSettings = !showSettings">
                    <span class="mdi mdi-cog" />
                </button>
            </template>

            <ConversionRateSettings />
            <ResourceColorSettings />
        </FloatingMenu>
    </div>
</template>

<script setup lang="ts">
import FloatingMenu from '@stats/components/common/FloatingMenu.vue';
import { computed, ref } from 'vue';
import { translations } from '@stats/i18n';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import StatsChart from '@stats/components/stats/StatsChart.vue';
import type { StatsChartDataset } from '@stats/components/stats/StatsChart.vue';
import { useAnomalyRewardStore } from '@stats/data/AnomalyRewardDataModule';
import type { DailyAnomalyRewardResult } from '@stats/data/AnomalyRewardDataModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import ResourceColorSettings from '@stats/components/settings/colors/ResourceColorSettings.vue';
import ConversionRateSettings from '@stats/components/settings/ConversionRateSettings.vue';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';

const settingsStore = useSettingsStore();

const anomalyRewardStore = useAnomalyRewardStore();

const showSettings = ref(false);

const firstDay = computed(() => anomalyRewardStore.firstDay);

const rewardsPerDay = computed(() => anomalyRewardStore.dailyResults);

const datasets = computed<StatsChartDataset<DailyAnomalyRewardResult>[]>(() => {
    const colors = settingsStore.settings.colors.resources;
    return [
        ...ResourceTypes.map(resource => ({
            key: resource,
            label: translations().extension.resources[resource],
            color: colors[resource],
            filled: true,
            getValue: (result: DailyAnomalyRewardResult) => result.resources[resource],
            showAverage: true,
        })),
        {
            key: 'total',
            label: `${translations().extension.common.resourceUnits} (${settingsStore.settings.conversionRates.mode == 'msu' ? translations().extension.common.msu : translations().extension.common.dsu})`,
            color: colors.totalConverted,
            filled: false,
            getValue: result => getMsuOrDsu(result.resources),
            stack: false,
            showAverage: true,
        },
    ];
});
</script>

<style lang="scss" scoped>
.chart-container {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: start;
    height: 100%;
}
</style>
