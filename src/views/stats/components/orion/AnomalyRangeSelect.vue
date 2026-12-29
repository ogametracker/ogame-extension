<template>
    <div class="range-select">
        <button
            v-for="(range, index) in settingsStore.settings.dateRanges"
            :key="index"
            :class="{ active: index == selectedIndex }"
            @click="statisticsStore.selection = { index }"
            v-text="
                range.label
                ?? translations().extension.settings.dateRanges.since(formatDate(anomalyStore.firstDay, 'date'))
            "
        />

        <label
            class="custom"
            :class="{ active: selectedIndex == null }"
            :title="translations().extension.orion.range.custom"
        >
            <span v-text="translations().extension.orion.range.from" />
            <input type="date" :value="customRange.from" @change="selectDays('from', $event)" />
            <span v-text="translations().extension.orion.range.to" />
            <input type="date" :value="customRange.to" @change="selectDays('to', $event)" />
        </label>

        <slot />
    </div>
</template>

<script setup lang="ts">
import { useAnomalyStore } from '@stats/data/AnomalyDataModule';
import { useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import { formatDate, translations } from '@stats/i18n';
import { computed } from 'vue';

const anomalyStore = useAnomalyStore();

const settingsStore = useSettingsStore();

const statisticsStore = useAnomalyStatisticsStore();

const selectedIndex = computed(() => ('index' in statisticsStore.selection ? statisticsStore.selection.index : null));

const customRange = computed(() =>
    'index' in statisticsStore.selection ? { from: '', to: '' } : statisticsStore.selection,
);

function selectDays(key: 'from' | 'to', event: Event) {
    statisticsStore.selection = { ...customRange.value, [key]: (event.target as HTMLInputElement).value };
}
</script>

<style lang="scss" scoped>
.range-select {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;

    .active {
        background: linear-gradient(135deg, rgba(var(--color), 0.4), rgba(var(--color), 0.7));
    }

    .custom {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 2px 8px;
        border-radius: 4px;
    }
}
</style>
