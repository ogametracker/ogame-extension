<template>
    <TabView :tabs="tabs" root-route-name="orion/rewards" />
</template>

<script setup lang="ts">
import TabView from '@stats/components/common/TabView.vue';
import type { Tab } from '@stats/components/common/TabView.vue';
import { translations } from '@stats/i18n';
import { computed } from 'vue';

const tabs = computed<Tab[]>(() => [
    { to: { name: 'orion/rewards/table' }, label: translations().extension.common.table },
    { to: { name: 'orion/rewards/chart' }, label: translations().extension.common.chart },
    { to: { name: 'orion/rewards/days' }, label: translations().extension.orion.days },
    { to: { name: 'orion/rewards/types' }, label: translations().extension.orion.byType },
]);
</script>
