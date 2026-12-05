import { Message } from '@ogame-tracker/shared/messages/Message';
import { MessageType } from '@ogame-tracker/shared/messages/MessageType';
import {
    AnomalyRewardMessage,
    TrackAnomalyMissionMessage,
    TrackAnomalyRewardMessage,
} from '@ogame-tracker/shared/messages/tracking/anomalies';
import { MessageTrackingErrorMessage } from '@ogame-tracker/shared/messages/tracking/misc';
import { AnomalyReward } from '@ogame-tracker/shared/models/anomalies/AnomalyReward';
import { PlanetType } from '@ogame-tracker/shared/models/ogame/common/PlanetType';
import { OgameRawMessageType } from '@ogame-tracker/shared/models/ogame/messages/OgameRawMessageType';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { ShipType } from '@ogame-tracker/shared/models/ogame/ships/ShipType';
import { getOgameMeta } from '@ogame-tracker/shared/ogame-web/getOgameMeta';
import { ogameMetasEqual } from '@ogame-tracker/shared/ogame-web/ogameMetasEqual';
import { sendMessage } from '@ogame-tracker/shared/communication/sendMessage';
import { createRecord } from '@ogame-tracker/shared/utils/createRecord';
import { getMessageAttributes } from '@ogame-tracker/shared/utils/getMessageAttributes';
import { parseCoordinates } from '@ogame-tracker/shared/utils/parseCoordinates';
import { parseIntSafe } from '@ogame-tracker/shared/utils/parseNumbers';
import { _logError } from '@ogame-tracker/shared/utils/_log';
import { _throw } from '@ogame-tracker/shared/utils/_throw';
import { messageTrackingUuid } from '@ogame-tracker/shared/uuid';
import { cssClasses } from './utils';
import {
    AnomalyRewardTrackingNotificationMessage,
    AnomalyRewardTrackingNotificationMessageData,
    NotificationType,
} from '@ogame-tracker/shared/messages/notifications';
import { v4 } from 'uuid';

// technology names used as attributes of <technology-icon> elements
const shipTypesByTechnologyName: Record<string, ShipType> = {
    transportersmall: ShipType.smallCargo,
    transporterlarge: ShipType.largeCargo,
    fighterlight: ShipType.lightFighter,
    fighterheavy: ShipType.heavyFighter,
    cruiser: ShipType.cruiser,
    battleship: ShipType.battleship,
    colonyship: ShipType.colonyShip,
    recycler: ShipType.recycler,
    espionageprobe: ShipType.espionageProbe,
    bomber: ShipType.bomber,
    solarsatellite: ShipType.solarSatellite,
    destroyer: ShipType.destroyer,
    deathstar: ShipType.deathStar,
    interceptor: ShipType.battlecruiser,
    resbuggy: ShipType.crawler,
    reaper: ShipType.reaper,
    explorer: ShipType.pathfinder,
};

function onRewardMessage(message: Message<MessageType, any>) {
    if (!ogameMetasEqual(getOgameMeta(), message.ogameMeta)) {
        return;
    }

    switch (message.type) {
        case MessageType.AnomalyReward:
        case MessageType.NewAnomalyReward: {
            const reward = (message as AnomalyRewardMessage).data;
            const div = document.querySelector(`div.msg[data-msg-id="${reward.id}"]`);
            div?.classList.remove(cssClasses.messages.waitingToBeProcessed);
            div?.classList.add(cssClasses.messages.processed, cssClasses.messages.anomalyReward);

            if (message.type == MessageType.NewAnomalyReward) {
                addToNotification(reward);
            }
            break;
        }

        case MessageType.TrackingError: {
            const { type, id } = (message as MessageTrackingErrorMessage).data;
            if (type != 'anomaly-reward') {
                break;
            }

            const div = document.querySelector(`div.msg[data-msg-id="${id}"]`);
            div?.classList.remove(cssClasses.messages.waitingToBeProcessed);
            div?.classList.add(cssClasses.messages.error);
            break;
        }
    }
}

const notificationId = v4();
const totalRewards: AnomalyRewardTrackingNotificationMessageData = {
    count: 0,
    resources: createRecord(ResourceTypes, 0),
    ships: 0,
};

function addToNotification(reward: AnomalyReward) {
    totalRewards.count++;
    ResourceTypes.forEach(resource => (totalRewards.resources[resource] += reward.resources[resource]));
    totalRewards.ships += Object.values(reward.ships).reduce((acc, amount) => acc + (amount ?? 0), 0);

    const notification: AnomalyRewardTrackingNotificationMessage = {
        type: MessageType.Notification,
        ogameMeta: getOgameMeta(),
        senderUuid: messageTrackingUuid,
        data: {
            type: NotificationType.AnomalyRewardTracking,
            messageId: notificationId,
            ...totalRewards,
        },
    };
    sendMessage(notification);
}

function trackRewardMessages(messages: Element[]) {
    for (const msg of messages) {
        msg.classList.add(cssClasses.messages.base);

        try {
            const reward = parseRewardMessage(msg);
            const workerMessage: TrackAnomalyRewardMessage = {
                type: MessageType.TrackAnomalyReward,
                ogameMeta: getOgameMeta(),
                data: reward,
                senderUuid: messageTrackingUuid,
            };
            sendMessage(workerMessage);

            msg.classList.add(cssClasses.messages.waitingToBeProcessed);
        } catch (error) {
            _logError(error);
            msg.classList.add(cssClasses.messages.error);
        }
    }
}

function parseRewardMessage(msg: Element): AnomalyReward {
    const id = parseIntSafe(msg.getAttribute('data-msg-id') ?? _throw('Cannot find message id'), 10);
    const element = msg.querySelector('.rawMessageData') ?? _throw('Cannot find rawMessageData element');
    const { timestamp: date } = getMessageAttributes(element, {
        timestamp: {
            optional: false,
            conversion: value => parseIntSafe(value, 10) * 1000,
        },
    });

    // the first link in the message text points to the anomaly, the second one to the receiving planet or moon
    const anomalyCoordinates =
        msg.querySelector('.msgContent a.txt_link')?.textContent?.trim() ?? _throw('Cannot find anomaly coordinates');

    const resources = createRecord(ResourceTypes, 0);
    const ships: Partial<Record<ShipType, number>> = {};
    const other: AnomalyReward['other'] = [];

    for (const item of msg.querySelectorAll('.content-box .loot-item')) {
        const icon = item.firstElementChild ?? _throw('Cannot find loot icon');
        const name = icon.getAttribute('data-tooltip-title') ?? item.textContent?.trim() ?? '';
        // "<name>: <unformatted amount>"
        const amountText =
            icon.getAttribute('aria-description')?.split(':').pop() ?? item.querySelector('.loot-details')?.textContent;
        const amount = parseIntSafe(amountText?.replace(/[^\d]/g, '') || '0', 10);

        const resource = ResourceTypes.find(
            r => icon.tagName.toLowerCase() == 'resource-icon' && icon.classList.contains(r),
        );
        if (resource != null) {
            resources[resource] += amount;
            continue;
        }

        const ship =
            icon.tagName.toLowerCase() == 'technology-icon'
                ? [...icon.attributes].map(attr => shipTypesByTechnologyName[attr.name]).find(s => s != null)
                : undefined;
        if (ship != null) {
            ships[ship] = (ships[ship] ?? 0) + amount;
            continue;
        }

        other.push({ name, amount });
    }

    return {
        id,
        date,
        coordinates: parseCoordinates(anomalyCoordinates, PlanetType.anomaly),
        resources,
        ships,
        other,
    };
}

function trackMissionMessages(messages: Element[]) {
    for (const msg of messages) {
        msg.classList.add(cssClasses.messages.base);

        try {
            const element = msg.querySelector('.rawMessageData') ?? _throw('Cannot find rawMessageData element');
            // the mission name is only part of the message for some mission types (e.g. deliveries)
            const {
                timestamp: date,
                targetplanetid: anomalyId,
                coords: coordinates,
                targetplanetname: name,
            } = getMessageAttributes(element, {
                timestamp: {
                    optional: false,
                    conversion: value => parseIntSafe(value, 10) * 1000,
                },
                targetplanetid: {
                    optional: false,
                    conversion: value => parseIntSafe(value, 10),
                },
                coords: {
                    optional: false,
                    conversion: value => parseCoordinates(value, PlanetType.anomaly),
                },
                targetplanetname: {
                    optional: true,
                    conversion: value => value,
                },
            });

            const workerMessage: TrackAnomalyMissionMessage = {
                type: MessageType.TrackAnomalyMission,
                ogameMeta: getOgameMeta(),
                data: { anomalyId, date, coordinates, name: name ?? null },
                senderUuid: messageTrackingUuid,
            };
            sendMessage(workerMessage);
        } catch (error) {
            _logError(error);
        }
    }
}

export const anomalyRewardTracking = {
    onMessage: onRewardMessage,
    messageType: OgameRawMessageType.anomalyRewardArrival,
    track: trackRewardMessages,
};

export const anomalyMissionTracking = {
    onMessage: () => {},
    messageType: OgameRawMessageType.anomalyFleetHolding,
    track: trackMissionMessages,
};
