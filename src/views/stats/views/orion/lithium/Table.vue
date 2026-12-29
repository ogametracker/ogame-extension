<template>
    <div class="table-container">
        <div class="tables">
            <RangedStatsTable
                :dataItems="results"
                :items="costItems"
                :footerItems="costFooterItems"
                show-average
                :numberFormatOptions="integerFormat"
                :averageNumberFormatOptions="integerFormat"
            />
            <!-- ratios have no meaningful average per day -->
            <RangedStatsTable :dataItems="results" :items="detailItems" :numberFormatOptions="integerFormat" />
            <span
                v-if="unknownCosts > 0"
                class="info"
                v-text="`${translations().extension.orion.lithiumTable.missing}: ${formatNumber(unknownCosts)}`"
            />
        </div>

        <FloatingMenu v-model="showSettings" left>
            <template #activator>
                <button @click="showSettings = !showSettings">
                    <span class="mdi mdi-cog" />
                </button>
            </template>

            <DateRangeSettings />
        </FloatingMenu>
    </div>
</template>

<script setup lang="ts">
import FloatingMenu from '@stats/components/common/FloatingMenu.vue';
import DateRangeSettings from '@stats/components/settings/DateRangeSettings.vue';
import RangedStatsTable from '@stats/components/stats/RangedStatsTable.vue';
import type { RangedStatsTableItem } from '@stats/components/stats/RangedStatsTable.vue';
import { useAnomalyStore } from '@stats/data/AnomalyDataModule';
import type { DailyAnomalyResult } from '@stats/data/AnomalyDataModule';
import { useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import { formatNumber, translations } from '@stats/i18n';
import { computed, ref } from 'vue';

type Item = Extract<RangedStatsTableItem<DailyAnomalyResult>, { getValue: unknown }>;

const anomalyStore = useAnomalyStore();

const statisticsStore = useAnomalyStatisticsStore();

const showSettings = ref(false);

const integerFormat: Intl.NumberFormatOptions = { maximumFractionDigits: 0 };

const results = computed(() => anomalyStore.dailyResultsArray);

const unknownCosts = computed(() => statisticsStore.collections.filter(({ event }) => event.isFromMessage).length);

type GetValue = (result: DailyAnomalyResult) => number;

const getSum = (items: DailyAnomalyResult[], getValue: GetValue) =>
    items.reduce((acc, item) => acc + getValue(item), 0);

const sum = (label: string, getValue: GetValue): Item => ({ label, getValue: items => getSum(items, getValue) });

function ratio(label: string, getValue: GetValue, getDivisor: GetValue, factor = 1): Item {
    return {
        label,
        getValue: items => {
            const divisor = getSum(items, getDivisor);
            return divisor > 0 ? (factor * getSum(items, getValue)) / divisor : 0;
        },
    };
}

const getCosts = ({ lithium }: DailyAnomalyResult) => lithium.collections + lithium.scans;

const costItems = computed<RangedStatsTableItem<DailyAnomalyResult>[]>(() => {
    const { orion } = translations().extension;
    return [
        {
            label: orion.lithiumTable.costs,
            items: [
                sum(orion.rewards, result => result.lithium.collections),
                sum(orion.scans, result => result.lithium.scans),
            ],
        },
    ];
});

const costFooterItems = computed<Item[]>(() => {
    const { lithiumTable, lithiumCashback } = translations().extension.orion;
    return [
        sum(lithiumTable.sum, getCosts),
        sum(lithiumCashback, result => result.lithium.found),
        sum(lithiumTable.net, result => getCosts(result) - result.lithium.found),
    ];
});

const detailItems = computed<Item[]>(() => {
    const { lithiumTable, scans, collectedWaves } = translations().extension.orion;
    return [
        sum(scans, result => result.scans),
        ratio(
            lithiumTable.perScan,
            result => result.lithium.scans,
            result => result.scans,
        ),
        sum(collectedWaves, result => result.waves),
        ratio(
            lithiumTable.perWave,
            result => result.lithium.collections,
            result => result.waves,
        ),
        ratio(lithiumTable.scanShare, result => result.lithium.scans, getCosts, 100),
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

.tables {
    display: grid;
    row-gap: 16px;
}

.info {
    opacity: 0.7;
}
</style>
