import { _throw } from '@ogame-tracker/shared/utils/_throw';
import { debrisFieldTracking } from './debris-field-report-tracking';
import { Message } from '@ogame-tracker/shared/messages/Message';
import { MessageType } from '@ogame-tracker/shared/messages/MessageType';
import { OgameRawMessageType } from '@ogame-tracker/shared/models/ogame/messages/OgameRawMessageType';
import { parseIntSafe } from '@ogame-tracker/shared/utils/parseNumbers';
import { cssClasses } from './utils';
import { expeditionTracking } from './expedition-tracking';
import { lifeformDiscoveryTracking } from './lifeform-discovery-tracking';
import { combatTracking } from './combat-report-tracking';
import { anomalyMissionTracking, anomalyRewardTracking } from './anomaly-tracking';

type Tracking = {
    onMessage: (message: Message<MessageType, any>) => void;
    messageType: OgameRawMessageType;
    track: (messages: Element[]) => void;
    onInit?: () => void;
};

const trackings: Tracking[] = [
    combatTracking,
    debrisFieldTracking,
    expeditionTracking,
    lifeformDiscoveryTracking,
    anomalyMissionTracking,
    anomalyRewardTracking,
];

let pageContentElement: Element | null = null;

export function initMessageTracking() {
    trackings.forEach(t => {
        chrome.runtime.onMessage.addListener(message => t.onMessage(message));

        t.onInit?.();
    });

    const contentElem = document.querySelector('#pageContent .content') ?? _throw('Cannot find content element');
    const initObserver = new MutationObserver(() => {
        if (pageContentElement?.isConnected != true) {
            setupObserver();
        }
    });
    initObserver.observe(contentElem, { subtree: true, childList: true });
}

function setupObserver() {
    pageContentElement = document.querySelector(`.messagesHolder`);
    const tabContentElement = pageContentElement ?? _throw('Cannot find messages holder element');

    const observer = new MutationObserver(() => {
        trackings.forEach(t => trackMessages(t));
    });

    observer.observe(tabContentElement, { childList: true, subtree: true });
}

function trackMessages(tracking: Tracking) {
    // only track messages from the "Fleets" tab to prevent tracking shared messages
    const activeFleetTab = document.querySelector('.singleTab.marker[data-category-id="2"]');
    if (activeFleetTab == null) {
        return;
    }

    const messages = Array.from(document.querySelectorAll('div.msg[data-msg-id]')).filter(elem => {
        const messageType = parseIntSafe(
            elem.querySelector('.rawMessageData')?.getAttribute('data-raw-messagetype') ?? '-1', // for some reason not all messages have a type attribute, e.g. espionage reports, so we fall back to something unused
        );

        return messageType == tracking.messageType && !elem.classList.contains(cssClasses.messages.base);
    });

    tracking.track(messages);
}
