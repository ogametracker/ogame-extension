<template>
    <LoadingSpinner v-if="loading" />
    <TabView v-else :tabs="tabs" root-route-name="resource-balance" />
</template>

<script setup lang="ts">
import LoadingSpinner from '@stats/components/common/LoadingSpinner.vue';
import TabView from '@stats/components/common/TabView.vue';
import { computed, onMounted, ref } from 'vue';
import { translations } from '@stats/i18n';
import type { Tab } from '@stats/components/common/TabView.vue';
import { useExpeditionStore } from '../../data/ExpeditionDataModule';
import { useCombatReportStore } from '../../data/CombatReportDataModule';
import { useDebrisFieldReportStore } from '../../data/DebrisFieldReportDataModule';
import { useAnomalyRewardStore } from '../../data/AnomalyRewardDataModule';

const combatReportStore = useCombatReportStore();

const expeditionStore = useExpeditionStore();

const debrisFieldReportStore = useDebrisFieldReportStore();

const loading = ref(true);

const tabs = computed<Tab[]>(() => {
    return [
        {
            to: { name: 'resource-balance/chart' },
            label: translations().extension.common.chart,
        },
        {
            to: { name: 'resource-balance/table' },
            label: translations().extension.common.table,
        },
    ];
});

onMounted(async () => {
    await combatReportStore.ready;
    await expeditionStore.ready;
    await debrisFieldReportStore.ready;
    await useAnomalyRewardStore().ready;
    loading.value = false;
});
</script>
