<template>
    <div class="anomaly-page">
        <AnomalyRangeSelect>
            <button v-if="rows.length > 0" class="export" @click="exportCsv()">
                <span class="mdi mdi-download" />
                <span v-text="orion.table.exportCsv" />
            </button>
        </AnomalyRangeSelect>
        <span v-if="rows.length == 0" v-text="orion.range.empty" />
        <template v-else>
            <GridTable :columns="columns" :items="rows.slice(0, maxRows)" :footer-items="footerItems" row-borders>
                <template v-for="key in sortKeys" :key="key" #[`header-${key}`]="{ label }">
                    <span class="sortable" @click="sortBy(key)">
                        {{ label }}{{ sort.key == key ? (sort.descending ? ' ▼' : ' ▲') : '' }}
                    </span>
                </template>
                <template #cell-waves="{ value, item }">
                    <span v-if="item.isFromMessage" :title="orion.table.lithiumFromMessage" class="mdi mdi-email" />
                    <span v-else v-text="formatInteger(value)" />
                </template>
                <template #cell-delete="{ item }">
                    <span class="delete mdi mdi-delete" :title="orion.table.delete" @click="remove(item.id)" />
                </template>
            </GridTable>
            <button v-if="rows.length > maxRows" @click="maxRows += 100" v-text="orion.table.showMore" />
        </template>
    </div>
</template>

<script setup lang="ts">
import GridTable from '@stats/components/common/GridTable.vue';
import type { GridTableColumn } from '@stats/components/common/GridTable.vue';
import { getAnomalyCsv } from '@stats/components/orion/getAnomalyCsv';
import { getRewardTexts } from '@stats/components/orion/getRewardTexts';
import AnomalyRangeSelect from '@stats/components/orion/AnomalyRangeSelect.vue';
import { useAnomalyFormats } from '@stats/components/orion/useAnomalyFormats';
import { useAnomalyStore } from '@stats/data/AnomalyDataModule';
import { useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import { formatDate, getLanguage, translations } from '@stats/i18n';
import { downloadFile } from '@stats/utils/downloadFile';
import { translateAnomalyMission } from '@ogame-tracker/shared/i18n/ogame/anomaly-missions';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { computed, ref } from 'vue';

const sortKeys = ['date', 'anomaly', 'target', 'waves', 'metal', 'crystal', 'deuterium', 'value', 'lithium'] as const;
type SortKey = (typeof sortKeys)[number];

const anomalyStore = useAnomalyStore();

const statisticsStore = useAnomalyStatisticsStore();

const { unit, formatInteger, formatValue, formatRatio } = useAnomalyFormats();

const orion = computed(() => translations().extension.orion);

/** more rows would only slow down the page */
const maxRows = ref(100);

const sort = ref<{ key: SortKey; descending: boolean }>({ key: 'date', descending: true });

function sortBy(key: SortKey) {
    sort.value = { key, descending: sort.value.key == key ? !sort.value.descending : true };
}

const rows = computed(() => {
    const { key, descending } = sort.value;
    return statisticsStore.selectedCollections
        .map(({ event, shipResources, value }) => ({
            id: event.id,
            isFromMessage: event.isFromMessage ?? false,
            date: event.date,
            anomaly:
                event.anomaly == null
                    ? event.anomalyId
                    : `${translateAnomalyMission(event.anomaly.name, getLanguage())} (${event.anomalyId})`,
            target: event.target,
            waves: event.waves,
            rewards: getRewardTexts(event).join(', '),
            metal: event.resources.metal + shipResources.metal,
            crystal: event.resources.crystal + shipResources.crystal,
            deuterium: event.resources.deuterium + shipResources.deuterium,
            value,
            lithium: event.lithiumCost,
            ratio: event.isFromMessage ? '–' : formatRatio(value, event.lithiumCost),
        }))
        .sort((a, b) => {
            const [valueA, valueB] = [a[key], b[key]];
            const order =
                typeof valueA == 'number' && typeof valueB == 'number'
                    ? valueA - valueB
                    : `${valueA}`.localeCompare(`${valueB}`);
            return descending ? -order : order;
        });
});

const footerItems = computed(() => {
    const { summary } = statisticsStore;
    return [
        {
            anomaly: translations().extension.common.sum,
            waves: summary.waves,
            ...summary.resources,
            value: summary.value,
            lithium: summary.lithiumForCollections,
            ratio: formatRatio(summary.valueWithCosts, summary.lithiumForCollections),
        },
    ];
});

const columns = computed<GridTableColumn[]>(() => {
    const { common, resources } = translations().extension;
    const { mission, table, collectedWaves, rewards, value, tiles } = orion.value;
    return [
        {
            key: 'date',
            label: common.date,
            formatter: date => (date == null ? '' : formatDate(date, 'datetime')),
        },
        { key: 'anomaly', label: mission },
        { key: 'target', label: table.target },
        { key: 'waves', label: collectedWaves, formatter: formatInteger },
        { key: 'rewards', label: rewards, size: '1fr' },
        ...ResourceTypes.map(resource => ({ key: resource, label: resources[resource], formatter: formatValue })),
        { key: 'value', label: `${value} (${unit.value})`, formatter: formatValue },
        { key: 'lithium', label: tiles.lithiumCosts, formatter: formatValue },
        { key: 'ratio', label: `${unit.value}/Li` },
        { key: 'delete', label: '' },
    ];
});

async function remove(id: string) {
    if (window.confirm(orion.value.table.confirmDeleteCollection)) {
        await anomalyStore.deleteEvent(id);
    }
}

function exportCsv() {
    const csv = getAnomalyCsv(statisticsStore.selectedCollections, statisticsStore.metalPerDay, unit.value);
    downloadFile('orion.csv', csv, 'text/csv');
}
</script>

<style lang="scss" scoped>
.anomaly-page {
    display: grid;
    align-content: start;
    row-gap: 12px;
}

.export {
    margin-left: auto;
}

.sortable,
.delete {
    cursor: pointer;
}
</style>
