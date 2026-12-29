<template>
    <div class="anomaly-settings">
        <Checkbox
            :model-value="statisticsStore.includeItems"
            @update:model-value="statisticsStore.updateSettings({ includeItems: $event })"
            :label="translations().extension.orion.settings.includeItems"
        />
        <Checkbox
            :model-value="statisticsStore.includeExpeditions"
            @update:model-value="statisticsStore.updateSettings({ includeExpeditions: $event })"
            :label="translations().extension.orion.settings.includeExpeditions"
        />
        <Checkbox
            :model-value="statisticsStore.includeLostShips"
            @update:model-value="statisticsStore.updateSettings({ includeLostShips: $event })"
            :label="translations().extension.orion.settings.includeLostShips"
        />
        <DebrisFieldHoursInput />
        <Checkbox
            :model-value="statisticsStore.settings.shortNumbers ?? false"
            @update:model-value="statisticsStore.updateSettings({ shortNumbers: $event })"
            :label="translations().extension.orion.settings.shortNumbers"
        />
        <Checkbox
            :model-value="settingsStore.settings.anomalies.showDisplayAids"
            @update:model-value="setShowDisplayAids($event)"
            :label="translations().extension.orion.settings.showDisplayAids"
        />
    </div>
</template>

<script setup lang="ts">
import Checkbox from '@stats/components/common/Checkbox.vue';
import DebrisFieldHoursInput from '@stats/components/orion/DebrisFieldHoursInput.vue';
import { useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import { translations } from '@stats/i18n';

const settingsStore = useSettingsStore();

const statisticsStore = useAnomalyStatisticsStore();

function setShowDisplayAids(showDisplayAids: boolean) {
    settingsStore.updateSettings({
        ...settingsStore.settings,
        anomalies: { ...settingsStore.settings.anomalies, showDisplayAids },
    });
}
</script>

<style lang="scss" scoped>
.anomaly-settings {
    display: grid;
    row-gap: 8px;
}
</style>
