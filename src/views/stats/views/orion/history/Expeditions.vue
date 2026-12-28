<template>
    <div class="anomaly-page">
        <AnomalyRangeSelect />
        <span v-if="rows.length == 0" v-text="`${orion.range.empty} (${orion.tiles.openMessages})`" />
        <template v-else>
            <GridTable :columns="columns" :items="rows.slice(0, maxRows)" :footer-items="footerItems" row-borders />
            <button v-if="rows.length > maxRows" @click="maxRows += 100" v-text="orion.table.showMore" />
        </template>
    </div>
</template>

<script setup lang="ts">
import GridTable from '@stats/components/common/GridTable.vue';
import type { GridTableColumn } from '@stats/components/common/GridTable.vue';
import AnomalyRangeSelect from '@stats/components/orion/AnomalyRangeSelect.vue';
import { useAnomalyFormats } from '@stats/components/orion/useAnomalyFormats';
import { useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import { formatDate, translations } from '@stats/i18n';
import type { ExpeditionEvent } from '@ogame-tracker/shared/models/expeditions/ExpeditionEvents';
import { ExpeditionEventType } from '@ogame-tracker/shared/models/expeditions/ExpeditionEventType';
import { getItem } from '@ogame-tracker/shared/models/ogame/items/ItemLookup';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';
import type { ShipType } from '@ogame-tracker/shared/models/ogame/ships/ShipType';
import { computed, ref } from 'vue';

const statisticsStore = useAnomalyStatisticsStore();

const { unit, formatInteger, formatValue } = useAnomalyFormats();

const orion = computed(() => translations().extension.orion);

/** more rows would only slow down the page */
const maxRows = ref(100);

function getFinds(event: ExpeditionEvent): string {
    const { extension, ogame } = translations();
    switch (event.type) {
        case ExpeditionEventType.resources:
            return ResourceTypes.filter(resource => event.resources[resource] > 0)
                .map(resource => `${formatInteger(event.resources[resource])} ${extension.resources[resource]}`)
                .join(', ');
        case ExpeditionEventType.fleet: {
            const fleet: Partial<Record<ShipType, number>> = event.fleet;
            return ShipTypes.filter(ship => fleet[ship])
                .map(ship => `${formatInteger(fleet[ship]!)} ${ogame.ships[ship]}`)
                .join(', ');
        }
        case ExpeditionEventType.darkMatter:
            return `${formatInteger(event.darkMatter)} ${orion.value.tiles.darkMatter}`;
        case ExpeditionEventType.item:
            return getItem(event.itemHash)?.name ?? '';
        default:
            return '';
    }
}

const rows = computed(() =>
    statisticsStore.selectedExpeditions.map(({ event, resources, value }) => ({
        date: event.date,
        result: translations().extension.expeditions.expeditionEvents[event.type],
        finds: getFinds(event),
        ...resources,
        value,
    })),
);

const footerItems = computed(() => {
    const sum = (key: 'metal' | 'crystal' | 'deuterium' | 'value') =>
        rows.value.reduce((acc, row) => acc + row[key], 0);
    return [
        {
            result: translations().extension.common.sum,
            metal: sum('metal'),
            crystal: sum('crystal'),
            deuterium: sum('deuterium'),
            value: sum('value'),
        },
    ];
});

const columns = computed<GridTableColumn[]>(() => {
    const { common, resources } = translations().extension;
    const { table, value } = orion.value;
    return [
        {
            key: 'date',
            label: common.date,
            formatter: date => (date == null ? '' : formatDate(date, 'datetime')),
        },
        { key: 'result', label: table.result },
        { key: 'finds', label: table.finds, size: '1fr' },
        ...ResourceTypes.map(resource => ({ key: resource, label: resources[resource], formatter: formatValue })),
        { key: 'value', label: `${value} (${unit.value})`, formatter: formatValue },
    ];
});
</script>

<style lang="scss" scoped>
.anomaly-page {
    display: grid;
    align-content: start;
    row-gap: 12px;
}
</style>
