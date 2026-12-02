<template>
    <LoadingSpinner v-if="loading" />
    <Page v-else :nav-items="navItems" :root-route-name="rootRoute" />
</template>

<script setup lang="ts">
import LoadingSpinner from '@stats/components/common/LoadingSpinner.vue';
import Page from '@stats/components/common/Page.vue';
import { computed, onMounted, ref } from 'vue';
import { translations } from '@stats/i18n';
import type { ListNavItem } from '@stats/components/common/ListNav.vue';
import { useAnomalyRewardStore } from '../../data/AnomalyRewardDataModule';
import { useCombatReportStore } from '../../data/CombatReportDataModule';

const anomalyRewardStore = useAnomalyRewardStore();

const combatReportStore = useCombatReportStore();

const rootRoute = 'anomalies';

const loading = ref(true);

const navItems = computed<ListNavItem[]>(() => {
    const headers = translations().extension.anomalies.tabHeaders;
    return [
        { label: headers.balance, to: { name: 'anomalies/balance' } },
        { label: headers.resources, to: { name: 'anomalies/resources' } },
        { label: headers.ships, to: { name: 'anomalies/ships' } },
        { label: headers.missions, to: { name: 'anomalies/missions' } },
    ];
});

onMounted(async () => {
    await anomalyRewardStore.ready;
    await combatReportStore.ready;
    loading.value = false;
});
</script>
