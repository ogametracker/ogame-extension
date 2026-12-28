<template>
    <TabView :tabs="tabs" root-route-name="orion/anomalies" />
</template>

<script setup lang="ts">
import TabView from '@stats/components/common/TabView.vue';
import type { Tab } from '@stats/components/common/TabView.vue';
import { translations } from '@stats/i18n';
import { computed } from 'vue';

const tabs = computed<Tab[]>(() => [
    { to: { name: 'orion/anomalies/records' }, label: translations().extension.orion.records },
    { to: { name: 'orion/anomalies/fleets' }, label: translations().extension.orion.fleets },
    { to: { name: 'orion/anomalies/missions' }, label: translations().extension.orion.missions },
]);
</script>
