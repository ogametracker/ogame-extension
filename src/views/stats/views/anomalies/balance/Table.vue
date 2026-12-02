<template>
    <div class="table-container">
        <RangedStatsTable :dataItems="balanceArray" :items="items" :footerItems="footerItems" show-average />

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
            <DateRangeSettings class="two-column" />
        </FloatingMenu>
    </div>
</template>

<script setup lang="ts">
import FloatingMenu from '@stats/components/common/FloatingMenu.vue';
import { computed, ref } from 'vue';
import { translations } from '@stats/i18n';
import type { RangedStatsTableItem } from '@stats/components/stats/RangedStatsTable.vue';
import RangedStatsTable from '@stats/components/stats/RangedStatsTable.vue';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import ConversionRateSettings from '@stats/components/settings/ConversionRateSettings.vue';
import DateRangeSettings from '@stats/components/settings/DateRangeSettings.vue';
import ExpeditionShipResourceUnitsFactorSettings from '@stats/components/settings/ExpeditionShipResourceUnitsFactorSettings.vue';
import LostShipResourceUnitsFactorSettings from '@stats/components/settings/LostShipResourceUnitsFactorSettings.vue';
import LithiumValueSettings from '@stats/components/settings/anomalies/LithiumValueSettings.vue';
import { useAnomalyBalance } from '@stats/models/anomalies/anomalyBalance';
import type { DailyAnomalyBalance } from '@stats/models/anomalies/anomalyBalance';

const settingsStore = useSettingsStore();

const { balanceArray } = useAnomalyBalance();

const showSettings = ref(false);

const sum = (days: DailyAnomalyBalance[], key: Exclude<keyof DailyAnomalyBalance, 'date'>) =>
    days.reduce((acc, day) => acc + day[key], 0);

const items = computed<RangedStatsTableItem<DailyAnomalyBalance>[]>(() => {
    const i18n = translations().extension.anomalies.balance;
    return [
        { label: i18n.rewardResources, getValue: days => sum(days, 'rewardResources') },
        { label: i18n.rewardShips, getValue: days => sum(days, 'rewardShips') },
        { label: i18n.lostShips, getValue: days => sum(days, 'lostShips') },
        { label: i18n.lithiumCost, getValue: days => sum(days, 'lithiumCost') },
    ];
});

const footerItems = computed<RangedStatsTableItem<DailyAnomalyBalance>[]>(() => [
    {
        label: `${translations().extension.anomalies.balance.total} (${settingsStore.settings.conversionRates.mode == 'msu' ? translations().extension.common.msu : translations().extension.common.dsu})`,
        getValue: days => sum(days, 'total'),
    },
]);
</script>

<style lang="scss" scoped>
.table-container {
    display: grid;
    column-gap: 4px;
    grid-template-columns: 1fr auto;
    align-items: start;
    height: 100%;
}

.floating-settings:deep(.floating-menu) {
    display: grid;
    grid-template-columns: repeat(2, auto);
    gap: 8px;

    .two-column {
        grid-column: 1 / span 2;
    }
}
</style>
