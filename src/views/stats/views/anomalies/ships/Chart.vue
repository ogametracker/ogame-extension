<template>
    <div class="chart-container">
        <StatsChart :datasets="datasets" :firstDay="firstDay" :itemsPerDay="rewardsPerDay" />

        <FloatingMenu v-model="showSettings" left>
            <template #activator>
                <button @click="showSettings = !showSettings">
                    <span class="mdi mdi-cog" />
                </button>
            </template>

            <ShipColorSettings />
        </FloatingMenu>
    </div>
</template>

<script setup lang="ts">
import FloatingMenu from '@stats/components/common/FloatingMenu.vue';
import { computed, ref } from 'vue';
import { translations } from '@stats/i18n';
import StatsChart from '@stats/components/stats/StatsChart.vue';
import type { StatsChartDataset } from '@stats/components/stats/StatsChart.vue';
import { useAnomalyRewardStore } from '@stats/data/AnomalyRewardDataModule';
import type { DailyAnomalyRewardResult } from '@stats/data/AnomalyRewardDataModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import ShipColorSettings from '@stats/components/settings/colors/ShipColorSettings.vue';
import { ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';

const settingsStore = useSettingsStore();

const anomalyRewardStore = useAnomalyRewardStore();

const showSettings = ref(false);

const firstDay = computed(() => anomalyRewardStore.firstDay);

const rewardsPerDay = computed(() => anomalyRewardStore.dailyResults);

// only show ships that were rewarded at least once
const rewardedShips = computed(() =>
    ShipTypes.filter(ship => anomalyRewardStore.dailyResultsArray.some(day => day.ships[ship] > 0)),
);

const datasets = computed<StatsChartDataset<DailyAnomalyRewardResult>[]>(() =>
    rewardedShips.value.map(ship => ({
        key: `${ship}`,
        label: translations().ogame.ships[ship],
        color: settingsStore.settings.colors.ships[ship],
        filled: true,
        getValue: result => result.ships[ship],
    })),
);
</script>

<style lang="scss" scoped>
.chart-container {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: start;
    height: 100%;
}
</style>
