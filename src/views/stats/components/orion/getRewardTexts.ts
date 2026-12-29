import { getOtherRewardLabel } from '@stats/data/AnomalyDataModule';
import { formatNumber, translations } from '@stats/i18n';
import type { AnomalyEventCollection } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';

export interface AnomalyReward {
    name: string;
    amount: number;
}

export function getRewards(event: AnomalyEventCollection): AnomalyReward[] {
    const { ogame, extension } = translations();
    return [
        ...ResourceTypes.map(res => ({ name: extension.resources[res], amount: event.resources[res] })),
        ...ShipTypes.map(ship => ({ name: ogame.ships[ship], amount: event.ships[ship] ?? 0 })),
        ...event.items.map(({ name, amount }) => ({ name, amount })),
        ...event.others.map(({ type, name, amount }) => ({ name: getOtherRewardLabel(type ?? name), amount })),
    ].filter(reward => reward.amount > 0);
}

export const getRewardTexts = (event: AnomalyEventCollection) =>
    getRewards(event).map(reward => `${formatNumber(reward.amount)} ${reward.name}`);
