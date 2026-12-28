<template>
    <TabView :tabs="tabs" root-route-name="orion/lithium" />
</template>

<script setup lang="ts">
import TabView from '@stats/components/common/TabView.vue';
import type { Tab } from '@stats/components/common/TabView.vue';
import { translations } from '@stats/i18n';
import { computed } from 'vue';

const tabs = computed<Tab[]>(() => [
    { to: { name: 'orion/lithium/table' }, label: translations().extension.common.table },
    { to: { name: 'orion/lithium/chart' }, label: translations().extension.common.chart },
]);
</script>
