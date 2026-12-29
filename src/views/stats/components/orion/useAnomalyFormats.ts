import { useAnomalyStatisticsStore } from '@stats/data/AnomalyStatisticsModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import { formatNumber, translations } from '@stats/i18n';
import { computed } from 'vue';

export function useAnomalyFormats() {
    const settingsStore = useSettingsStore();
    const statisticsStore = useAnomalyStatisticsStore();

    /** MSU or DSU */
    const unit = computed(() =>
        settingsStore.settings.conversionRates.mode == 'msu'
            ? translations().extension.common.msu
            : translations().extension.common.dsu,
    );

    const formatInteger = (value: number) => formatNumber(value, { maximumFractionDigits: 0 });

    const formatShort = (value: number) =>
        Math.abs(value) < 1e6
            ? formatInteger(value)
            : formatNumber(value, { notation: 'compact', maximumFractionDigits: 2 });

    /** depends on the setting of the player */
    const formatValue = (value: number) =>
        statisticsStore.settings.shortNumbers ? formatShort(value) : formatInteger(value);

    const formatPercentage = (value: number, digits = 1) =>
        formatNumber(value / 100, { style: 'percent', maximumFractionDigits: digits });

    const formatRatio = (value: number, lithium: number) =>
        lithium > 0 ? formatNumber(value / lithium, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '–';

    return { unit, formatInteger, formatShort, formatValue, formatPercentage, formatRatio };
}
