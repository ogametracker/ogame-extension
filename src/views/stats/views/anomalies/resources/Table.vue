<template>
    <div class="table-container">
        <RangedStatsTable :dataItems="rewards" :items="items" :footerItems="footerItems" show-average>
            <template #cell-label="{ value }">
                <span v-text="value" class="mr-2" />

                <OResource v-if="resourceTypes[value] != null" :resource="resourceTypes[value]" size="24px" />
            </template>
        </RangedStatsTable>

        <FloatingMenu v-model="showSettings" left>
            <template #activator>
                <button @click="showSettings = !showSettings">
                    <span class="mdi mdi-cog" />
                </button>
            </template>

            <ConversionRateSettings />
            <ShowConvertedResourcesInCellsSettings />
            <DateRangeSettings />
        </FloatingMenu>
    </div>
</template>

<script setup lang="ts">
import FloatingMenu from '@stats/components/common/FloatingMenu.vue';
import OResource from '@ogame-tracker/view-shared/components/ogame/OResource.vue';
import { computed, ref } from 'vue';
import { translations } from '@stats/i18n';
import { ResourceType, ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import type { RangedStatsTableItem } from '@stats/components/stats/RangedStatsTable.vue';
import RangedStatsTable from '@stats/components/stats/RangedStatsTable.vue';
import { useAnomalyRewardStore } from '@stats/data/AnomalyRewardDataModule';
import type { DailyAnomalyRewardResult } from '@stats/data/AnomalyRewardDataModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import DateRangeSettings from '@stats/components/settings/DateRangeSettings.vue';
import ConversionRateSettings from '@stats/components/settings/ConversionRateSettings.vue';
import ShowConvertedResourcesInCellsSettings from '@stats/components/settings/ShowConvertedResourcesInCellsSettings.vue';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';

const settingsStore = useSettingsStore();

const anomalyRewardStore = useAnomalyRewardStore();

const showSettings = ref(false);

const rewards = computed(() => anomalyRewardStore.dailyResultsArray);

const resourceTypes = computed<Record<string, ResourceType>>(() =>
    Object.fromEntries(ResourceTypes.map(resource => [translations().extension.resources[resource], resource])),
);

const items = computed<RangedStatsTableItem<DailyAnomalyRewardResult>[]>(() =>
    ResourceTypes.map(resource => ({
        label: translations().extension.resources[resource],
        getValue: days => days.reduce((acc, day) => acc + day.resources[resource], 0),
    })),
);

const footerItems = computed<RangedStatsTableItem<DailyAnomalyRewardResult>[]>(() => {
    const result: RangedStatsTableItem<DailyAnomalyRewardResult>[] = [
        {
            label: translations().extension.common.resourceUnits,
            getValue: days =>
                days.reduce(
                    (acc, day) => acc + day.resources.metal + day.resources.crystal + day.resources.deuterium,
                    0,
                ),
        },
    ];

    if (settingsStore.settings.showCellsWithConvertedResourceUnits) {
        result.push({
            label: `${translations().extension.common.resourceUnits} (${settingsStore.settings.conversionRates.mode == 'msu' ? translations().extension.common.msu : translations().extension.common.dsu})`,
            getValue: days => days.reduce((acc, day) => acc + getMsuOrDsu(day.resources), 0),
        });
    }

    return result;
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
