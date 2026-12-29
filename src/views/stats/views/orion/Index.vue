<template>
    <LoadingSpinner v-if="loading" />
    <Page v-else :nav-items="navItems" root-route-name="orion" />
</template>

<script setup lang="ts">
import LoadingSpinner from '@stats/components/common/LoadingSpinner.vue';
import Page from '@stats/components/common/Page.vue';
import { computed, onMounted, ref } from 'vue';
import { translations } from '@stats/i18n';
import type { ListNavItem } from '@stats/components/common/ListNav.vue';
import { useAnomalyStore } from '@stats/data/AnomalyDataModule';
import { useCombatReportStore } from '@stats/data/CombatReportDataModule';
import { useDebrisFieldReportStore } from '@stats/data/DebrisFieldReportDataModule';
import { useEmpireStore } from '@stats/data/EmpireDataModule';
import { useExpeditionStore } from '@stats/data/ExpeditionDataModule';
import { useServerSettingsStore } from '@stats/data/ServerSettingsDataModule';
import { useUniverseSpecificSettingsStore } from '@stats/data/UniverseSpecificSettingsDataModule';

const anomalyStore = useAnomalyStore();

const combatReportStore = useCombatReportStore();

const debrisFieldReportStore = useDebrisFieldReportStore();

const empireStore = useEmpireStore();

const expeditionStore = useExpeditionStore();

const serverSettingsStore = useServerSettingsStore();

const universeSpecificSettingsStore = useUniverseSpecificSettingsStore();

const loading = ref(true);

const navItems = computed<ListNavItem[]>(() => [
    { to: { name: 'orion/overview' }, label: translations().extension.orion.overview },
    { to: { name: 'orion/rewards' }, label: translations().extension.orion.rewards },
    { to: { name: 'orion/anomalies' }, label: translations().extension.orion.anomalies },
    { to: { name: 'orion/ships' }, label: translations().extension.orion.ships },
    { to: { name: 'orion/lost-ships' }, label: translations().extension.orion.tiles.lostShips },
    { to: { name: 'orion/items' }, label: translations().extension.orion.items },
    { to: { name: 'orion/lithium' }, label: translations().extension.orion.lithium },
    { to: { name: 'orion/upgrades' }, label: translations().extension.orion.upgrades.title },
    { to: { name: 'orion/history' }, label: translations().extension.orion.history },
]);

onMounted(async () => {
    await anomalyStore.ready;
    await combatReportStore.ready;
    await debrisFieldReportStore.ready;
    await empireStore.ready;
    await expeditionStore.ready;
    await serverSettingsStore.ready;
    await universeSpecificSettingsStore.ready;
    loading.value = false;
});
</script>
