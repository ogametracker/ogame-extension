import { AnomalyRewardMessage, AnomalyRewardMessageResult } from '@ogame-tracker/shared/messages/tracking/anomalies';
import {
    AnomalyEvent,
    AnomalyEventCollection,
    AnomalyEventType,
} from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';

/** rewards are delivered by a fleet, that's why the message arrives later than the click */
const maxDeliveryTime = 7 * 24 * 60 * 60 * 1000;
/** the clocks of browser and server may differ */
const clockTolerance = 15 * 60 * 1000;

interface MatchResult {
    /** rewards that are not tracked yet */
    newEvents: AnomalyRewardMessage[];
    /** already tracked collections, now linked to their message */
    linkedEvents: AnomalyEventCollection[];
    results: AnomalyRewardMessageResult[];
}

/** finds out which messages belong to an already tracked collection, every collection belongs to only one message */
export function matchRewardMessages(events: AnomalyEvent[], messages: AnomalyRewardMessage[]): MatchResult {
    const collections = events.filter(event => event.type == AnomalyEventType.collection);
    const trackedIds = new Set(collections.map(collection => collection.messageId));
    const unlinked = new Set(collections.filter(collection => collection.messageId == null));

    const result: MatchResult = { newEvents: [], linkedEvents: [], results: [] };
    let pending: AnomalyRewardMessage[] = [];
    for (const message of [...messages].sort((a, b) => a.date - b.date)) {
        if (trackedIds.has(message.messageId)) {
            result.results.push({ messageId: message.messageId, isTracked: true });
        } else {
            trackedIds.add(message.messageId);
            pending.push(message);
        }
    }

    const findCollection = (
        message: AnomalyRewardMessage,
        tolerance: number,
        hasSameRewards: (a: AnomalyEventCollection, b: AnomalyEventCollection) => boolean,
    ) =>
        [...unlinked]
            .filter(
                ({ date, target }) =>
                    date >= message.date - maxDeliveryTime
                    && date <= message.date + tolerance
                    && getCoordinates(target) == getCoordinates(message.target),
            )
            .filter(collection => hasSameRewards(collection, message))
            .sort((a, b) => b.date - a.date)[0];

    // collections before the message are preferred, the tolerance is only used for the remaining messages
    for (const tolerance of [0, clockTolerance]) {
        pending = pending.filter(message => {
            const collection = findCollection(message, tolerance, areRewardsEqual);
            if (collection == null) {
                return true;
            }
            unlinked.delete(collection);
            result.linkedEvents.push({ ...collection, messageId: message.messageId });
            result.results.push({ messageId: message.messageId, isTracked: true });
            return false;
        });
    }

    for (const message of pending) {
        // rather miss a reward than count it twice
        const isUnclear = findCollection(message, clockTolerance, areRewardsSimilar) != null;
        if (!isUnclear) {
            result.newEvents.push(message);
        }
        result.results.push({ messageId: message.messageId, isTracked: !isUnclear });
    }
    return result;
}

function getCoordinates(target: string): string | undefined {
    return target.match(/\d+:\d+:\d+/)?.[0];
}

type Amounts = Map<string, number>;

function getAmounts({ resources, ships }: AnomalyEventCollection): Amounts {
    return new Map([...Object.entries(resources), ...Object.entries(ships)].filter(([, amount]) => amount > 0));
}

function getOtherAmounts({ items, others }: AnomalyEventCollection): Amounts {
    const amounts: Amounts = new Map();
    for (const { key, amount } of [
        ...items.map(item => ({ key: item.name, amount: item.amount })),
        ...others.map(other => ({ key: other.type ?? other.name, amount: other.amount })),
    ]) {
        amounts.set(key, (amounts.get(key) ?? 0) + amount);
    }
    return amounts;
}

const areAmountsEqual = (a: Amounts, b: Amounts) =>
    a.size == b.size && [...a].every(([key, amount]) => b.get(key) == amount);

/** items and other rewards only matter if there is nothing else, they may be displayed differently */
function areRewardsEqual(a: AnomalyEventCollection, b: AnomalyEventCollection): boolean {
    const [amountsA, amountsB] = [getAmounts(a), getAmounts(b)];
    return amountsA.size + amountsB.size > 0
        ? areAmountsEqual(amountsA, amountsB)
        : areAmountsEqual(getOtherAmounts(a), getOtherAmounts(b));
}

/** at least one large amount is the same */
function areRewardsSimilar(a: AnomalyEventCollection, b: AnomalyEventCollection): boolean {
    const [amountsA, amountsB] = [a, b].map(event => new Map([...getAmounts(event), ...getOtherAmounts(event)]));
    return [...amountsA].some(([key, amount]) => amount >= 1000 && amountsB.get(key) == amount);
}
