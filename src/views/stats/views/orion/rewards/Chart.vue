<template>
    <div class="table-container">
        <StatsChart
            :datasets="datasets"
            :firstDay="anomalyStore.firstDay"
            :itemsPerDay="anomalyStore.dailyResults"
            no-tooltip-footer
        />

        <FloatingMenu v-model="showSettings" left>
            <template #activator>
                <button @click="showSettings = !showSettings">
                    <span class="mdi mdi-cog" />
                </button>
            </template>

            <ConversionRateSettings />
            <hr />
            <ResourceColorSettings />
        </FloatingMenu>
    </div>
</template>

<script setup lang="ts">
import FloatingMenu from '@stats/components/common/FloatingMenu.vue';
import ConversionRateSettings from '@stats/components/settings/ConversionRateSettings.vue';
import ResourceColorSettings from '@stats/components/settings/colors/ResourceColorSettings.vue';
import StatsChart from '@stats/components/stats/StatsChart.vue';
import type { StatsChartDataset } from '@stats/components/stats/StatsChart.vue';
import { useAnomalyStore } from '@stats/data/AnomalyDataModule';
import type { DailyAnomalyResult } from '@stats/data/AnomalyDataModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import { translations } from '@stats/i18n';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { computed, ref } from 'vue';

const settingsStore = useSettingsStore();

const anomalyStore = useAnomalyStore();

const showSettings = ref(false);

// everything is converted, otherwise ships and resources could not be compared
const datasets = computed<StatsChartDataset<DailyAnomalyResult>[]>(() => {
    const { common, orion, resources } = translations().extension;
    const colors = settingsStore.settings.colors.resources;
    const unit = settingsStore.settings.conversionRates.mode == 'msu' ? common.msu : common.dsu;

    return [
        ...ResourceTypes.map(resource => ({
            key: resource,
            label: `${resources[resource]} (${unit})`,
            color: colors[resource],
            getValue: (result: DailyAnomalyResult) => getMsuOrDsu({ [resource]: result.resources[resource] }),
            showAverage: true,
        })),
        {
            key: 'ships',
            label: `${orion.ships} (${unit})`,
            color: '#0891a8',
            getValue: result => getMsuOrDsu(result.shipResources),
            showAverage: true,
        },
        {
            key: 'total',
            label: `${common.sum} (${unit})`,
            color: colors.totalConverted,
            filled: false,
            stack: false,
            getValue: result => getMsuOrDsu(result.resources) + getMsuOrDsu(result.shipResources),
            showAverage: true,
        },
    ];
});
</script>

<style lang="scss" scoped>
.table-container {
    display: grid;
    column-gap: 4px;
    grid-template-columns: 1fr auto;
    align-items: start;
    height: 100%;
}
</style>
