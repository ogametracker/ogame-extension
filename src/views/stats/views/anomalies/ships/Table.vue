<template>
    <div class="table-container">
        <RangedStatsTable :dataItems="rewards" :items="items" :footerItems="footerItems" show-average>
            <template #cell-label="{ value }">
                <span v-text="value" class="mr-2" />

                <OShip v-if="shipTable[value] != null" :ship="shipTable[value]" size="24px" />
            </template>
        </RangedStatsTable>

        <FloatingMenu v-model="showSettings" left>
            <template #activator>
                <button @click="showSettings = !showSettings">
                    <span class="mdi mdi-cog" />
                </button>
            </template>

            <ExpeditionShipResourceUnitsFactorSettings />
            <DateRangeSettings />
        </FloatingMenu>
    </div>
</template>

<script setup lang="ts">
import FloatingMenu from '@stats/components/common/FloatingMenu.vue';
import OShip from '@ogame-tracker/view-shared/components/ogame/OShip.vue';
import { computed, ref } from 'vue';
import { translations } from '@stats/i18n';
import type { RangedStatsTableItem } from '@stats/components/stats/RangedStatsTable.vue';
import RangedStatsTable from '@stats/components/stats/RangedStatsTable.vue';
import { useAnomalyRewardStore } from '@stats/data/AnomalyRewardDataModule';
import type { DailyAnomalyRewardResult } from '@stats/data/AnomalyRewardDataModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import DateRangeSettings from '@stats/components/settings/DateRangeSettings.vue';
import ExpeditionShipResourceUnitsFactorSettings from '@stats/components/settings/ExpeditionShipResourceUnitsFactorSettings.vue';
import { ShipType } from '@ogame-tracker/shared/models/ogame/ships/ShipType';
import { ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';

const settingsStore = useSettingsStore();

const anomalyRewardStore = useAnomalyRewardStore();

const showSettings = ref(false);

const rewards = computed(() => anomalyRewardStore.dailyResultsArray);

// only show ships that were rewarded at least once
const rewardedShips = computed(() => ShipTypes.filter(ship => rewards.value.some(day => day.ships[ship] > 0)));

const shipTable = computed<Record<string, ShipType>>(() =>
    Object.fromEntries(rewardedShips.value.map(ship => [translations().ogame.ships[ship], ship])),
);

const items = computed<RangedStatsTableItem<DailyAnomalyRewardResult>[]>(() =>
    rewardedShips.value.map(ship => ({
        label: translations().ogame.ships[ship],
        getValue: days => days.reduce((acc, day) => acc + day.ships[ship], 0),
    })),
);

const footerItems = computed<RangedStatsTableItem<DailyAnomalyRewardResult>[]>(() => {
    const { factor, deuteriumFactor } = settingsStore.settings.expeditionFoundShipsResourceUnits;
    const factors = { metal: factor, crystal: factor, deuterium: deuteriumFactor };

    return [
        {
            label: `${translations().extension.common.resourceUnits} (${settingsStore.settings.conversionRates.mode == 'msu' ? translations().extension.common.msu : translations().extension.common.dsu})`,
            getValue: days => days.reduce((acc, day) => acc + getMsuOrDsu(day.shipResourceUnits, factors), 0),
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
