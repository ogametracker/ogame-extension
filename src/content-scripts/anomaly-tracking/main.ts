import { sendMessage } from '@ogame-tracker/shared/communication/sendMessage';
import ingamei18n from '@ogame-tracker/shared/i18n/extension/ingame';
import { ExtensionIngameTranslations } from '@ogame-tracker/shared/i18n/extension/ingame/type';
import { getLanguage } from '@ogame-tracker/shared/i18n/getLanguage';
import { LanguageKey } from '@ogame-tracker/shared/i18n/LanguageKey';
import { Message } from '@ogame-tracker/shared/messages/Message';
import { MessageType } from '@ogame-tracker/shared/messages/MessageType';
import { NewAnomalyEventMessage, TrackAnomalyEventMessage } from '@ogame-tracker/shared/messages/tracking/anomalies';
import {
    AnomalyEvent,
    AnomalyEventCollection,
    AnomalyEventScan,
    AnomalyEventType,
} from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import { getOgameMeta } from '@ogame-tracker/shared/ogame-web/getOgameMeta';
import { removeCollectedAnomalyWaves } from '@ogame-tracker/shared/ogame-web/anomalyMissionCosts';
import { ogameMetasEqual } from '@ogame-tracker/shared/ogame-web/ogameMetasEqual';
import { parseHighestNumber, parseShortNumber } from '@ogame-tracker/shared/ogame-web/parseDisplayedNumbers';
import { getQueryParameters } from '@ogame-tracker/shared/utils/getQueryParameters';
import { internalUuid } from '@ogame-tracker/shared/uuid';
import { getHighestWave, readCollection } from './readCollection';
import { getCardKey, readScannedAnomaly } from './readMission';
import { rememberMissions } from './rememberedMissions';
import { showToast } from './showToast';

import './styles.scss';

// Tracks collected anomaly rewards and the lithium spent on them.
// Only reads what is on the page after the player clicked: no requests to OGame, no clicks.

const queryParams = getQueryParameters(location.search);
if (queryParams.page?.toLowerCase() == 'ingame' && queryParams.component?.toLowerCase() == 'orion') {
    trackAnomalies();
}

function trackAnomalies() {
    const ogameMeta = getOgameMeta();
    const language = getLanguage(ogameMeta.userLanguage) ?? LanguageKey.en;
    const i18n = (ingamei18n[language] ?? ingamei18n.en)!
        .anomalyTracking as ExtensionIngameTranslations['anomalyTracking'];
    const pendingEvents = new Map<string, number>();

    chrome.runtime.onMessage.addListener((message: Message<MessageType, any>) => {
        if (message.type != MessageType.NewAnomalyEvent || !ogameMetasEqual(ogameMeta, message.ogameMeta)) {
            return;
        }
        const { data } = message as NewAnomalyEventMessage;
        const timeout = pendingEvents.get(data.id);
        if (timeout != null) {
            clearTimeout(timeout);
            pendingEvents.delete(data.id);
            showToast(i18n.saved[data.type]);
        }
    });

    function track(event: AnomalyEvent) {
        const showError = () => {
            pendingEvents.delete(event.id);
            showToast(i18n.notSaved, true);
        };
        pendingEvents.set(event.id, window.setTimeout(showError, 5000));

        const message: TrackAnomalyEventMessage = {
            type: MessageType.TrackAnomalyEvent,
            ogameMeta,
            data: event,
            senderUuid: internalUuid,
        };
        try {
            sendMessage(message);
        } catch {
            // the extension was updated or reloaded while the page was open
            clearTimeout(pendingEvents.get(event.id));
            showError();
        }
    }

    trackMissions();
    trackCollections(
        (collection, highestWave) => {
            track(collection);
            const missionList = document.querySelector('.anomalyMissions');
            removeCollectedAnomalyWaves(
                ogameMeta,
                { ...collection, highestWave },
                missionList != null && isVisible(missionList),
            );
        },
        () => showToast(i18n.notSaved, true),
    );
    trackLithiumFinds(track);
    trackScans(track, () => showToast(i18n.notSaved, true));
}

/** calls onSuccess as soon as the condition is met, but only once */
function waitFor(condition: () => boolean, onSuccess: () => void, onTimeout: () => void, timeoutMs: number) {
    const start = Date.now();
    const interval = window.setInterval(() => {
        const isDone = condition();
        if (isDone || Date.now() - start > timeoutMs) {
            clearInterval(interval);
            (isDone ? onSuccess : onTimeout)();
        }
    }, 250);
}

function isVisible(element: Element): boolean {
    return element.isConnected && element.getClientRects().length > 0;
}

function trackMissions() {
    rememberMissions();

    // the list is replaced by the game, e.g. after collecting rewards
    let timeout: number | undefined;
    new MutationObserver(() => {
        timeout ??= window.setTimeout(() => {
            timeout = undefined;
            rememberMissions();
        }, 500);
    }).observe(document.body, { childList: true, subtree: true });
}

function trackCollections(track: (event: AnomalyEventCollection, highestWave: number) => void, onError: () => void) {
    let isWaiting = false;

    document.addEventListener(
        'click',
        event => {
            const button = (event.target as Element | null)?.closest?.('.orionCollectConfirm');
            const popup = button?.closest('.orionCollectRewards') ?? document.querySelector('.orionCollectRewards');
            if (button == null || popup == null || isWaiting) {
                return;
            }

            const collection = readCollection(popup);
            const highestWave = getHighestWave(popup);
            if (collection == null) {
                onError();
                return;
            }

            // the popup closes when the rewards were collected, otherwise it stays open
            isWaiting = true;
            waitFor(
                () => !isVisible(popup) || !isVisible(button),
                () => {
                    isWaiting = false;
                    track(collection, highestWave);
                },
                () => {
                    isWaiting = false;
                    onError();
                },
                15_000,
            );
        },
        true,
    );
}

function trackLithiumFinds(track: (event: AnomalyEvent) => void) {
    // only the german and english texts are known so far
    const regex =
        /(?:zusätzliches\s+Lithium\s+geborgen|Extra\s+Lithium\s+has\s+been\s+recovered[^:]*):?\s*(\d{1,3}(?:[.,]\d{3})+|\d+)/i;
    let last = { lithium: 0, date: 0 };

    new MutationObserver(mutations => {
        for (const mutation of mutations) {
            const nodes = mutation.type == 'characterData' ? [mutation.target] : mutation.addedNodes;
            for (const node of nodes) {
                const lithium = parseHighestNumber(node.textContent?.match(regex)?.[1]);
                const date = Date.now();
                const element = node instanceof Element ? node : node.parentElement;
                // the same text is added multiple times, also to a hidden element when the message is closed
                if (
                    lithium > 0
                    && element != null
                    && isVisible(element)
                    && (lithium != last.lithium || date - last.date > 60_000)
                ) {
                    last = { lithium, date };
                    track({ id: `lithium-find-${date}`, date, type: AnomalyEventType.lithiumFind, lithium });
                }
            }
        }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
}

/** e.g. "50 Systems", from "1:80" to "1:130" */
function getScanArea(): AnomalyEventScan['area'] {
    const text = document.querySelector('#scanner')?.textContent ?? '';
    const systems = parseHighestNumber(text.match(/(\d+)\s*System/)?.[1]);
    const [from, to] = [...text.matchAll(/(?<![\d:[])(\d{1,2}:\d{1,3})(?![\d:])/g)].map(match => match[1]);
    return systems > 0 || to != null ? { systems, from: from ?? '', to: to ?? '' } : undefined;
}

function trackScans(track: (event: AnomalyEvent) => void, onError: () => void) {
    let isWaiting = false;
    const getCards = () => [...document.querySelectorAll('.scannerResultCard')];

    document.addEventListener(
        'click',
        event => {
            const button = (event.target as Element | null)?.closest?.('#scanner .scanButton');
            const costElement = document.querySelector('#scanCostValue');
            if (button == null || costElement == null || isWaiting) {
                return;
            }

            const lithiumCost =
                parseHighestNumber(costElement.getAttribute('data-tooltip-title'))
                || parseShortNumber(costElement.textContent);
            if (lithiumCost <= 0) {
                onError();
                return;
            }
            const level = parseHighestNumber(
                document.querySelector<HTMLInputElement>('#scanner .anomalyLevelInput')?.value,
            );

            const area = getScanArea();

            // a successful scan replaces the results. The amount of lithium is no reliable indicator, because it is
            // increased by the production and cheap scans would not be recognized.
            const previousCards = new Set(getCards().map(getCardKey));
            isWaiting = true;
            waitFor(
                () => getCards().some(card => !previousCards.has(getCardKey(card))),
                () => {
                    isWaiting = false;
                    const date = Date.now();
                    track({
                        id: `scan-${date}`,
                        date,
                        type: AnomalyEventType.scan,
                        lithiumCost,
                        level: level || null,
                        ...(area != null && { area }),
                        anomalies: getCards().map(readScannedAnomaly),
                    });
                },
                () => (isWaiting = false),
                10_000,
            );
        },
        true,
    );
}
