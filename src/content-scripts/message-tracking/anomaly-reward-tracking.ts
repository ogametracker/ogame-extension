import { sendMessage } from '@ogame-tracker/shared/communication/sendMessage';
import { Message } from '@ogame-tracker/shared/messages/Message';
import { MessageType } from '@ogame-tracker/shared/messages/MessageType';
import {
    AnomalyRewardMessage,
    AnomalyRewardMessagesResultMessage,
    TrackAnomalyRewardMessagesMessage,
} from '@ogame-tracker/shared/messages/tracking/anomalies';
import { AnomalyEventType } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import { OgameRawMessageType } from '@ogame-tracker/shared/models/ogame/messages/OgameRawMessageType';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { getOgameMeta } from '@ogame-tracker/shared/ogame-web/getOgameMeta';
import { ogameMetasEqual } from '@ogame-tracker/shared/ogame-web/ogameMetasEqual';
import { parseHighestNumber } from '@ogame-tracker/shared/ogame-web/parseDisplayedNumbers';
import { _logError } from '@ogame-tracker/shared/utils/_log';
import { _throw } from '@ogame-tracker/shared/utils/_throw';
import { getMessageAttributes } from '@ogame-tracker/shared/utils/getMessageAttributes';
import { parseIntSafe } from '@ogame-tracker/shared/utils/parseNumbers';
import { messageTrackingUuid } from '@ogame-tracker/shared/uuid';
import { getShip, getText, readItemTooltip } from '../anomaly-tracking/readRewards';
import { cssClasses } from './utils';

// Adds anomaly rewards that were collected without the extension, e.g. on a mobile device.
// The service worker decides whether the rewards of a message are already tracked.

/** "XP: 1,234,567+1,000", the same gained experience is listed for every lifeform */
const experienceRegex = /(?:Erfahrung|Experience|XP):?\s*[\d.,]+\s*\+\s*(\d{1,3}(?:[.,]\d{3})+|\d+)/g;

function onMessage(message: Message<MessageType, any>) {
    if (
        message.type != MessageType.AnomalyRewardMessagesResult
        || !ogameMetasEqual(getOgameMeta(), message.ogameMeta)
    ) {
        return;
    }

    for (const { messageId, isTracked } of (message as AnomalyRewardMessagesResultMessage).data) {
        // the message may belong to a different page or tab
        const element = document.querySelector(`div.msg[data-msg-id="${messageId}"]`);
        element?.classList.remove(cssClasses.messages.waitingToBeProcessed);
        element?.classList.add(isTracked ? cssClasses.messages.processed : cssClasses.messages.ignored);
    }
}

function trackAnomalyRewards(messages: Element[]) {
    const rewards: AnomalyRewardMessage[] = [];
    const elements: Element[] = [];
    for (const element of messages) {
        try {
            rewards.push(readRewardMessage(element));
            elements.push(element);
            element.classList.add(cssClasses.messages.base, cssClasses.messages.waitingToBeProcessed);
        } catch (error) {
            _logError(error);
            element.classList.add(cssClasses.messages.base, cssClasses.messages.error);
        }
    }
    if (rewards.length == 0) {
        return;
    }

    const message: TrackAnomalyRewardMessagesMessage = {
        type: MessageType.TrackAnomalyRewardMessages,
        ogameMeta: getOgameMeta(),
        data: rewards,
        senderUuid: messageTrackingUuid,
    };
    try {
        sendMessage(message);
    } catch (error) {
        // the extension was updated or reloaded while the page was open
        _logError(error);
        elements.forEach(element => {
            element.classList.remove(cssClasses.messages.waitingToBeProcessed);
            element.classList.add(cssClasses.messages.error);
        });
    }
}

export function readRewardMessage(element: Element): AnomalyRewardMessage {
    const messageId = parseIntSafe(element.getAttribute('data-msg-id') ?? _throw('Cannot find message id'), 10);
    const rawData = element.querySelector('.rawMessageData') ?? _throw('Cannot find rawMessageData element');
    const {
        timestamp: date,
        targetplanetcoordinates: coordinates,
        targetplanetname: planet,
    } = getMessageAttributes(rawData, {
        timestamp: { optional: false, conversion: value => parseIntSafe(value, 10) * 1000 },
        targetplanetcoordinates: { optional: false, conversion: value => value },
        targetplanetname: { optional: true, conversion: value => value },
    });
    if (isNaN(date)) {
        _throw('Message timestamp is NaN');
    }

    const result: AnomalyRewardMessage = {
        id: `message-${messageId}`,
        date,
        type: AnomalyEventType.collection,
        // the first coordinates are those of the anomaly, its id is not part of the message
        anomalyId: getText(element.querySelector('.msgContent')).match(/\[(\d+:\d+:\d+)\]/)?.[1] ?? '',
        anomaly: null,
        target: `${planet ?? ''} [${coordinates}]`.trim(),
        waves: 0,
        lithiumCost: 0,
        resources: { metal: 0, crystal: 0, deuterium: 0 },
        ships: {},
        items: [],
        others: [],
        messageId,
        isFromMessage: true,
    };

    let hasRewards = false;
    for (const loot of element.querySelectorAll('.content-box .loot-item')) {
        const name = getText(loot.querySelector('.loot-name'));
        const amount = parseHighestNumber(loot.querySelector('.amount')?.textContent);
        // items and experience are read below
        if (amount <= 0 || loot.querySelector('shopitem-icon') != null || getText(loot).search(experienceRegex) >= 0) {
            continue;
        }
        hasRewards = true;

        const resourceIcon = loot.querySelector('resource-icon');
        const resource = ResourceTypes.find(r => resourceIcon?.classList.contains(r));
        const ship = getShip(loot, name);
        if (resource != null) {
            result.resources[resource] += amount;
        } else if (ship != null) {
            result.ships[ship] = (result.ships[ship] ?? 0) + amount;
        } else if (resourceIcon?.classList.contains('speciesExperience')) {
            result.others.push({ type: 'lifeform-experience', name, amount });
        } else {
            const isArtifact = resourceIcon?.classList.contains('artifact') == true;
            result.others.push({ type: isArtifact ? 'artifacts' : null, name, amount });
        }
    }

    // the name of an item is only part of the attributes
    for (const icon of element.querySelectorAll('.content-box shopitem-icon')) {
        const description = icon.getAttribute('aria-description') ?? '';
        const name = (icon.getAttribute('data-item-name') ?? description.replace(/:\s*[\d.,]+$/, '')).trim();
        const displayedAmount = (icon.querySelector('.amount') ?? icon.closest('.loot-item')?.querySelector('.amount'))
            ?.textContent;
        if (name != '') {
            hasRewards = true;
            const amount = parseHighestNumber(displayedAmount) || 1;
            result.items.push({ name, amount, ...readItemTooltip(icon) });
        }
    }

    const experiences = [...element.querySelectorAll('.content-box')]
        .flatMap(box => [...getText(box).matchAll(experienceRegex)])
        .map(match => parseHighestNumber(match[1]));
    if (experiences.length > 0) {
        hasRewards = true;
        result.others.push({ type: 'lifeform-experience', name: 'XP', amount: Math.max(...experiences) });
    }

    return hasRewards ? result : _throw('no readable rewards');
}

export const anomalyRewardTracking = {
    onMessage,
    messageType: OgameRawMessageType.anomalyReward,
    track: trackAnomalyRewards,
};
