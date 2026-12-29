import { Anomaly } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import { parseHighestNumber } from '@ogame-tracker/shared/ogame-web/parseDisplayedNumbers';

/** reads a result card of the scanner */
export function readScannedAnomaly(card: Element): Anomaly {
    // level, target, duration, waves, distance, type, costs
    const cells = [...card.querySelectorAll('.scannerResultRow:not(.header) .cell')];
    const isDelivery = card.querySelector('.scannerResultRow .scannerResultTypeIcon.delivery') != null;

    return {
        name: getText(card.querySelector('.scannerResultName')),
        level: parseHighestNumber(cells[0]?.textContent),
        stars: card.querySelectorAll('.scannerResultStars img').length,
        opponent: card.querySelector('.scannerResultTitle .scannerResultTypeIcon.pvp') != null ? 'pvp' : 'pve',
        mission: isDelivery ? 'delivery' : 'combat',
        waves: parseHighestNumber(cells[3]?.textContent),
        lithiumCost: parseHighestNumber(cells[cells.length - 1]?.getAttribute('data-tooltip-title')),
    };
}

/** identifies a result card, the same card is still there when the scan failed */
export function getCardKey(card: Element): string {
    const cells = [...card.querySelectorAll('.scannerResultRow:not(.header) .cell')];
    return [card.querySelector('.scannerResultName'), ...cells].map(getText).join('|');
}

/** reads an accepted mission from the list of missions, null if it is not on the page or already completed */
export function readAcceptedAnomaly(anomalyId: string): Anomaly | null {
    const mission = [...document.querySelectorAll('.anomalyMission')].find(
        element => element.getAttribute('data-space-object-id') == anomalyId,
    );
    const name = getText(mission?.querySelector('.missionNameText'));
    if (mission == null || name == '') {
        return null;
    }

    // first icon: opponent, second icon: type of the mission
    const [opponentIcon, missionIcon] = mission.querySelectorAll('.missionDetailsSubtitle .scannerResultTypeIcon');
    return {
        name,
        level: parseHighestNumber(mission.querySelector('.missionLevel')?.textContent),
        stars: mission.querySelectorAll('.missionDifficultyStars img').length,
        opponent: opponentIcon?.classList.contains('pvp') ? 'pvp' : 'pve',
        mission: missionIcon?.classList.contains('delivery') ? 'delivery' : 'combat',
        waves: parseHighestNumber(mission.querySelector('.nodeWave')?.textContent?.split('/')[1]),
        lithiumCost: null,
    };
}

function getText(element: Element | null | undefined): string {
    return (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
}
