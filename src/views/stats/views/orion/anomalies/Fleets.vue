<template>
    <div class="anomaly-page">
        <AnomalyRangeSelect />
        <span v-if="groups.length == 0" v-text="orion.range.empty" />
        <template v-else>
            <span
                v-text="
                    `${orion.table.totalShips}: ${formatInteger(shipCount)} · ${formatShort(shipValue)} ${unit} (${formatPercentage((100 * shipValue) / totalValue)} ${orion.tiles.shareOfValue}) · ${orion.anomalies}: ${groups.length} / ${allGroups.length}`
                "
            />
            <div class="ships">
                <span v-for="{ ship, amount } in ships" :key="ship">
                    <OShip :ship="ship" size="24px" />
                    <span v-text="`${formatInteger(amount)} ${translations().ogame.ships[ship]}`" />
                </span>
            </div>
            <GridTable :columns="columns" :items="rows" :footer-items="footerItems" row-borders />
            <button v-if="groups.length > maxRows" @click="maxRows += 100" v-text="orion.table.showMore" />
        </template>
    </div>
</template>

<script setup lang="ts">
import GridTable from '@stats/components/common/GridTable.vue';
import type { GridTableColumn } from '@stats/components/common/GridTable.vue';
import AnomalyRangeSelect from '@stats/components/orion/AnomalyRangeSelect.vue';
import { useAnomalyFormats } from '@stats/components/orion/useAnomalyFormats';
import { useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import { formatDate, getLanguage, translations } from '@stats/i18n';
import { groupCollections } from '@stats/models/anomalies/groupCollections';
import type { AnomalyGroup } from '@stats/models/anomalies/groupCollections';
import { translateAnomalyMission } from '@ogame-tracker/shared/i18n/ogame/anomaly-missions';
import { ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';
import OShip from '@ogame-tracker/view-shared/components/ogame/OShip.vue';
import { computed, ref } from 'vue';

const statisticsStore = useAnomalyStatisticsStore();

const { unit, formatInteger, formatShort, formatValue, formatPercentage, formatRatio } = useAnomalyFormats();

const orion = computed(() => translations().extension.orion);

/** more rows would only slow down the page */
const maxRows = ref(100);

const allGroups = computed(() => groupCollections(statisticsStore.selectedCollections));

const groups = computed(() =>
    allGroups.value.filter(group => group.shipValue > 0).sort((a, b) => b.shipValue - a.shipValue),
);

const shipCount = computed(() => groups.value.reduce((acc, group) => acc + group.shipCount, 0));

const shipValue = computed(() => groups.value.reduce((acc, group) => acc + group.shipValue, 0));

const totalValue = computed(() => Math.max(1, statisticsStore.summary.value));

const ships = computed(() =>
    ShipTypes.map(ship => ({
        ship,
        amount: groups.value.reduce((acc, group) => acc + (group.ships[ship] ?? 0), 0),
    })).filter(({ amount }) => amount > 0),
);

const getShips = (group: AnomalyGroup) =>
    ShipTypes.filter(ship => group.ships[ship])
        .map(ship => `${formatInteger(group.ships[ship]!)} ${translations().ogame.ships[ship]}`)
        .join(', ');

const rows = computed(() =>
    groups.value.slice(0, maxRows.value).map((group, i) => ({
        ...group,
        index: i + 1,
        name: group.name == null ? group.id : `${translateAnomalyMission(group.name, getLanguage())} (${group.id})`,
        composition: getShips(group),
        share: formatPercentage((100 * group.shipValue) / group.value, 0),
        ratio: formatRatio(group.shipValue, group.lithium),
    })),
);

const footerItems = computed(() => [
    { name: translations().extension.common.sum, shipCount: shipCount.value, shipValue: shipValue.value },
]);

const columns = computed<GridTableColumn[]>(() => {
    const { fleets, ships: shipsLabel, table, collectedWaves, tiles, mission } = orion.value;
    const optional = (format: (value: number) => string) => (value: number | undefined) =>
        value == null ? '' : format(value);
    return [
        { key: 'index', label: '#' },
        {
            key: 'lastDate',
            label: translations().extension.common.date,
            formatter: optional(value => formatDate(value, 'datetime')),
        },
        { key: 'name', label: mission, style: { justifyContent: 'flex-start', textAlign: 'left' } },
        { key: 'target', label: table.target },
        { key: 'waves', label: collectedWaves, formatter: optional(formatInteger) },
        { key: 'shipCount', label: shipsLabel, formatter: optional(formatInteger) },
        { key: 'composition', label: fleets, size: '1fr' },
        { key: 'shipValue', label: `${shipsLabel} (${unit.value})`, formatter: optional(formatValue) },
        { key: 'share', label: table.share },
        { key: 'lithium', label: tiles.lithiumCosts, formatter: optional(formatValue) },
        { key: 'ratio', label: `${unit.value}/Li` },
    ];
});
</script>

<style lang="scss" scoped>
.anomaly-page {
    display: grid;
    align-content: start;
    row-gap: 12px;
}

.ships {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 16px;

    > span {
        display: inline-flex;
        align-items: center;
        gap: 6px;
    }
}
</style>
