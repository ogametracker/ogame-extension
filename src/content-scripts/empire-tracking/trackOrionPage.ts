import { sendMessage } from '@ogame-tracker/shared/communication/sendMessage';
import { MessageType } from '@ogame-tracker/shared/messages/MessageType';
import { TrackAnomalyCostMessage } from '@ogame-tracker/shared/messages/tracking/anomalies';
import { AnomalyCost, AnomalyCostMission } from '@ogame-tracker/shared/models/anomalies/AnomalyCost';
import { getOgameMeta } from '@ogame-tracker/shared/ogame-web/getOgameMeta';
import { _logDebug } from '@ogame-tracker/shared/utils/_log';
import { empireTrackingUuid } from '@ogame-tracker/shared/uuid';

// The rewards themselves are tracked from the "anomaly reward arrived" messages.
// The lithium (or dark matter) cost of collecting them is only shown on this page, so it is tracked when collecting.

// all ways to collect anomaly rewards: directly, via the confirmation overlay or by paying dark matter instead of lithium
const collectButtonSelector = '.directCollect, .orionCollectConfirm, .orionCollectDarkMatterConfirm';
// completed missions show the cost below the rewards, running missions inside the collect button
const lithiumCostSelector = '.missionCompletedCost, .collectRewards .btnSub';
const collectResultTimeoutMs = 15_000;
const missionMetaStorageKey = 'ogame-tracker.orion.mission-meta';

const collectingAnomalies = new Set<number>();

export function trackOrionPage() {
    let cacheTimeout: number | undefined;
    const observer = new MutationObserver(() => {
        clearTimeout(cacheTimeout);
        cacheTimeout = window.setTimeout(() => cacheMissionMeta(), 250);
    });
    observer.observe(document.documentElement, { subtree: true, childList: true });

    // capture phase: the cost must be read before OGame refreshes the mission list
    document.addEventListener('click', event => void onClick(event), true);
}

async function onClick(event: MouseEvent) {
    const button = (event.target as Element | null)?.closest(collectButtonSelector);
    if (button == null) {
        return;
    }

    const anomalyId = parseNumber(
        button.getAttribute('data-space-object-id')
            ?? button.closest('[data-space-object-id]')?.getAttribute('data-space-object-id'),
    );
    if (anomalyId == null || collectingAnomalies.has(anomalyId)) {
        return;
    }

    const cost = readCost(button, anomalyId);

    collectingAnomalies.add(anomalyId);
    try {
        const result = await waitForCollectResult();
        if (result != 'success') {
            _logDebug(`collecting rewards of anomaly ${anomalyId} did not succeed (${result})`);
            return;
        }

        const message: TrackAnomalyCostMessage = {
            type: MessageType.TrackAnomalyCost,
            ogameMeta: getOgameMeta(),
            data: cost,
            senderUuid: empireTrackingUuid,
        };
        sendMessage(message);
    } finally {
        collectingAnomalies.delete(anomalyId);
    }
}

function readCost(button: Element, anomalyId: number): AnomalyCost {
    const overlay = button.closest('.orionCollectRewards, .orionCollectRewardsDarkMatter');
    const card = document.querySelector(`.anomalyMission[data-space-object-id="${anomalyId}"]`);

    const darkMatter = button.matches('.orionCollectDarkMatterConfirm')
        ? (parseNumber(button.closest('[data-dark-matter-price]')?.getAttribute('data-dark-matter-price')) ?? 0)
        : 0;
    const lithium =
        darkMatter > 0
            ? 0
            : (parseNumber(overlay?.querySelector(lithiumCostSelector)?.textContent)
              ?? parseNumber(card?.querySelector(lithiumCostSelector)?.textContent)
              ?? 0);

    const date = Date.now();
    return {
        id: `${anomalyId}-${date}`,
        date,
        anomalyId,
        mission: getMissionMeta(anomalyId, card),
        lithium,
        darkMatter,
    };
}

function waitForCollectResult(): Promise<'success' | 'error' | 'timeout'> {
    return new Promise(resolve => {
        const observer = new MutationObserver(mutations => {
            for (const node of mutations.flatMap(mutation => [...mutation.addedNodes])) {
                if (!(node instanceof Element)) {
                    continue;
                }

                if (node.matches('.notification-success') || node.querySelector('.notification-success') != null) {
                    finish('success');
                    return;
                }
                if (node.matches('.notification-error') || node.querySelector('.notification-error') != null) {
                    finish('error');
                    return;
                }
            }
        });
        const timeout = window.setTimeout(() => finish('timeout'), collectResultTimeoutMs);

        function finish(result: 'success' | 'error' | 'timeout') {
            observer.disconnect();
            clearTimeout(timeout);
            resolve(result);
        }

        observer.observe(document.documentElement, { subtree: true, childList: true });
    });
}

/** completed missions are shown without their title, so the details of all visible missions are remembered */
function cacheMissionMeta() {
    const titles = document.querySelectorAll('.anomalyMission .missionDetailsTitle');
    if (titles.length == 0) {
        return;
    }

    const cache = loadMissionMetaCache();
    for (const title of titles) {
        const card = title.closest('.anomalyMission');
        const anomalyId = parseNumber(
            title.getAttribute('data-space-object-id') ?? card?.getAttribute('data-space-object-id'),
        );
        if (anomalyId == null || card == null) {
            continue;
        }

        const name = title.querySelector('.missionNameText')?.textContent?.trim() || null;
        // title format: "<name> <level label> <level> - <PvE|PvP> <type>"
        const textWithoutName = (title.textContent ?? '').replace(name ?? '', '');
        const level = parseNumber(textWithoutName.match(/\d[\d.,]*/)?.[0]);

        cache[anomalyId] = { name, level, isPvp: card.classList.contains('pvp') };
    }

    try {
        sessionStorage.setItem(missionMetaStorageKey, JSON.stringify(cache));
    } catch {
        // storage not available
    }
}

function getMissionMeta(anomalyId: number, card: Element | null): AnomalyCostMission {
    cacheMissionMeta();
    return (
        loadMissionMetaCache()[anomalyId] ?? {
            name: null,
            level: null,
            isPvp: card?.classList.contains('pvp') ?? false,
        }
    );
}

function loadMissionMetaCache(): Record<number, AnomalyCostMission> {
    try {
        return JSON.parse(sessionStorage.getItem(missionMetaStorageKey) ?? '{}');
    } catch {
        return {};
    }
}

function parseNumber(text: string | null | undefined): number | null {
    const digits = text?.replace(/[^\d]/g, '') ?? '';
    return digits.length > 0 ? parseInt(digits, 10) : null;
}
