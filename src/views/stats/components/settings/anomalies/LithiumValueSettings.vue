<template>
    <div class="fake-table lithium-value-settings">
        <div class="fake-table-header">
            <span v-text="translations().extension.anomalies.settings.lithiumValue" />
        </div>
        <div class="fake-table-body">
            <OResource :resource="ResourceType.metal" />
            <input type="number" v-model.number.lazy="value" @change="updateValue()" min="0" step="0.1" />
        </div>
    </div>
</template>

<script setup lang="ts">
import { ResourceType } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import OResource from '@ogame-tracker/view-shared/components/ogame/OResource.vue';
import { ref, watch } from 'vue';
import { translations } from '@stats/i18n';
import { useSettingsStore } from '../../../data/SettingsDataModule';

const settingsStore = useSettingsStore();

const value = ref(settingsStore.settings.anomalies.lithiumMetalValue);

watch(
    () => settingsStore.settings.anomalies.lithiumMetalValue,
    newValue => (value.value = newValue),
);

function updateValue() {
    settingsStore.updateSettings({
        ...settingsStore.settings,
        anomalies: {
            ...settingsStore.settings.anomalies,
            lithiumMetalValue: Math.max(0, value.value || 0),
        },
    });
}
</script>

<style lang="scss" scoped>
.lithium-value-settings input {
    width: 60px;
}

.fake-table {
    border: 1px solid rgba(var(--color), 0.5);
    border-radius: 4px;
    display: grid;
    width: fit-content;

    &-header {
        background: black linear-gradient(0deg, rgba(var(--color), 0.5), rgba(var(--color), 0.7));
        justify-content: center;
    }

    &-header,
    &-body {
        height: 100%;
        padding: 8px;
        display: flex;
        align-items: center;
        column-gap: 8px;
    }
}
</style>
