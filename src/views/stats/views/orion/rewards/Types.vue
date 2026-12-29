<template>
    <div class="anomaly-page">
        <AnomalyRangeSelect />
        <span v-if="rows.length == 0" v-text="translations().extension.orion.range.empty" />
        <GridTable v-else :columns="columns" :items="rows" :footer-items="footerItems" inline>
            <template #cell-name="{ value, item }">
                <OResource v-if="item.resource != null" :resource="item.resource" size="24px" class="mr-2" />
                <OShip v-else-if="item.ship != null" :ship="item.ship" size="24px" class="mr-2" />
                <span v-text="value" />
            </template>
        </GridTable>
    </div>
</template>

<script setup lang="ts">
import GridTable from '@stats/components/common/GridTable.vue';
import type { GridTableColumn } from '@stats/components/common/GridTable.vue';
import AnomalyRangeSelect from '@stats/components/orion/AnomalyRangeSelect.vue';
import { useAnomalyFormats } from '@stats/components/orion/useAnomalyFormats';
import { getOtherRewardLabel, getShipResources } from '@stats/data/AnomalyDataModule';
import { useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import { translations } from '@stats/i18n';
import { getItemValue } from '@stats/models/anomalies/itemValue';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import type { ResourceType } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import type { ShipType } from '@ogame-tracker/shared/models/ogame/ships/ShipType';
import { ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';
import { createRecord } from '@ogame-tracker/shared/utils/createRecord';
import OResource from '@ogame-tracker/view-shared/components/ogame/OResource.vue';
import OShip from '@ogame-tracker/view-shared/components/ogame/OShip.vue';
import { computed } from 'vue';

interface TypeRow extends Partial<Record<ResourceType, number>> {
    name: string;
    resource?: ResourceType;
    ship?: ShipType;
    amount: number;
    /** null if it is not included in the value */
    value: number | null;
}

const statisticsStore = useAnomalyStatisticsStore();

const { unit, formatInteger, formatValue } = useAnomalyFormats();

const shipRows = computed<TypeRow[]>(() =>
    ShipTypes.map(ship => {
        const amount = statisticsStore.selectedCollections.reduce(
            (acc, { event }) => acc + (event.ships[ship] ?? 0),
            0,
        );
        const resources = getShipResources({ [ship]: amount });
        return { name: translations().ogame.ships[ship], ship, amount, ...resources, value: getMsuOrDsu(resources) };
    })
        .filter(row => row.amount > 0)
        .sort((a, b) => b.value - a.value),
);

const rows = computed<TypeRow[]>(() => {
    const events = statisticsStore.selectedCollections.map(({ event }) => event);
    const resourceRows = ResourceTypes.map(resource => {
        const amount = events.reduce((acc, event) => acc + event.resources[resource], 0);
        const resources = { ...createRecord(ResourceTypes, 0), [resource]: amount };
        return {
            name: translations().extension.resources[resource],
            resource,
            amount,
            ...resources,
            value: getMsuOrDsu(resources),
        };
    });

    const others: Record<string, TypeRow> = {};
    for (const { type, name, amount } of events.flatMap(event => event.others)) {
        const label = getOtherRewardLabel(type ?? name);
        (others[label] ??= { name: label, amount: 0, value: null }).amount += amount;
    }

    const items: Record<string, TypeRow> = {};
    for (const item of events.flatMap(event => event.items)) {
        const row = (items[item.name] ??= { name: item.name, amount: 0, value: null });
        row.amount += item.amount;
        const value = getMsuOrDsu({ metal: getItemValue(item, statisticsStore.metalPerDay).metal });
        if (value > 0 && statisticsStore.includeItems) {
            row.value = (row.value ?? 0) + value;
        }
    }

    const lithium = statisticsStore.selectedLithiumFinds.reduce((acc, find) => acc + find.lithium, 0);
    return [
        ...resourceRows,
        ...shipRows.value,
        { name: translations().extension.orion.lithiumCashback, amount: lithium, value: null },
        ...Object.values(others),
        ...Object.values(items),
    ].filter(row => row.amount > 0);
});

const footerItems = computed(() => {
    const sum = (summedRows: TypeRow[], getValue: (row: TypeRow) => number | null | undefined) =>
        summedRows.reduce((acc, row) => acc + (getValue(row) ?? 0), 0);
    const getResources = (summedRows: TypeRow[]) =>
        createRecord(ResourceTypes, resource => sum(summedRows, row => row[resource]));
    return [
        {
            name: translations().extension.orion.table.totalShips,
            amount: sum(shipRows.value, row => row.amount),
            ...getResources(shipRows.value),
            value: sum(shipRows.value, row => row.value),
        },
        {
            name: translations().extension.common.sum,
            amount: null,
            ...getResources(rows.value),
            value: sum(rows.value, row => row.value),
        },
    ];
});

const columns = computed<GridTableColumn[]>(() => {
    const { orion, resources } = translations().extension;
    const formatOptional = (value: number | null | undefined) => (value == null ? '–' : formatValue(value));
    return [
        { key: 'name', label: orion.table.reward },
        { key: 'amount', label: orion.amount, formatter: value => (value == null ? '' : formatInteger(value)) },
        ...ResourceTypes.map(resource => ({ key: resource, label: resources[resource], formatter: formatOptional })),
        { key: 'value', label: `${orion.value} (${unit.value})`, formatter: formatOptional },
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
