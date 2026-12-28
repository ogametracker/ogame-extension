<template>
    <div class="anomaly-page">
        <AnomalyRangeSelect />
        <span v-if="groups.length == 0" v-text="orion.range.empty" />
        <template v-else>
            <div class="records">
                <AnomalyTile
                    v-for="record in records"
                    :key="record.label"
                    :label="record.label"
                    :value="record.value > 0 ? `${formatShort(record.value)} ${unit}` : '–'"
                    :title="formatInteger(record.value)"
                >
                    <template v-if="record.value > 0">
                        <span v-text="`${getName(record.group)} → ${record.group.target}`" />
                        <span v-text="formatDate(record.group.lastDate, 'datetime')" />
                        <span
                            v-text="
                                `${orion.totalValue}: ${formatShort(record.group.value)}, ${unit}/Li: ${formatRatio(record.group.valueWithCosts, record.group.lithium)}`
                            "
                        />
                        <span v-if="record.group.shipCount > 0" v-text="getShips(record.group)" />
                    </template>
                </AnomalyTile>
            </div>

            <GridTable :columns="columns" :items="rows" row-borders>
                <template #cell-share="{ item }">
                    <span class="bar" :title="item.shareText">
                        <span
                            v-for="part in item.parts"
                            :key="part.color"
                            :style="{ width: `${part.percentage}%`, background: part.color }"
                        />
                    </span>
                </template>
            </GridTable>
            <button v-if="groups.length > maxRows" @click="maxRows += 100" v-text="orion.table.showMore" />
        </template>
    </div>
</template>

<script setup lang="ts">
import GridTable from '@stats/components/common/GridTable.vue';
import type { GridTableColumn } from '@stats/components/common/GridTable.vue';
import AnomalyRangeSelect from '@stats/components/orion/AnomalyRangeSelect.vue';
import AnomalyTile from '@stats/components/orion/AnomalyTile.vue';
import { useAnomalyFormats } from '@stats/components/orion/useAnomalyFormats';
import { useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import { formatDate, getLanguage, translations } from '@stats/i18n';
import { groupCollections } from '@stats/models/anomalies/groupCollections';
import type { AnomalyGroup } from '@stats/models/anomalies/groupCollections';
import { translateAnomalyMission } from '@ogame-tracker/shared/i18n/ogame/anomaly-missions';
import { ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';
import { computed, ref } from 'vue';

const settingsStore = useSettingsStore();

const statisticsStore = useAnomalyStatisticsStore();

const { unit, formatInteger, formatShort, formatValue, formatPercentage, formatRatio } = useAnomalyFormats();

const orion = computed(() => translations().extension.orion);

/** more rows would only slow down the page */
const maxRows = ref(100);

const groups = computed(() => groupCollections(statisticsStore.selectedCollections).sort((a, b) => b.value - a.value));

const records = computed(() => {
    const getRecord = (label: string, key: 'value' | 'shipValue' | 'resourceValue') => {
        const group = groups.value.reduce((best, next) => (next[key] > best[key] ? next : best));
        return { label, group, value: group[key] };
    };
    const { bestFleet, bestResources, bestAnomaly } = orion.value.table;
    return [
        getRecord(bestFleet, 'shipValue'),
        getRecord(bestResources, 'resourceValue'),
        getRecord(bestAnomaly, 'value'),
    ];
});

const getName = ({ name, id }: AnomalyGroup) =>
    name == null ? id : `${translateAnomalyMission(name, getLanguage())} (${id})`;

const getShips = ({ ships }: AnomalyGroup) =>
    ShipTypes.filter(ship => ships[ship])
        .map(ship => `${formatInteger(ships[ship]!)} ${translations().ogame.ships[ship]}`)
        .join(', ');

const rows = computed(() =>
    groups.value.slice(0, maxRows.value).map((group, i) => {
        const parts = [
            {
                label: orion.value.resources,
                value: group.resourceValue,
                color: settingsStore.settings.colors.resources.metal,
            },
            { label: orion.value.ships, value: group.shipValue, color: '#0891a8' },
            { label: orion.value.items, value: group.itemValue, color: '#b45ce0' },
        ].map(part => ({ ...part, percentage: group.value > 0 ? (100 * part.value) / group.value : 0 }));
        return {
            ...group,
            index: i + 1,
            name: getName(group),
            parts,
            shareText: parts.map(part => `${part.label}: ${formatPercentage(part.percentage, 0)}`).join(' / '),
            ratio: formatRatio(group.valueWithCosts, group.lithium),
        };
    }),
);

const columns = computed<GridTableColumn[]>(() => {
    const { resources, ships, items, table, collections, collectedWaves, totalValue, tiles, mission } = orion.value;
    return [
        { key: 'index', label: '#' },
        { key: 'name', label: mission, style: { justifyContent: 'flex-start', textAlign: 'left' } },
        { key: 'target', label: table.target },
        { key: 'collections', label: collections, formatter: formatInteger },
        { key: 'waves', label: collectedWaves, formatter: formatInteger },
        { key: 'resourceValue', label: `${resources} (${unit.value})`, formatter: formatValue },
        { key: 'shipValue', label: `${ships} (${unit.value})`, formatter: formatValue },
        { key: 'shipCount', label: ships, formatter: formatInteger },
        { key: 'itemValue', label: `${items} (${unit.value})`, formatter: formatValue },
        { key: 'value', label: `${totalValue} (${unit.value})`, formatter: formatValue },
        { key: 'share', label: table.share, size: 'minmax(110px, auto)' },
        { key: 'lithium', label: tiles.lithiumCosts, formatter: formatValue },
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

.records {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 8px;
}

.bar {
    display: flex;
    width: 100%;
    height: 8px;
    border-radius: 4px;
    overflow: hidden;
}
</style>
