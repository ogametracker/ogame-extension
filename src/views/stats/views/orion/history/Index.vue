<template>
    <TabView :tabs="tabs" root-route-name="orion/history" />
</template>

<script setup lang="ts">
import TabView from '@stats/components/common/TabView.vue';
import type { Tab } from '@stats/components/common/TabView.vue';
import { translations } from '@stats/i18n';
import { computed } from 'vue';

const tabs = computed<Tab[]>(() => [
    { to: { name: 'orion/history/all' }, label: translations().extension.orion.allEvents },
    { to: { name: 'orion/history/collections' }, label: translations().extension.orion.collections },
    { to: { name: 'orion/history/scans' }, label: translations().extension.orion.scans },
    { to: { name: 'orion/history/expeditions' }, label: translations().extension.orion.expeditions },
]);
</script>
