import { sendMessage } from '@ogame-tracker/shared/communication/sendMessage';
import { getLanguage } from '@ogame-tracker/shared/i18n/getLanguage';
import i18nShips from '@ogame-tracker/shared/i18n/ogame/ships';
import { MessageType } from '@ogame-tracker/shared/messages/MessageType';
import { TrackAnomalyRewardMessage } from '@ogame-tracker/shared/messages/tracking/anomalies';
import { AnomalyReward, AnomalyRewardMission } from '@ogame-tracker/shared/models/anomalies/AnomalyReward';
import { ResourceType, ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { ShipType } from '@ogame-tracker/shared/models/ogame/ships/ShipType';
import { getOgameMeta } from '@ogame-tracker/shared/ogame-web/getOgameMeta';
import { createRecord } from '@ogame-tracker/shared/utils/createRecord';
import { _logDebug, _logWarning } from '@ogame-tracker/shared/utils/_log';
import { empireTrackingUuid } from '@ogame-tracker/shared/uuid';

// all ways to collect anomaly rewards: directly, via the confirmation overlay or by paying dark matter instead of lithium
const collectButtonSelector = '.directCollect, .orionCollectConfirm, .orionCollectDarkMatterConfirm';
const collectResultTimeoutMs = 15_000;
const missionMetaStorageKey = 'ogame-tracker.orion.mission-meta';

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

const collectingAnomalies = new Set<number>();

export function trackOrionPage() {
    let cacheTimeout: number | undefined;
    const observer = new MutationObserver(() => {
        clearTimeout(cacheTimeout);
        cacheTimeout = window.setTimeout(() => cacheMissionMeta(), 250);
    });
    observer.observe(document.documentElement, { subtree: true, childList: true });

    // capture phase: the rewards must be read before OGame refreshes the mission list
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

    const reward = readReward(button, anomalyId);
    if (reward == null) {
        _logWarning(`could not read rewards of anomaly ${anomalyId}`);
        return;
    }

    collectingAnomalies.add(anomalyId);
    try {
        const result = await waitForCollectResult();
        if (result != 'success') {
            _logDebug(`collecting rewards of anomaly ${anomalyId} did not succeed (${result})`);
            return;
        }

        const message: TrackAnomalyRewardMessage = {
            type: MessageType.TrackAnomalyReward,
            ogameMeta: getOgameMeta(),
            data: reward,
            senderUuid: empireTrackingUuid,
        };
        sendMessage(message);
    } finally {
        collectingAnomalies.delete(anomalyId);
    }
}

function readReward(button: Element, anomalyId: number): AnomalyReward | null {
    const overlay = button.closest('.orionCollectRewards, .orionCollectRewardsDarkMatter');
    const card = document.querySelector(`.anomalyMission[data-space-object-id="${anomalyId}"]`);

    // prefer the overlay because it shows exactly what is collected.
    // the mission card also previews the expected total rewards ("≈ amount") outside of `.rewardsCell`, those are skipped
    const getCollectableLines = (root: Element | null | undefined) =>
        [...(root?.querySelectorAll('.rewardLine') ?? [])].filter(
            line =>
                (root == overlay || line.closest('.rewardsCell') != null)
                && !line.querySelector('.rewardAmount')?.textContent?.includes('≈'),
        );
    let lines = getCollectableLines(overlay);
    if (lines.length == 0) {
        lines = getCollectableLines(card);
    }
    if (lines.length == 0) {
        return null;
    }

    const resources = createRecord(ResourceTypes, 0);
    const ships: Partial<Record<ShipType, number>> = {};
    const other: AnomalyReward['other'] = [];

    for (const line of lines) {
        const name = line.querySelector('.rewardName')?.textContent?.trim() ?? '';
        const amount = parseNumber(line.querySelector('.rewardAmount')?.textContent) ?? 0;

        const resource = getResourceType(line);
        if (resource != null) {
            resources[resource] += amount;
            continue;
        }

        const ship = getShipType(line, name);
        if (ship != null) {
            ships[ship] = (ships[ship] ?? 0) + amount;
            continue;
        }

        other.push({ name, amount });
    }

    const darkMatterPrice = button.matches('.orionCollectDarkMatterConfirm')
        ? (parseNumber(button.closest('[data-dark-matter-price]')?.getAttribute('data-dark-matter-price')) ?? 0)
        : 0;
    // completed missions show the cost below the rewards, running missions inside the collect button
    const costSelector = '.missionCompletedCost, .collectRewards .btnSub';
    const lithiumCost =
        darkMatterPrice > 0
            ? 0
            : (parseNumber(overlay?.querySelector(costSelector)?.textContent)
              ?? parseNumber(card?.querySelector(costSelector)?.textContent)
              ?? 0);

    const date = Date.now();
    return {
        id: `${anomalyId}-${date}`,
        date,
        anomalyId,
        mission: getMissionMeta(anomalyId, card),
        resources,
        ships,
        other,
        cost: {
            lithium: lithiumCost,
            darkMatter: darkMatterPrice,
        },
    };
}

function getResourceType(line: Element): ResourceType | null {
    const icon = line.querySelector('resource-icon');
    return ResourceTypes.find(resource => icon?.classList.contains(resource)) ?? null;
}

function getShipType(line: Element, name: string): ShipType | null {
    const icon = line.querySelector('technology-icon');
    if (icon == null) {
        return null;
    }

    const byTechnologyName = [...icon.attributes]
        .map(attr => shipTypesByTechnologyName[attr.name])
        .find(ship => ship != null);
    if (byTechnologyName != null) {
        return byTechnologyName;
    }

    const language = getLanguage(getOgameMeta().userLanguage);
    if (language == null) {
        return null;
    }
    const shipNames = i18nShips[language];
    const byName = Object.entries(shipNames).find(([, shipName]) => shipName == name)?.[0];
    return byName != null ? (parseInt(byName, 10) as ShipType) : null;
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

function getMissionMeta(anomalyId: number, card: Element | null): AnomalyRewardMission {
    cacheMissionMeta();
    return (
        loadMissionMetaCache()[anomalyId] ?? {
            name: null,
            level: null,
            isPvp: card?.classList.contains('pvp') ?? false,
        }
    );
}

function loadMissionMetaCache(): Record<number, AnomalyRewardMission> {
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
