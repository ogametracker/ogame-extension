<template>
    <div class="anomaly-page">
        <AnomalyRangeSelect />
        <span v-if="rows.length == 0" v-text="orion.range.empty" />
        <template v-else>
            <GridTable :columns="columns" :items="rows" :footer-items="footerItems" row-borders>
                <template #cell-duration="{ value, item }">
                    <input
                        type="text"
                        class="duration"
                        :value="value"
                        @change="
                            updateItem(item as ItemRow, { duration: ($event.target as HTMLInputElement).value.trim() })
                        "
                    />
                </template>
                <template #cell-price="{ value, item }">
                    <input
                        type="number"
                        class="price"
                        min="0"
                        :value="value || ''"
                        @change="updateItem(item as ItemRow, { price: getPrice($event) })"
                    />
                </template>
            </GridTable>
            <span class="info" v-text="orion.table.itemInfo" />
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
import { getItemPrice, getItemValue, shopDiscount } from '@stats/models/anomalies/itemValue';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';
import type { AnomalyEventCollection, AnomalyItem } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import { computed } from 'vue';

interface ItemRow extends Omit<AnomalyItem, 'price'> {
    event: AnomalyEventCollection;
    itemIndex: number;
    date: number;
    price: number;
    discountedPrice: number;
    /** null if the item does not count */
    value: number | null;
    target: string;
}

const anomalyStore = useAnomalyStore();

const statisticsStore = useAnomalyStatisticsStore();

const { unit, formatInteger, formatValue } = useAnomalyFormats();

const orion = computed(() => translations().extension.orion);

const rows = computed<ItemRow[]>(() =>
    statisticsStore.selectedCollections.flatMap(({ event }) =>
        event.items.map((item, itemIndex) => {
            const { darkMatter, metal, type } = getItemValue(item, statisticsStore.metalPerDay);
            return {
                ...item,
                event,
                itemIndex,
                date: event.date,
                price: getItemPrice(item),
                discountedPrice: darkMatter * (1 - shopDiscount),
                value: type == 'not-counted' ? null : getMsuOrDsu({ metal }),
                target: event.target,
            };
        }),
    ),
);

const footerItems = computed(() => {
    const sum = (getValue: (row: ItemRow) => number | null) =>
        rows.value.reduce((acc, row) => acc + (getValue(row) ?? 0), 0);
    return [
        {
            name: translations().extension.common.sum,
            amount: sum(row => row.amount),
            price: sum(row => row.price * row.amount),
            discountedPrice: sum(row => row.discountedPrice),
            value: sum(row => row.value),
        },
    ];
});

const columns = computed<GridTableColumn[]>(() => {
    const { item, amount, effect, duration, value, table } = orion.value;
    return [
        {
            key: 'date',
            label: translations().extension.common.date,
            formatter: date => (date == null ? '' : formatDate(date, 'datetime')),
        },
        { key: 'name', label: item },
        { key: 'amount', label: amount, formatter: formatInteger },
        { key: 'effect', label: effect, size: '1fr', style: { justifyContent: 'flex-start', textAlign: 'left' } },
        { key: 'duration', label: duration },
        { key: 'price', label: table.price, formatter: formatInteger },
        { key: 'discountedPrice', label: table.discountedPrice, formatter: formatInteger },
        {
            key: 'value',
            label: `${value} (${unit.value})`,
            formatter: itemValue => (itemValue == null ? table.notCounted : formatValue(itemValue)),
        },
        { key: 'target', label: table.target },
    ];
});

const getPrice = (event: Event) => (event.target as HTMLInputElement).valueAsNumber || undefined;

async function updateItem({ event, itemIndex }: ItemRow, changes: Partial<AnomalyItem>) {
    const items = event.items.map((item, i) => (i == itemIndex ? { ...item, ...changes } : item));
    await anomalyStore.updateEvent({ ...event, items });
}
</script>

<style lang="scss" scoped>
.anomaly-page {
    display: grid;
    align-content: start;
    row-gap: 12px;
}

.duration {
    width: 90px;
}

.price {
    width: 110px;
}

.info {
    opacity: 0.7;
}
</style>
