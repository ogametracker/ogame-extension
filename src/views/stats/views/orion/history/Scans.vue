<template>
    <div class="anomaly-page">
        <AnomalyRangeSelect />
        <span v-if="rows.length == 0" v-text="orion.range.empty" />
        <template v-else>
            <GridTable
                :columns="columns"
                :items="rows.slice(0, maxRows)"
                :footer-items="footerItems"
                inline
                row-borders
            >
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
import AnomalyRangeSelect from '@stats/components/orion/AnomalyRangeSelect.vue';
import { useAnomalyFormats } from '@stats/components/orion/useAnomalyFormats';
import { useAnomalyStore } from '@stats/data/AnomalyDataModule';
import { useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import { formatDate, translations } from '@stats/i18n';
import { computed, ref } from 'vue';

const anomalyStore = useAnomalyStore();

const statisticsStore = useAnomalyStatisticsStore();

const { formatInteger, formatValue } = useAnomalyFormats();

const orion = computed(() => translations().extension.orion);

/** more rows would only slow down the page */
const maxRows = ref(100);

const rows = computed(() =>
    statisticsStore.selectedScans.map(({ id, date, level, area, anomalies, lithiumCost }) => ({
        id,
        date,
        level: level == null ? '–' : formatInteger(level),
        range: area == null || area.systems == 0 ? '–' : formatInteger(area.systems),
        area: area == null || area.from == '' ? '–' : `${area.from} – ${area.to}`,
        found: anomalies.length,
        lithium: lithiumCost,
    })),
);

const footerItems = computed(() => [
    { level: translations().extension.common.sum, lithium: statisticsStore.summary.lithiumForScans },
]);

const columns = computed<GridTableColumn[]>(() => {
    const { level, found, table, tiles } = orion.value;
    return [
        {
            key: 'date',
            label: translations().extension.common.date,
            formatter: date => (date == null ? '' : formatDate(date, 'datetime')),
        },
        { key: 'level', label: level },
        { key: 'range', label: table.range },
        { key: 'area', label: table.fromTo },
        { key: 'found', label: found, formatter: value => (value == null ? '' : formatInteger(value)) },
        { key: 'lithium', label: tiles.lithiumCosts, formatter: formatValue },
        { key: 'delete', label: '' },
    ];
});

async function remove(id: string) {
    if (window.confirm(orion.value.table.confirmDeleteScan)) {
        await anomalyStore.deleteEvent(id);
    }
}
</script>

<style lang="scss" scoped>
.anomaly-page {
    display: grid;
    align-content: start;
    justify-items: start;
    row-gap: 12px;
}

.delete {
    cursor: pointer;
}
</style>
