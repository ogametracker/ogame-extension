import { AnomalyEventCollection, AnomalyEventType } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { parseHighestNumber } from '@ogame-tracker/shared/ogame-web/parseDisplayedNumbers';
import { getShip, getText, readItemTooltip } from './readRewards';
import { getMission } from './rememberedMissions';

/** number of the last wave that is about to be collected, 0 if unknown */
export function getHighestWave(popup: Element): number {
    const waves = [...popup.querySelectorAll('.collectWaveRow')]
        .filter(row => parseHighestNumber(row.querySelector('.cwCost')?.textContent) > 0)
        .map(row => parseHighestNumber(row.querySelector('.cwWave')?.textContent));
    return Math.max(0, ...waves);
}

/** reads the popup with the rewards that are about to be collected, null if it contains no readable rewards */
export function readCollection(popup: Element): AnomalyEventCollection | null {
    const date = Date.now();
    const anomalyId = popup.getAttribute('data-space-object-id') ?? '';
    // waves that were collected earlier are listed as well, but without lithium costs
    const waves = [...popup.querySelectorAll('.collectWaveRow .cwCost')].filter(
        cost => parseHighestNumber(cost.textContent) > 0,
    );

    const collection: AnomalyEventCollection = {
        id: `collection-${anomalyId}-${date}`,
        date,
        type: AnomalyEventType.collection,
        anomalyId,
        anomaly: getMission(anomalyId),
        target: ['.planetName', '.planetCoods, .planetCoords']
            .map(selector => getText(popup.querySelector('.collectDeliveryTarget')?.querySelector(selector)))
            .filter(text => text != '')
            .join(' '),
        waves: waves.length,
        lithiumCost: parseHighestNumber(popup.querySelector('.collectTotalValue')?.textContent),
        resources: { metal: 0, crystal: 0, deuterium: 0 },
        ships: {},
        items: [],
        others: [],
    };

    let hasRewards = false;
    for (const line of popup.querySelectorAll('.collectSummaryRewards .rewardLine')) {
        const name = getText(line.querySelector('.rewardName'));
        const amount = parseHighestNumber(line.querySelector('.rewardAmount')?.textContent);
        if (amount <= 0) {
            continue;
        }
        hasRewards = true;

        const resourceIcon = line.querySelector('resource-icon');
        const resource = ResourceTypes.find(r => resourceIcon?.classList.contains(r));
        const ship = getShip(line, name);
        const itemIcon = line.querySelector('shopitem-icon');

        if (resource != null) {
            collection.resources[resource] += amount;
        } else if (ship != null) {
            collection.ships[ship] = (collection.ships[ship] ?? 0) + amount;
        } else if (itemIcon != null) {
            collection.items.push({ name, amount, ...readItemTooltip(itemIcon) });
        } else {
            const type = resourceIcon?.classList.contains('speciesExperience')
                ? 'lifeform-experience'
                : resourceIcon?.classList.contains('artifact')
                  ? 'artifacts'
                  : null;
            collection.others.push({ type, name, amount });
        }
    }

    return hasRewards ? collection : null;
}
