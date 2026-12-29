import { ResourceType, ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { Settings } from '@ogame-tracker/shared/models/settings/Settings';
import { parseHighestNumber, parseShortNumber } from '@ogame-tracker/shared/ogame-web/parseDisplayedNumbers';

/** average MSU of one ship from "random ships" rewards, taken from collected missions with many small ships */
const averageMsuPerRandomShip = 5_050;
/** PvP missions may reward few but expensive ships, collected ones were always worth roughly this many MSU per lithium */
const minRandomShipsMsuPerLithiumOnPvp = 12;

export interface AnomalyOffer {
    lithiumCost: number;
    /** value of all rewards with a known or estimated value, in MSU or DSU */
    value: number;
    /** random ships are part of the value, their value is only an estimate */
    isEstimated: boolean;
    /** there are rewards that are not part of the value, e.g. items */
    hasUnvaluedRewards: boolean;
    hasItem: boolean;

    opponent: 'pvp' | 'pve';
    mission: 'combat' | 'delivery';
    hours: number;
    waves: number;
}

/** reads the offer from a result card of the anomaly scanner, null if the card has no readable cost */
export function getAnomalyOffer(card: Element, conversionRates: Settings['conversionRates']): AnomalyOffer | null {
    // level, target, duration, waves, distance, type, costs
    const cells = [...card.querySelectorAll('.scannerResultRow:not(.header) .cell')];
    const costCell = cells[cells.length - 1];
    const lithiumCost =
        parseHighestNumber(costCell?.getAttribute('data-tooltip-title')) || parseShortNumber(costCell?.textContent);
    if (lithiumCost <= 0) {
        return null;
    }

    const resources: Record<ResourceType, number> = { metal: 0, crystal: 0, deuterium: 0 };
    let randomShips = 0;
    let hasUnvaluedRewards = false;

    for (const line of card.querySelectorAll('.scannerResultRewards .rewardLine')) {
        const amount = parseHighestNumber(line.querySelector('.rewardAmount')?.textContent);

        const resourceIcon = line.querySelector('resource-icon');
        const resource = ResourceTypes.find(r => resourceIcon?.classList.contains(r));
        if (resource != null) {
            resources[resource] += amount;
        } else if (line.querySelector('.randomShips') != null) {
            randomShips += amount;
        } else {
            hasUnvaluedRewards = true;
        }
    }

    // the mission type icon uses the class "pvp" as well (for combat missions), only the icon in the title is the opponent
    const isPvp = card.querySelector('.scannerResultTitle .scannerResultTypeIcon.pvp') != null;
    const randomShipsMsu =
        randomShips == 0
            ? 0
            : Math.max(
                  randomShips * averageMsuPerRandomShip,
                  isPvp ? lithiumCost * minRandomShipsMsuPerLithiumOnPvp : 0,
              );

    return {
        lithiumCost,
        value: convertResources(resources, randomShipsMsu, conversionRates),
        isEstimated: randomShips > 0,
        hasUnvaluedRewards,
        hasItem: card.querySelector('.scannerResultRewards shopitem-icon') != null,
        opponent: isPvp ? 'pvp' : 'pve',
        mission:
            card.querySelector('.scannerResultRow .scannerResultTypeIcon.delivery') != null ? 'delivery' : 'combat',
        hours: parseHours(cells[2]?.textContent),
        waves: parseHighestNumber(cells[3]?.textContent),
    };
}

function convertResources(
    { metal, crystal, deuterium }: Record<ResourceType, number>,
    msu: number,
    { mode, msu: msuRates, dsu: dsuRates }: Settings['conversionRates'],
): number {
    if (mode == 'msu') {
        return metal + crystal * msuRates.crystal + deuterium * msuRates.deuterium + msu;
    }
    return deuterium + crystal / dsuRates.crystal + (metal + msu) / dsuRates.metal;
}

/** "1h 53m" or "1T 2h" */
function parseHours(text: string | null | undefined): number {
    const getPart = (unit: string) => parseInt(text?.match(new RegExp(`(\\d+)\\s*${unit}`))?.[1] ?? '0', 10);
    return getPart('[dT]') * 24 + getPart('h') + getPart('m') / 60;
}
