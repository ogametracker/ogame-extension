<template>
    <div class="chart-container">
        <StatsChart :datasets="datasets" :firstDay="firstDay" :itemsPerDay="balancePerDay" />

        <FloatingMenu v-model="showSettings" left class="floating-settings">
            <template #activator>
                <button @click="showSettings = !showSettings">
                    <span class="mdi mdi-cog" />
                </button>
            </template>

            <ConversionRateSettings />
            <LithiumValueSettings />
            <ExpeditionShipResourceUnitsFactorSettings />
            <LostShipResourceUnitsFactorSettings />
        </FloatingMenu>
    </div>
</template>

<script setup lang="ts">
import FloatingMenu from '@stats/components/common/FloatingMenu.vue';
import { computed, ref } from 'vue';
import { translations } from '@stats/i18n';
import StatsChart from '@stats/components/stats/StatsChart.vue';
import type { StatsChartDataset } from '@stats/components/stats/StatsChart.vue';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import ConversionRateSettings from '@stats/components/settings/ConversionRateSettings.vue';
import ExpeditionShipResourceUnitsFactorSettings from '@stats/components/settings/ExpeditionShipResourceUnitsFactorSettings.vue';
import LostShipResourceUnitsFactorSettings from '@stats/components/settings/LostShipResourceUnitsFactorSettings.vue';
import LithiumValueSettings from '@stats/components/settings/anomalies/LithiumValueSettings.vue';
import { useAnomalyBalance } from '@stats/models/anomalies/anomalyBalance';
import type { DailyAnomalyBalance } from '@stats/models/anomalies/anomalyBalance';

const settingsStore = useSettingsStore();

const { balancePerDay, firstDay } = useAnomalyBalance();

const showSettings = ref(false);

const datasets = computed<StatsChartDataset<DailyAnomalyBalance>[]>(() => {
    const i18n = translations().extension.anomalies.balance;
    const colors = settingsStore.settings.colors;

    return [
        {
            key: 'rewardResources',
            label: i18n.rewardResources,
            color: colors.resources.metal,
            filled: true,
            getValue: day => day.rewardResources,
        },
        {
            key: 'rewardShips',
            label: i18n.rewardShips,
            color: colors.resources.crystal,
            filled: true,
            getValue: day => day.rewardShips,
        },
        {
            key: 'lostShips',
            label: i18n.lostShips,
            color: '#c51b00',
            filled: true,
            getValue: day => day.lostShips,
        },
        {
            key: 'lithiumCost',
            label: i18n.lithiumCost,
            color: '#8e44ad',
            filled: true,
            getValue: day => day.lithiumCost,
        },
        {
            key: 'total',
            label: `${i18n.total} (${settingsStore.settings.conversionRates.mode == 'msu' ? translations().extension.common.msu : translations().extension.common.dsu})`,
            color: colors.resources.totalConverted,
            filled: false,
            stack: false,
            showAverage: true,
            getValue: day => day.total,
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

.floating-settings:deep(.floating-menu) {
    display: grid;
    grid-template-columns: repeat(2, auto);
    gap: 8px;
}
</style>
