<template>
    <span v-if="rows.length == 0" v-text="translations().extension.orion.noData" />
    <GridTable v-else :columns="columns" :items="rows" sticky="100%" row-borders>
        <template #cell-delete="{ item }">
            <span
                v-if="item.isCashback"
                class="delete mdi mdi-delete"
                :title="translations().extension.orion.table.delete"
                @click="remove(item.id)"
            />
        </template>
    </GridTable>
</template>

<script setup lang="ts">
import GridTable from '@stats/components/common/GridTable.vue';
import type { GridTableColumn } from '@stats/components/common/GridTable.vue';
import { getRewardTexts } from '@stats/components/orion/getRewardTexts';
import { getShipResources, useAnomalyStore } from '@stats/data/AnomalyDataModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import { formatDate, formatNumber, getLanguage, translations } from '@stats/i18n';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';
import { translateAnomalyMission } from '@ogame-tracker/shared/i18n/ogame/anomaly-missions';
import { AnomalyEventType } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import type { Anomaly, AnomalyEvent } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import { computed } from 'vue';

interface HistoryRow {
    id: string;
    /** collections and scans are deleted in their own lists */
    isCashback: boolean;
    date: number;
    event: string;
    anomaly: string;
    details: string;
    lithium: number | null;
    value: number | null;
}

/** more rows would only slow down the page */
const maxRows = 500;

const anomalyStore = useAnomalyStore();

const settingsStore = useSettingsStore();

const columns = computed<GridTableColumn<keyof HistoryRow | 'delete'>[]>(() => {
    const { common, orion } = translations().extension;
    const unit = settingsStore.settings.conversionRates.mode == 'msu' ? common.msu : common.dsu;
    return [
        { key: 'date', label: common.date, formatter: value => formatDate(value, 'datetime') },
        { key: 'event', label: '' },
        { key: 'anomaly', label: orion.mission },
        { key: 'details', label: orion.rewards, size: '1fr' },
        {
            key: 'lithium',
            label: orion.lithium,
            formatter: value => (value == null ? '' : formatNumber(value)),
        },
        {
            key: 'value',
            label: `${orion.value} (${unit})`,
            formatter: value => (value == null ? '' : formatNumber(Math.round(value))),
        },
        { key: 'delete', label: '' },
    ];
});

const rows = computed<HistoryRow[]>(() =>
    [...anomalyStore.events]
        .sort((a, b) => b.date - a.date)
        .slice(0, maxRows)
        .map(getRow),
);

function getRow(event: AnomalyEvent): HistoryRow {
    const { orion } = translations().extension;
    const { id, date } = event;
    const isCashback = event.type == AnomalyEventType.lithiumFind;

    switch (event.type) {
        case AnomalyEventType.collection:
            return {
                id,
                isCashback,
                date,
                event: event.isFromMessage ? orion.collectionFromMessage : orion.collection,
                anomaly: event.anomaly == null ? '' : getAnomaly(event.anomaly),
                details: getRewardTexts(event).join(', '),
                lithium: event.isFromMessage ? null : -event.lithiumCost,
                value: getMsuOrDsu(event.resources) + getMsuOrDsu(getShipResources(event.ships)),
            };
        case AnomalyEventType.scan:
            return {
                id,
                isCashback,
                date,
                event: orion.scan,
                anomaly: event.level == null ? '' : `${orion.level} ${formatNumber(event.level)}`,
                details: `${orion.found}: ${formatNumber(event.anomalies.length)}`,
                lithium: -event.lithiumCost,
                value: null,
            };
        case AnomalyEventType.lithiumFind:
            return {
                id,
                isCashback,
                date,
                event: orion.lithiumCashback,
                anomaly: '',
                details: '',
                lithium: event.lithium,
                value: null,
            };
    }
}

function getAnomaly({ name, stars, opponent, level }: Anomaly): string {
    const { orion } = translations().extension;
    const translatedName = translateAnomalyMission(name, getLanguage());
    return `${translatedName} ${'★'.repeat(stars)} ${opponent == 'pvp' ? 'PvP' : 'PvE'}, ${orion.level} ${formatNumber(level)}`;
}

async function remove(id: string) {
    if (window.confirm(translations().extension.orion.table.confirmDeleteCashback)) {
        await anomalyStore.deleteEvent(id);
    }
}
</script>

<style lang="scss" scoped>
.delete {
    cursor: pointer;
}
</style>
