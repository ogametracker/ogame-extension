<template>
    <div class="overview">
        <div class="header">
            <AnomalyRangeSelect />
            <FloatingMenu v-model="showSettings" left>
                <template #activator>
                    <button @click="showSettings = !showSettings">
                        <span class="mdi mdi-cog" />
                    </button>
                </template>

                <AnomalySettingsInputs />
                <hr />
                <ConversionRateSettings />
                <hr />
                <DateRangeSettings />
            </FloatingMenu>
        </div>

        <div class="tiles">
            <AnomalyTile
                :label="`${totalLabel} (${unit})`"
                :value="formatShort(totalValue)"
                :title="formatInteger(totalValue)"
            >
                <span v-text="formatInteger(totalValue)" />
                <span
                    v-if="summary.itemValue > 0"
                    v-text="`${texts.includedItems} ${formatShort(summary.itemValue)}`"
                />
                <span
                    v-if="statisticsStore.includeExpeditions"
                    v-text="`${texts.includedExpeditions} ${formatShort(expeditionValue)}`"
                />
                <span
                    v-if="statisticsStore.includeLostShips"
                    v-text="`${texts.minusLostShips} ${formatShort(lostShips.value)}`"
                />
            </AnomalyTile>
            <AnomalyTile
                :label="`${unit} ${orion.perLithium}`"
                :value="formatRatio(summary.valueWithCosts, summary.lithiumCosts)"
            >
                <span v-if="summary.lithiumCosts > 0" v-text="`${texts.net}: ${netRatio}`" />
            </AnomalyTile>
            <AnomalyTile
                v-for="resource in ResourceTypes"
                :key="resource"
                :label="translations().extension.resources[resource]"
                :value="formatShort(summary.resources[resource])"
                :color="settingsStore.settings.colors.resources[resource]"
            >
                <span v-text="formatInteger(summary.resources[resource])" />
            </AnomalyTile>
            <AnomalyTile :label="orion.ships" :value="formatInteger(summary.ships)">
                <span v-text="`${formatShort(summary.shipValue)} ${unit}`" />
                <span
                    v-if="summary.value > 0"
                    v-text="`${formatPercentage((100 * summary.shipValue) / summary.value)} ${texts.shareOfValue}`"
                />
            </AnomalyTile>
            <AnomalyTile
                v-for="other in others"
                :key="other.type"
                :label="orion.otherRewards[other.type]"
                :value="formatShort(other.amount)"
            >
                <span v-text="texts.notIncluded" />
            </AnomalyTile>
            <AnomalyTile :label="orion.items" :value="formatInteger(items.amount)">
                <template v-if="items.darkMatter > 0">
                    <span v-text="`${formatInteger(items.darkMatter)} ${texts.darkMatter}`" />
                    <span
                        v-text="
                            `${texts.discounted}: ${formatInteger(items.darkMatter * (1 - shopDiscount))} ${texts.darkMatter}`
                        "
                    />
                </template>
                <span v-if="items.value > 0" v-text="`≈ ${formatShort(items.value)} ${unit}`" />
                <span v-if="items.value > 0 && !statisticsStore.includeItems" v-text="texts.notIncluded" />
            </AnomalyTile>
            <AnomalyTile :label="texts.lithiumCosts" :value="formatShort(summary.lithiumCosts)">
                <span v-text="`${orion.rewards}: ${formatShort(summary.lithiumForCollections)}`" />
                <span v-text="`${orion.scans}: ${formatShort(summary.lithiumForScans)}`" />
            </AnomalyTile>
            <AnomalyTile :label="texts.lithiumIncome" :value="formatShort(summary.lithiumIncome)">
                <span v-text="`${texts.net}: ${formatInteger(summary.lithiumIncome - summary.lithiumCosts)}`" />
            </AnomalyTile>
            <AnomalyTile :label="orion.collections" :value="formatInteger(statisticsStore.selectedCollections.length)">
                <span v-text="`${orion.collectedWaves}: ${formatInteger(summary.waves)}`" />
                <span v-text="`${orion.anomalies}: ${formatInteger(anomalyCount)}`" />
            </AnomalyTile>
            <AnomalyTile :label="orion.scans" :value="formatInteger(statisticsStore.selectedScans.length)">
                <span v-text="`${orion.lithium}: ${formatInteger(summary.lithiumForScans)}`" />
            </AnomalyTile>
            <AnomalyTile :label="`${orion.expeditions} (${unit})`" :value="formatShort(expeditionValue)">
                <span v-if="statisticsStore.expeditions.length == 0" v-text="texts.openMessages" />
                <template v-else>
                    <span v-text="`${orion.expeditions}: ${formatInteger(expeditionCount)}`" />
                    <span
                        v-if="expeditionCount > 0"
                        v-text="`Ø ${formatShort(expeditionValue / expeditionCount)} ${texts.perExpedition}`"
                    />
                </template>
            </AnomalyTile>
            <AnomalyTile
                :label="`${texts.lostShips} (${unit})`"
                :value="formatShort(lostShips.value)"
                :title="texts.lostShipsInfo"
            >
                <span v-if="lostShips.combats == 0" v-text="texts.openCombatReports" />
                <template v-else>
                    <span
                        v-text="
                            `${orion.ships}: ${formatInteger(lostShips.amount)}, ${texts.combats}: ${formatInteger(lostShips.combats)}`
                        "
                    />
                    <span
                        v-if="lostShips.debrisValue > 0"
                        v-text="
                            `${formatShort(lostShips.shipValue)} − ${texts.debrisFields} ${formatShort(lostShips.debrisValue)}`
                        "
                    />
                    <span
                        v-for="ship in lostShipTypes"
                        :key="ship"
                        v-text="`${formatInteger(lostShips.ships[ship])} ${translations().ogame.ships[ship]}`"
                    />
                    <span
                        v-if="lostShips.amount > 0 && summary.lithiumCosts > 0 && summary.valueWithCosts > 0"
                        v-text="
                            `${texts.afterLosses}: ${formatRatio(summary.valueWithCosts - lostShips.value, summary.lithiumCosts)} ${unit}/Li`
                        "
                    />
                </template>
            </AnomalyTile>
        </div>

        <!-- independent of the selected period -->
        <div class="tiles">
            <AnomalyTile :label="texts.lithiumPerHour">
                <template #input>
                    <input
                        type="number"
                        class="lithium-per-hour"
                        min="0"
                        :value="statisticsStore.settings.lithiumPerHour ?? ''"
                        :placeholder="texts.enterValue"
                        @change="updateNumber('lithiumPerHour', $event)"
                    />
                </template>
                <span
                    v-if="statisticsStore.lithiumPerDay > 0"
                    v-text="`${formatInteger(statisticsStore.lithiumPerDay)} ${texts.perDay}`"
                />
            </AnomalyTile>
            <AnomalyTile
                :label="`${texts.possibleValue} (${unit})`"
                :value="
                    statisticsStore.possibleValuePerDay > 0 ? formatShort(statisticsStore.possibleValuePerDay) : '–'
                "
                :title="formatInteger(statisticsStore.possibleValuePerDay)"
            >
                <span
                    v-if="recent.valuePerLithium > 0"
                    v-text="`${formatRatio(recent.valuePerLithium, 1)} ${unit}/Li`"
                />
                <span v-if="recent.collections.length > 0" v-text="recentPeriod" />
            </AnomalyTile>
            <AnomalyTile :label="texts.metalPerDay">
                <template #input>
                    <input
                        type="number"
                        class="metal-per-day"
                        min="0"
                        step="any"
                        :value="toBillions(statisticsStore.settings.metalPerDay)"
                        :placeholder="`${toBillions(statisticsStore.calculatedMetalPerDay)}`"
                        @change="updateNumber('metalPerDay', $event, 1e9)"
                    />
                </template>
                <span v-text="statisticsStore.settings.metalPerDay == null ? texts.calculated : texts.entered" />
                <span
                    v-text="
                        `${texts.metalPackage}: ${formatShort(getMsuOrDsu({ metal: statisticsStore.metalPerDay }))} ${unit}, ${formatInteger(metalPackagePrice)} ${texts.darkMatter}`
                    "
                />
            </AnomalyTile>
            <AnomalyTile :label="`${texts.investment} (${unit})`">
                <template #input>
                    <input
                        type="number"
                        class="investment"
                        min="0"
                        step="any"
                        :value="toBillions(statisticsStore.settings.investment)"
                        :placeholder="`${toBillions(statisticsStore.calculatedInvestment.total)}`"
                        @change="updateNumber('investment', $event, 1e9)"
                    />
                </template>
                <template v-if="anomalyStore.buildings != null">
                    <span
                        v-text="
                            `${texts.scannerShort} ${formatShort(statisticsStore.calculatedInvestment.scanner)} + ${texts.buildings} ${formatShort(statisticsStore.calculatedInvestment.buildings)}`
                        "
                    />
                    <span v-text="`${orion.upgrades.levelsFrom} ${formatDate(anomalyStore.buildings.date, 'date')}`" />
                </template>
                <span v-else-if="statisticsStore.investment == 0" v-text="texts.openEmpire" />
                <span v-if="statisticsStore.settings.investment != null" v-text="texts.entered" />
            </AnomalyTile>
            <AnomalyTile :label="`${texts.income} (${unit})`" :value="formatIncome(totalIncome)">
                <span v-if="totalIncome.days > 0" v-text="getIncomeDetails(totalIncome)" />
                <span
                    v-if="statisticsStore.firstCollection != null"
                    v-text="`${texts.since} ${formatDate(statisticsStore.firstCollection, 'date')}`"
                />
            </AnomalyTile>
            <AnomalyTile
                :label="texts.amortization"
                :value="
                    amortization.days > 0 ? `${formatNumber(amortization.days, oneDigit)} ${orion.upgrades.days}` : '–'
                "
            >
                <span v-if="statisticsStore.investment == 0" v-text="texts.openEmpire" />
                <template v-else>
                    <span
                        v-text="
                            amortization.percentage >= 100
                                ? `${texts.amortized} (${formatPercentage(amortization.percentage, 0)})`
                                : `${formatPercentage(amortization.percentage)} ${texts.reached}`
                        "
                    />
                    <span
                        v-if="amortization.remainingDays > 0"
                        v-text="
                            `${texts.remaining}: ${formatInteger(amortization.remainingDays)} ${orion.upgrades.days} (${formatDate(amortization.date, 'date')})`
                        "
                    />
                </template>
            </AnomalyTile>
        </div>
    </div>
</template>

<script setup lang="ts">
import FloatingMenu from '@stats/components/common/FloatingMenu.vue';
import AnomalyRangeSelect from '@stats/components/orion/AnomalyRangeSelect.vue';
import AnomalySettingsInputs from '@stats/components/orion/AnomalySettingsInputs.vue';
import AnomalyTile from '@stats/components/orion/AnomalyTile.vue';
import { useAnomalyFormats } from '@stats/components/orion/useAnomalyFormats';
import ConversionRateSettings from '@stats/components/settings/ConversionRateSettings.vue';
import DateRangeSettings from '@stats/components/settings/DateRangeSettings.vue';
import { useAnomalyStore } from '@stats/data/AnomalyDataModule';
import { useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import { formatDate, formatNumber, translations } from '@stats/i18n';
import { getItemValue, metalPackagePrice, shopDiscount } from '@stats/models/anomalies/itemValue';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';
import { computed, ref } from 'vue';

const anomalyStore = useAnomalyStore();

const settingsStore = useSettingsStore();

const statisticsStore = useAnomalyStatisticsStore();

const { unit, formatInteger, formatShort, formatPercentage, formatRatio } = useAnomalyFormats();

const oneDigit: Intl.NumberFormatOptions = { maximumFractionDigits: 1 };

const showSettings = ref(false);

const orion = computed(() => translations().extension.orion);

const texts = computed(() => orion.value.tiles);

const summary = computed(() => statisticsStore.summary);

const recent = computed(() => statisticsStore.recent);

const totalIncome = computed(() => statisticsStore.totalIncome);

const amortization = computed(() => statisticsStore.amortization);

const expeditionCount = computed(() => statisticsStore.selectedExpeditions.length);

const expeditionValue = computed(() =>
    statisticsStore.selectedExpeditions.reduce((acc, expedition) => acc + expedition.value, 0),
);

const lostShips = computed(() => statisticsStore.lostShips);

const lostShipTypes = computed(() => ShipTypes.filter(ship => lostShips.value.ships[ship] > 0));

const totalLabel = computed(() => {
    const { includeExpeditions, includeLostShips } = statisticsStore;
    if (includeLostShips) {
        return includeExpeditions ? texts.value.totalWithExpeditionsAfterLosses : texts.value.totalAfterLosses;
    }
    return includeExpeditions ? texts.value.totalWithExpeditions : orion.value.totalValue;
});

const totalValue = computed(
    () =>
        summary.value.value
        + (statisticsStore.includeExpeditions ? expeditionValue.value : 0)
        - (statisticsStore.includeLostShips ? lostShips.value.value : 0),
);

const netRatio = computed(() => {
    const { valueWithCosts, lithiumCosts, lithiumIncome } = summary.value;
    return lithiumCosts > lithiumIncome
        ? formatRatio(valueWithCosts, lithiumCosts - lithiumIncome)
        : texts.value.lithiumProfit;
});

const anomalyCount = computed(
    () => new Set(statisticsStore.selectedCollections.map(({ event }) => event.anomalyId).filter(id => id != '')).size,
);

const others = computed(() => {
    const rewards = statisticsStore.selectedCollections.flatMap(({ event }) => event.others);
    return (['lifeform-experience', 'artifacts'] as const).map(type => ({
        type,
        amount: rewards.filter(reward => reward.type == type).reduce((acc, reward) => acc + reward.amount, 0),
    }));
});

const items = computed(() => {
    const result = { amount: 0, darkMatter: 0, value: 0 };
    for (const item of statisticsStore.selectedCollections.flatMap(({ event }) => event.items)) {
        const { darkMatter, metal } = getItemValue(item, statisticsStore.metalPerDay);
        result.amount += item.amount;
        result.darkMatter += darkMatter;
        result.value += getMsuOrDsu({ metal });
    }
    return result;
});

const recentPeriod = computed(() => {
    const { isLastWeek, anomalies, from, to } = recent.value;
    const period = isLastWeek ? texts.value.lastDays : `${formatInteger(anomalies)} ${texts.value.lastAnomalies}`;
    return `${period} (${formatDate(from, 'date')} – ${formatDate(to, 'date')})`;
});

const formatIncome = ({ valuePerDay }: { valuePerDay: number }) => (valuePerDay > 0 ? formatShort(valuePerDay) : '–');

const getIncomeDetails = ({ value, days }: { value: number; days: number }) =>
    `${formatShort(value)} ÷ ${formatInteger(days)} ${orion.value.upgrades.days}`;

const toBillions = (value: number | undefined) => (value == null ? '' : Math.round(value / 1e6) / 1e3);

/** an empty input resets the setting, so that the calculated value is used */
function updateNumber(key: 'lithiumPerHour' | 'metalPerDay' | 'investment', event: Event, factor = 1) {
    const value = (event.target as HTMLInputElement).valueAsNumber;
    statisticsStore.updateSettings({ [key]: value > 0 ? value * factor : undefined });
}
</script>

<style lang="scss" scoped>
.overview {
    display: grid;
    align-content: start;
    row-gap: 16px;
}

.header {
    display: flex;
    align-items: start;
    justify-content: space-between;
    gap: 8px;
    z-index: 1;
}

.tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    gap: 8px;
}
</style>
