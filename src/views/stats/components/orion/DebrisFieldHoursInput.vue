<template>
    <label class="debris-field-hours" :title="texts.hoursInfo">
        <span v-text="texts.countUpTo" />
        <input
            type="number"
            min="0.5"
            :max="maxDebrisFieldHours"
            step="0.5"
            :value="statisticsStore.debrisFieldHours"
            @change="update($event)"
        />
        <span v-text="texts.hoursAfterCombat" />
    </label>
</template>

<script setup lang="ts">
import { maxDebrisFieldHours, useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import { translations } from '@stats/i18n';
import { computed } from 'vue';

const statisticsStore = useAnomalyStatisticsStore();

const texts = computed(() => translations().extension.orion.lostShips);

function update(event: Event) {
    const input = event.target as HTMLInputElement;
    const hours = input.valueAsNumber;
    if (input.value == '' && !input.validity.badInput) {
        statisticsStore.updateSettings({ debrisFieldHours: undefined });
    } else if (hours > 0 && hours <= maxDebrisFieldHours) {
        statisticsStore.updateSettings({ debrisFieldHours: hours });
    }
    // an empty or invalid input shows the used value again
    input.value = `${statisticsStore.debrisFieldHours}`;
}
</script>

<style lang="scss" scoped>
.debris-field-hours {
    display: flex;
    align-items: center;
    column-gap: 6px;

    input {
        width: 70px;
    }
}
</style>
