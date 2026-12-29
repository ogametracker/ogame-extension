<template>
    <div class="anomaly-page">
        <AnomalyRangeSelect>
            <DebrisFieldHoursInput />
        </AnomalyRangeSelect>
        <span class="info" v-text="orion.tiles.lostShipsInfo" />
        <span v-if="rows.length == 0" v-text="orion.range.empty" />
        <template v-else>
            <GridTable
                :columns="shipColumns"
                :items="shipRows"
                :footer-items="shipFooterItems"
                inline
                row-borders
                class="ship-types"
            >
                <template #cell-label="{ value, item }">
                    <OShip :ship="item.ship" size="24px" class="mr-2" />
                    <span v-text="value" />
                </template>
            </GridTable>
            <template v-if="debrisFieldRows.length > 0">
                <span v-text="debrisFieldSummary" />
                <GridTable
                    :columns="debrisFieldColumns"
                    :items="debrisFieldRows.slice(0, maxRows)"
                    inline
                    row-borders
                    class="debris-fields"
                >
                    <template #cell-status="{ value }">
                        <span
                            :class="`status-${value}`"
                            :title="value == 'incomplete' ? orion.lostShips.incompleteInfo : undefined"
                            v-text="orion.lostShips.status[value as AnomalyDebrisFieldStatus]"
                        />
                    </template>
                </GridTable>
            </template>
            <GridTable
                :columns="combatColumns"
                :items="rows.slice(0, maxRows)"
                :footer-items="combatFooterItems"
                row-borders
                class="combats"
            />
            <button v-if="rows.length > maxRows" @click="maxRows += 100" v-text="orion.table.showMore" />
        </template>
    </div>
</template>

<script setup lang="ts">
import GridTable from '@stats/components/common/GridTable.vue';
import type { GridTableColumn } from '@stats/components/common/GridTable.vue';
import AnomalyRangeSelect from '@stats/components/orion/AnomalyRangeSelect.vue';
import DebrisFieldHoursInput from '@stats/components/orion/DebrisFieldHoursInput.vue';
import { useAnomalyFormats } from '@stats/components/orion/useAnomalyFormats';
import { useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import type { AnomalyDebrisFieldStatus } from '@stats/data/AnomalyStatisticsModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import { formatDate, translations } from '@stats/i18n';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';
import { ResourceType, ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { ShipByTypes, ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';
import { createRecord } from '@ogame-tracker/shared/utils/createRecord';
import OShip from '@ogame-tracker/view-shared/components/ogame/OShip.vue';
import { computed, ref } from 'vue';

const settingsStore = useSettingsStore();

const statisticsStore = useAnomalyStatisticsStore();

const { unit, formatInteger, formatShort, formatValue } = useAnomalyFormats();

const orion = computed(() => translations().extension.orion);

/** more rows would only slow down the page */
const maxRows = ref(100);

const lostShips = computed(() => statisticsStore.lostShips);

const shipRows = computed(() => {
    const { factor, deuteriumFactor } = settingsStore.settings.lostShipsResourceUnits;
    return ShipTypes.filter(ship => lostShips.value.ships[ship] > 0)
        .map(ship => {
            const amount = lostShips.value.ships[ship];
            const resources = createRecord(
                ResourceTypes,
                resource =>
                    ShipByTypes[ship].cost[resource]
                    * amount
                    * (resource == ResourceType.deuterium ? deuteriumFactor : factor),
            );
            return {
                ship,
                label: translations().ogame.ships[ship],
                amount: formatInteger(amount),
                ...resources,
                value: getMsuOrDsu(resources),
            };
        })
        .sort((a, b) => b.value - a.value);
});

const shipFooterItems = computed(() => {
    const { amount, shipResources, shipValue, debris, debrisValue, reaperDebris, reaperValue, value } = lostShips.value;
    const sumRow = {
        label: translations().extension.common.sum,
        amount: formatInteger(amount),
        ...shipResources,
        value: shipValue,
    };
    if (debrisValue == 0) {
        return [sumRow];
    }
    return [
        sumRow,
        { label: orion.value.lostShips.collectedDebrisFields, ...debris, value: debrisValue },
        ...(reaperValue > 0 ? [{ label: orion.value.lostShips.byReapers, ...reaperDebris, value: reaperValue }] : []),
        {
            label: orion.value.lostShips.netLoss,
            ...createRecord(ResourceTypes, resource => shipResources[resource] - debris[resource]),
            value,
        },
    ];
});

const resourceColumns = computed<GridTableColumn[]>(() =>
    ResourceTypes.map(resource => ({
        key: resource,
        label: translations().extension.resources[resource],
        formatter: formatValue,
    })),
);

const shipColumns = computed<GridTableColumn[]>(() => [
    { key: 'label', label: orion.value.ships },
    { key: 'amount', label: orion.value.lostShips.amount },
    ...resourceColumns.value,
    { key: 'value', label: `${orion.value.value} (${unit.value})`, formatter: formatValue },
]);

const debrisFieldRows = computed(() =>
    statisticsStore.selectedDebrisFields.map(
        ({ date, coordinates, combats, created, collected, byReapers, remaining, status }) => ({
            date,
            coordinates: `${coordinates.galaxy}:${coordinates.system}:${coordinates.position}`,
            combats: combats.length,
            created: getMsuOrDsu(created),
            collected: getMsuOrDsu(collected),
            byReapers: getMsuOrDsu(byReapers),
            ...remaining,
            remaining: getMsuOrDsu(remaining),
            status,
        }),
    ),
);

const debrisFieldSummary = computed(() => {
    const { debrisFieldsByPosition, status, notCollected, left } = orion.value.lostShips;
    const fields = debrisFieldRows.value;
    const open = fields.filter(field => field.remaining > 0);
    const remaining = open.reduce((acc, field) => acc + field.remaining, 0);
    return [
        `${debrisFieldsByPosition}: ${status.collected} ${fields.filter(field => field.status == 'collected').length}`,
        `${notCollected} ${open.length}`,
        `${left} ${formatShort(remaining)} ${unit.value}`,
    ].join(', ');
});

const debrisFieldColumns = computed<GridTableColumn[]>(() => {
    const { lastCombat, anomaly, created, collected, byReapersShort, left, statusLabel } = orion.value.lostShips;
    return [
        { key: 'date', label: lastCombat, formatter: date => formatDate(date, 'datetime') },
        { key: 'coordinates', label: anomaly },
        { key: 'combats', label: orion.value.tiles.combats, formatter: formatInteger },
        { key: 'created', label: `${created} (${unit.value})`, formatter: formatValue },
        { key: 'collected', label: `${collected} (${unit.value})`, formatter: formatValue },
        { key: 'byReapers', label: `${byReapersShort} (${unit.value})`, formatter: formatValue },
        ...ResourceTypes.map(resource => ({
            key: resource,
            label: `${left}: ${translations().extension.resources[resource]}`,
            formatter: formatValue,
        })),
        { key: 'remaining', label: `${left} (${unit.value})`, formatter: formatValue },
        { key: 'status', label: statusLabel },
    ];
});

const rows = computed(() =>
    statisticsStore.selectedCombats.map(({ report, shipValue, debris, debrisValue, value }) => {
        const { galaxy, system, position } = report.coordinates;
        const ships = ShipTypes.filter(ship => report.lostShips[ship] > 0).map(
            ship => `${formatInteger(report.lostShips[ship])} ${translations().ogame.ships[ship]}`,
        );
        const collected = ResourceTypes.filter(resource => debris[resource] > 0).map(
            resource => `${formatInteger(debris[resource])} ${translations().extension.resources[resource]}`,
        );
        return {
            date: report.date,
            coordinates: `${galaxy}:${system}:${position}`,
            result: orion.value.lostShips.results[report.result],
            ships: ships.length == 0 ? '–' : ships.join(', '),
            shipValue,
            debris: collected.length == 0 ? '–' : collected.join(', '),
            debrisValue,
            value,
        };
    }),
);

const combatFooterItems = computed(() => [
    {
        coordinates: translations().extension.common.sum,
        shipValue: lostShips.value.shipValue,
        debrisValue: lostShips.value.debrisValue,
        value: lostShips.value.value,
    },
]);

const combatColumns = computed<GridTableColumn[]>(() => {
    const { anomaly, result, shipsLost, losses, debrisField, debrisFieldValue, netLoss } = orion.value.lostShips;
    return [
        {
            key: 'date',
            label: translations().extension.common.date,
            formatter: date => (date == null ? '' : formatDate(date, 'datetime')),
        },
        { key: 'coordinates', label: anomaly },
        { key: 'result', label: result },
        { key: 'ships', label: shipsLost, size: '1fr' },
        { key: 'shipValue', label: `${losses} (${unit.value})`, formatter: formatValue },
        { key: 'debris', label: debrisField, size: '1fr' },
        { key: 'debrisValue', label: `${debrisFieldValue} (${unit.value})`, formatter: formatValue },
        { key: 'value', label: `${netLoss} (${unit.value})`, formatter: formatValue },
    ];
});
</script>

<style lang="scss" scoped>
.anomaly-page {
    display: grid;
    align-content: start;
    row-gap: 12px;
}

.ship-types,
.debris-fields {
    justify-self: start;
}

.status-collected {
    color: #81c784;
}

.status-partial,
.status-incomplete {
    color: #ffd54f;
}

.status-open {
    color: #ffb74d;
}

.status-missed {
    color: #ff8a80;
}
</style>
