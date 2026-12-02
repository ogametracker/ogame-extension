import { computed } from 'vue';
import { startOfDay } from 'date-fns';
import { ResourceType } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { useAnomalyRewardStore } from '@stats/data/AnomalyRewardDataModule';
import { useCombatReportStore } from '@stats/data/CombatReportDataModule';
import { useSettingsStore } from '@stats/data/SettingsDataModule';
import { getMsuOrDsu } from '@stats/models/settings/getMsuOrDsu';

/** all values are resource units converted to MSU or DSU, costs and losses are negative */
export interface DailyAnomalyBalance {
    date: number;
    rewardResources: number;
    rewardShips: number;
    lostShips: number;
    lithiumCost: number;
    total: number;
}

export function useAnomalyBalance() {
    const anomalyRewardStore = useAnomalyRewardStore();
    const combatReportStore = useCombatReportStore();
    const settingsStore = useSettingsStore();

    const balancePerDay = computed<Partial<Record<number, DailyAnomalyBalance>>>(() => {
        const {
            expeditionFoundShipsResourceUnits: found,
            lostShipsResourceUnits: lost,
            anomalies,
        } = settingsStore.settings;
        const foundFactors: Record<ResourceType, number> = {
            metal: found.factor,
            crystal: found.factor,
            deuterium: found.deuteriumFactor,
        };
        const lostFactors: Record<ResourceType, number> = {
            metal: lost.factor,
            crystal: lost.factor,
            deuterium: lost.deuteriumFactor,
        };

        const result: Partial<Record<number, DailyAnomalyBalance>> = {};
        const getDay = (date: number) => (result[date] ??= getEmptyBalance(date));

        for (const reward of anomalyRewardStore.dailyResultsArray) {
            const day = getDay(reward.date);
            day.rewardResources += getMsuOrDsu(reward.resources);
            day.rewardShips += getMsuOrDsu(reward.shipResourceUnits, foundFactors);
            day.lithiumCost -= getMsuOrDsu({
                metal: reward.lithiumCost * anomalies.lithiumMetalValue,
                crystal: 0,
                deuterium: 0,
            });
        }

        for (const combats of combatReportStore.dailyResultsArray) {
            const lostShips = getMsuOrDsu(combats.lostShips.onAnomalies.resourceUnits, lostFactors);
            if (lostShips > 0) {
                getDay(combats.date).lostShips -= lostShips;
            }
        }

        Object.values(result).forEach(day => {
            day!.total = day!.rewardResources + day!.rewardShips + day!.lostShips + day!.lithiumCost;
        });
        return result;
    });

    const balanceArray = computed(() => Object.values(balancePerDay.value) as DailyAnomalyBalance[]);

    const firstDay = computed(() => {
        const days = Object.keys(balancePerDay.value).map(day => parseInt(day, 10));
        return days.length > 0 ? Math.min(...days) : startOfDay(Date.now()).getTime();
    });

    return { balancePerDay, balanceArray, firstDay };
}

function getEmptyBalance(date: number): DailyAnomalyBalance {
    return { date, rewardResources: 0, rewardShips: 0, lostShips: 0, lithiumCost: 0, total: 0 };
}
