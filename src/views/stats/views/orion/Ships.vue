<template>
    <div class="table-container">
        <RangedStatsTable
            :dataItems="anomalyStore.dailyResultsArray"
            :items="items"
            :footerItems="footerItems"
            show-average
            :averageNumberFormatOptions="averageFormat"
        >
            <template #cell-label="{ value }">
                <OShip v-if="shipByLabel[value] != null" :ship="shipByLabel[value]" size="24px" class="mr-2" />
                <span v-text="value" />
            </template>
        </RangedStatsTable>

        <FloatingMenu v-model="showSettings" left>
            <template #activator>
                <button @click="showSettings = !showSettings">
                    <span class="mdi mdi-cog" />
                </button>
            </template>

            <ConversionRateSettings />
            <hr />
            <DateRangeSettings />
        </FloatingMenu>
    </div>
</template>

<script setup lang="ts">
import FloatingMenu from '@stats/components/common/FloatingMenu.vue';
import ConversionRateSettings from '@stats/components/settings/ConversionRateSettings.vue';
import DateRangeSettings from '@stats/components/settings/DateRangeSettings.vue';
import RangedStatsTable from '@stats/components/stats/RangedStatsTable.vue';
import type { RangedStatsTableItem } from '@stats/components/stats/RangedStatsTable.vue';
import { useAnomalyStore } from '@stats/data/AnomalyDataModule';
import type { DailyAnomalyResult } from '@stats/data/AnomalyDataModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import { translations } from '@stats/i18n';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';
import type { ShipType } from '@ogame-tracker/shared/models/ogame/ships/ShipType';
import { ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';
import OShip from '@ogame-tracker/view-shared/components/ogame/OShip.vue';
import { computed, ref } from 'vue';

const settingsStore = useSettingsStore();

const anomalyStore = useAnomalyStore();

const showSettings = ref(false);

const averageFormat: Intl.NumberFormatOptions = { minimumFractionDigits: 1, maximumFractionDigits: 1 };

const shipByLabel = computed<Record<string, ShipType>>(() =>
    Object.fromEntries(ShipTypes.map(ship => [translations().ogame.ships[ship], ship])),
);

const items = computed<RangedStatsTableItem<DailyAnomalyResult>[]>(() =>
    ShipTypes.map(ship => ({
        label: translations().ogame.ships[ship],
        getValue: results => results.reduce((acc, result) => acc + result.ships[ship], 0),
    })),
);

const footerItems = computed<RangedStatsTableItem<DailyAnomalyResult>[]>(() => {
    const { common, orion } = translations().extension;
    return [
        {
            label: common.sum,
            getValue: results =>
                results.reduce((acc, result) => acc + ShipTypes.reduce((s, ship) => s + result.ships[ship], 0), 0),
        },
        {
            label: `${orion.value} (${settingsStore.settings.conversionRates.mode == 'msu' ? common.msu : common.dsu})`,
            getValue: results => results.reduce((acc, result) => acc + getMsuOrDsu(result.shipResources), 0),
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
