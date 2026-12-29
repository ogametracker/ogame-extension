<template>
    <div class="table-container">
        <div class="tables">
            <RangedStatsTable
                :dataItems="results"
                :items="rewardItems"
                :footerItems="rewardFooterItems"
                show-average
                :numberFormatOptions="integerFormat"
                :averageNumberFormatOptions="integerFormat"
            >
                <template #subLabel="{ value }">
                    <span class="sub-label">
                        <span v-text="value" />
                        <OResource v-if="resourceTypes[value] != null" :resource="resourceTypes[value]" size="24px" />
                    </span>
                </template>
            </RangedStatsTable>
            <RangedStatsTable
                :dataItems="results"
                :items="countItems"
                show-average
                :averageNumberFormatOptions="averageFormat"
            />
            <RangedStatsTable
                :dataItems="results"
                :items="lithiumItems"
                :footerItems="lithiumFooterItems"
                show-average
                :averageNumberFormatOptions="averageFormat"
            />
            <!-- a ratio has no meaningful average per day -->
            <RangedStatsTable :dataItems="results" :items="ratioItems" :numberFormatOptions="ratioFormat" />
        </div>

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
import { getOtherRewardLabel, useAnomalyStore } from '@stats/data/AnomalyDataModule';
import type { DailyAnomalyResult } from '@stats/data/AnomalyDataModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import { translations } from '@stats/i18n';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import type { ResourceType } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import OResource from '@ogame-tracker/view-shared/components/ogame/OResource.vue';
import { computed, ref } from 'vue';

type Item = RangedStatsTableItem<DailyAnomalyResult>;
type SingleItem = Extract<Item, { getValue: unknown }>;

const settingsStore = useSettingsStore();

const anomalyStore = useAnomalyStore();

const showSettings = ref(false);

const integerFormat: Intl.NumberFormatOptions = { maximumFractionDigits: 0 };

const averageFormat: Intl.NumberFormatOptions = { minimumFractionDigits: 1, maximumFractionDigits: 1 };

const ratioFormat: Intl.NumberFormatOptions = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

const results = computed(() => anomalyStore.dailyResultsArray);

const unit = computed(() =>
    settingsStore.settings.conversionRates.mode == 'msu'
        ? translations().extension.common.msu
        : translations().extension.common.dsu,
);

function sum(label: string, getValue: (result: DailyAnomalyResult) => number): SingleItem {
    return { label, getValue: items => items.reduce((acc, item) => acc + getValue(item), 0) };
}

const getRewardValue = (result: DailyAnomalyResult) =>
    getMsuOrDsu(result.resources) + getMsuOrDsu(result.shipResources);

/** rewards with unknown lithium costs would distort the value per lithium */
const getRewardValueWithCosts = (result: DailyAnomalyResult) =>
    getRewardValue(result) - getMsuOrDsu(result.resourcesWithoutCosts);

const getSpentLithium = (result: DailyAnomalyResult) => result.lithium.collections + result.lithium.scans;

const resourceTypes = computed<Record<string, ResourceType>>(() =>
    Object.fromEntries(ResourceTypes.map(resource => [translations().extension.resources[resource], resource])),
);

const rewardItems = computed<Item[]>(() => {
    const { orion, resources } = translations().extension;
    const getGroup = (
        label: string,
        getAmounts: (result: DailyAnomalyResult) => Record<ResourceType, number>,
    ): Item => ({
        label,
        items: ResourceTypes.map(resource => sum(resources[resource], result => getAmounts(result)[resource])),
    });

    return [
        getGroup(orion.resources, result => result.resources),
        getGroup(orion.ships, result => result.shipResources),
        {
            label: `${orion.value} (${unit.value})`,
            items: [
                sum(orion.resources, result => getMsuOrDsu(result.resources)),
                sum(orion.ships, result => getMsuOrDsu(result.shipResources)),
            ],
        },
    ];
});

const rewardFooterItems = computed<Item[]>(() => [
    sum(`${translations().extension.orion.totalValue} (${unit.value})`, getRewardValue),
]);

const countItems = computed<Item[]>(() => {
    const { orion } = translations().extension;
    const others = [...new Set(results.value.flatMap(result => Object.keys(result.others)))];

    return [
        // the rewards of a mission may be collected on different days
        { label: orion.missions, getValue: items => new Set(items.flatMap(item => item.missionIds)).size },
        sum(orion.collectedWaves, result => result.waves),
        sum(orion.items, result => result.items),
        ...others.map(name => sum(getOtherRewardLabel(name), result => result.others[name] ?? 0)),
    ];
});

const lithiumItems = computed<Item[]>(() => {
    const { orion } = translations().extension;
    return [
        sum(orion.scans, result => result.scans),
        sum(orion.lithiumForCollections, result => result.lithium.collections),
        sum(orion.lithiumForScans, result => result.lithium.scans),
        sum(orion.lithiumCashback, result => result.lithium.found),
    ];
});

const lithiumFooterItems = computed<Item[]>(() => [
    sum(translations().extension.orion.lithiumBalance, result => getSpentLithium(result) - result.lithium.found),
]);

const ratioItems = computed<Item[]>(() => {
    const { orion } = translations().extension;
    const ratio = (label: string, getLithium: (result: DailyAnomalyResult) => number): Item => ({
        label,
        getValue: items => {
            const lithium = items.reduce((acc, item) => acc + getLithium(item), 0);
            return lithium <= 0 ? 0 : items.reduce((acc, item) => acc + getRewardValueWithCosts(item), 0) / lithium;
        },
    });
    return [
        ratio(`${unit.value} ${orion.perLithium}: ${orion.onlyRewards}`, result => result.lithium.collections),
        ratio(`${unit.value} ${orion.perLithium}: ${orion.rewardsAndScans}`, getSpentLithium),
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

.sub-label {
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    column-gap: 8px;
}

.tables {
    display: grid;
    row-gap: 16px;
}
</style>
