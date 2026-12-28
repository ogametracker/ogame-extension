<template>
    <div class="upgrades">
        <div class="inputs">
            <label>
                <span v-text="texts.show" />
                <select :value="statisticsStore.upgradeCount" @change="update('count', $event)">
                    <option v-for="count in counts" :key="count" :value="count" v-text="count" />
                </select>
            </label>
            <label v-for="booster in boosters" :key="booster.key">
                <span v-text="booster.label" />
                <select :value="booster.value ?? ''" @change="update(booster.key, $event)">
                    <option value="" v-text="`${texts.asInGame}: ${formatBooster(booster.active)}`" />
                    <option
                        v-for="percentage in boosterPercentages"
                        :key="percentage"
                        :value="percentage"
                        v-text="formatBooster(percentage)"
                    />
                </select>
            </label>
            <label>
                <span v-text="texts.playerClass" />
                <select :value="statisticsStore.isGeneral ? 'general' : 'other'" @change="updateClass($event)">
                    <option value="general" v-text="texts.general" />
                    <option value="other" v-text="texts.otherClass" />
                </select>
            </label>
            <template v-if="statisticsStore.isGeneral">
                <label :title="texts.pvpShareInfo">
                    <span v-text="texts.pvpShare" />
                    <input
                        type="number"
                        min="0"
                        max="100"
                        :value="Math.round(parameters.pvpShare * 100)"
                        @change="update('pvpShare', $event)"
                    />
                    <span>%</span>
                </label>
                <span
                    v-text="`${texts.generalBonus}: ${formatPercentage(statisticsStore.generalBonus.total * 100, 2)}`"
                />
                <span v-if="maxDiscount > 0" v-text="`${texts.researchDiscount}: ${discounts}`" />
            </template>
        </div>

        <span v-if="missingData != null" v-text="missingData" />
        <template v-else-if="statisticsStore.nextUpgrades != null">
            <span v-if="unknownValue != null" v-text="unknownValue" />
            <GridTable :columns="columns" :items="rows" row-borders>
                <template #cell-upgrade="{ value }">
                    <b v-text="value" />
                </template>
                <template #cell-planets="{ value, item }">
                    <span v-text="value" :title="item.planetNames" />
                </template>
                <template #cell-cost="{ value, item }">
                    <span class="cost">
                        <span v-text="formatBillions(value)" />
                        <small v-if="item.costPerPlanet != null">
                            {{ formatBillions(item.costPerPlanet) }} {{ texts.perPlanet }}
                        </small>
                    </span>
                </template>
                <template #cell-days="{ value, item }">
                    <span v-text="value" :title="item.lastLevel" />
                </template>
            </GridTable>
            <span
                v-if="unknownValue == null"
                v-text="
                    `${texts.today}: ${formatShort(statisticsStore.nextUpgrades.valuePerDay)} ${unit} ${orion.tiles.perDay} (${formatShort(parameters.lithiumPerDay)} ${orion.lithium} × ${formatRatio(parameters.valuePerLithium, 1)} ${unit}/Li). ${texts.levelsFrom} ${formatDate(anomalyStore.buildings!.date, 'date')}.`
                "
            />
            <span class="info" v-text="texts.info" />
        </template>
    </div>
</template>

<script setup lang="ts">
import GridTable from '@stats/components/common/GridTable.vue';
import type { GridTableColumn } from '@stats/components/common/GridTable.vue';
import { useAnomalyFormats } from '@stats/components/orion/useAnomalyFormats';
import { useAnomalyStore } from '@stats/data/AnomalyDataModule';
import { useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import { formatDate, formatNumber, translations } from '@stats/i18n';
import type { AnomalyUpgrade } from '@stats/models/anomalies/upgrades';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import type { AnomalySettings } from '@ogame-tracker/shared/models/universe-specific-settings/UniverseSpecificSettings';
import { computed } from 'vue';

type UpgradeSettings = NonNullable<AnomalySettings['upgrades']>;

const counts = [5, 10, 15, 25];

const boosterPercentages = [0, 10, 15, 20, 25, 30, 35, 40];

const anomalyStore = useAnomalyStore();

const statisticsStore = useAnomalyStatisticsStore();

const { unit, formatInteger, formatShort, formatPercentage, formatRatio } = useAnomalyFormats();

const orion = computed(() => translations().extension.orion);

const texts = computed(() => orion.value.upgrades);

const parameters = computed(() => statisticsStore.upgradeParameters);

const boosters = computed(() => {
    const settings = statisticsStore.settings.upgrades;
    const active = anomalyStore.buildings?.boosters;
    return [
        {
            key: 'resourceBooster' as const,
            label: texts.value.resourceBooster,
            value: settings?.resourceBooster,
            active: active?.resources ?? 0,
        },
        {
            key: 'shipBooster' as const,
            label: texts.value.shipBooster,
            value: settings?.shipBooster,
            active: active?.ships ?? 0,
        },
    ];
});

const maxDiscount = computed(() => Math.max(0, ...statisticsStore.upgradePlanets.map(p => p.researchDiscount)));

const discounts = computed(() => {
    const min = Math.min(...statisticsStore.upgradePlanets.map(p => p.researchDiscount));
    const max = formatPercentage(maxDiscount.value * 100, 2);
    return min < maxDiscount.value ? `${formatPercentage(min * 100, 2)} – ${max}` : max;
});

const missingData = computed(() => {
    if (statisticsStore.upgradePlanets.length == 0) {
        return orion.value.tiles.openEmpire;
    }
    return statisticsStore.nextUpgrades == null ? texts.value.missingCollections : null;
});

/** the upgrades and their costs are known anyway, but not the additional value per day */
const unknownValue = computed(() => {
    if (parameters.value.valuePerLithium <= 0) {
        return texts.value.onlyMessages;
    }
    return statisticsStore.lithiumPerDay <= 0 ? texts.value.missingLithium : null;
});

const formatBooster = (percentage: number) => (percentage > 0 ? `+${formatPercentage(percentage)}` : texts.value.none);

/** the costs are in billions, small amounts need more decimals */
const formatBillions = (value: number) =>
    formatNumber(value / 1e9, { maximumFractionDigits: value < 1e9 ? 3 : value < 1e10 ? 1 : 0 });

const formatDays = (days: number) => `${formatInteger(days)} ${texts.value.days}`;

const rows = computed(() =>
    (statisticsStore.nextUpgrades?.upgrades ?? []).map((upgrade, i) => ({
        index: i + 1,
        upgrade: orion.value.upgradeNames[upgrade.type],
        levels: `${upgrade.fromLevel}${upgrade.maxFromLevel > upgrade.fromLevel ? `–${upgrade.maxFromLevel}` : ''} → ${upgrade.toLevel}`,
        planets: `${upgrade.planetIndices.length} / ${statisticsStore.upgradePlanets.length}`,
        planetNames: upgrade.planetIndices.map(index => statisticsStore.upgradePlanets[index].name).join('\n'),
        ...upgrade.cost,
        cost: upgrade.costConverted,
        costPerPlanet:
            upgrade.maxFromLevel == upgrade.fromLevel ? upgrade.costConverted / upgrade.planetIndices.length : null,
        additionalValue: unknownValue.value == null ? upgrade.additionalValue : null,
        days: unknownValue.value == null ? formatDays(upgrade.days) : '–',
        lastLevel:
            unknownValue.value == null && upgrade.toLevel - upgrade.fromLevel > 1
                ? `${texts.value.lastLevel}: ${formatDays(upgrade.lastLevelDays)}`
                : undefined,
        totalCost: upgrade.totalCostConverted,
        amortization: getAmortization(upgrade),
    })),
);

/** everything invested so far and the costs up to this upgrade, paid by the income after this upgrade */
function getAmortization(upgrade: AnomalyUpgrade): string {
    const { investment, possibleValuePerDay, nextUpgrades } = statisticsStore;
    if (investment <= 0 || possibleValuePerDay <= 0) {
        return '–';
    }
    const valuePerDay = (possibleValuePerDay * upgrade.valuePerDay) / nextUpgrades!.valuePerDay;
    return formatDays((investment + upgrade.totalCostConverted) / valuePerDay);
}

const columns = computed<GridTableColumn[]>(() => {
    const billions = { formatter: formatBillions };
    const left = { justifyContent: 'flex-start', textAlign: 'left' };
    const inBillions = (label: string) => `${label} (${formatShort(1e9).replace(/[\d.,\s]+/g, '')})`;
    return [
        { key: 'index', label: '#' },
        { key: 'upgrade', label: texts.value.upgrade, style: left },
        { key: 'levels', label: orion.value.level },
        { key: 'planets', label: texts.value.planets },
        ...ResourceTypes.map(resource => ({
            key: resource,
            label: inBillions(translations().extension.resources[resource]),
            ...billions,
        })),
        { key: 'cost', label: inBillions(`${texts.value.costs} ${unit.value}`) },
        {
            key: 'additionalValue',
            label: inBillions(`${texts.value.additionalValue} ${unit.value}`),
            formatter: value =>
                value == null ? '–' : `+${formatNumber(value / 1e9, { maximumFractionDigits: value < 1e8 ? 3 : 2 })}`,
        },
        { key: 'days', label: texts.value.onlyThis },
        { key: 'totalCost', label: inBillions(`${texts.value.totalCosts} ${unit.value}`), ...billions },
        { key: 'amortization', label: texts.value.amortization },
    ];
});

function updateUpgrades(changes: UpgradeSettings) {
    statisticsStore.updateSettings({ upgrades: { ...statisticsStore.settings.upgrades, ...changes } });
}

function update(key: 'count' | 'resourceBooster' | 'shipBooster' | 'pvpShare', event: Event) {
    const { value } = event.target as HTMLInputElement | HTMLSelectElement;
    updateUpgrades({ [key]: value == '' ? undefined : Math.min(100, Math.max(0, Number(value))) });
}

function updateClass(event: Event) {
    updateUpgrades({ isGeneral: (event.target as HTMLSelectElement).value == 'general' });
}
</script>

<style lang="scss" scoped>
.upgrades {
    display: grid;
    align-content: start;
    row-gap: 12px;
}

.inputs {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 20px;

    label {
        display: inline-flex;
        align-items: center;
        gap: 6px;
    }

    input {
        width: 60px;
    }
}

.cost {
    display: flex;
    flex-direction: column;

    small {
        opacity: 0.7;
    }
}

.info {
    max-width: 1100px;
    opacity: 0.7;
}
</style>
