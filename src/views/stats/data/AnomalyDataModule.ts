import { startOfDay } from 'date-fns';
import { defineStore } from 'pinia';
import { computed, ref, shallowRef } from 'vue';
import { getPlayerDatabase } from '@ogame-tracker/shared/db/access';
import type { Message, MessageOgameMeta } from '@ogame-tracker/shared/messages/Message';
import { MessageType } from '@ogame-tracker/shared/messages/MessageType';
import type { NewAnomalyEventMessage } from '@ogame-tracker/shared/messages/tracking/anomalies';
import type { AnomalyBuildings } from '@ogame-tracker/shared/models/anomalies/AnomalyBuildings';
import { AnomalyEventType } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import type { AnomalyEvent } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import type { ResourceType } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { ShipByTypes, ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';
import type { ShipType } from '@ogame-tracker/shared/models/ogame/ships/ShipType';
import { ogameMetasEqual } from '@ogame-tracker/shared/ogame-web/ogameMetasEqual';
import { createRecord } from '@ogame-tracker/shared/utils/createRecord';
import { translations } from '@stats/i18n';
import { GlobalOgameMetaData } from './global';
import { createReadiness, listenForMessages } from './lifecycle';
import { toDatabaseRecord } from './toDatabaseRecord';
import { useUniversesAndAccountsStore } from './UniversesAndAccountsDataModule';

export interface DailyAnomalyResult {
    date: number;
    /** missions with collected rewards */
    missionIds: string[];
    waves: number;
    resources: Record<ResourceType, number>;
    ships: Record<ShipType, number>;
    /** building costs of the received ships */
    shipResources: Record<ResourceType, number>;
    /** part of the resources and ships whose lithium costs are unknown, because they were only seen in a message */
    resourcesWithoutCosts: Record<ResourceType, number>;
    items: number;
    /** by type or, if the type is unknown, by name */
    others: Record<string, number>;

    scans: number;
    lithium: { collections: number; scans: number; found: number };
}

export function getShipResources(ships: Partial<Record<ShipType, number>>): Record<ResourceType, number> {
    return createRecord(ResourceTypes, resource =>
        ShipTypes.reduce((acc, ship) => acc + (ships[ship] ?? 0) * ShipByTypes[ship].cost[resource], 0),
    );
}

export function getOtherRewardLabel(typeOrName: string): string {
    const labels: Partial<Record<string, string>> = translations().extension.orion.otherRewards;
    return labels[typeOrName] ?? typeOrName;
}

export const useAnomalyStore = defineStore('anomalies', () => {
    const { ready, resolveReady, rejectReady } = createReadiness();

    const events = ref<AnomalyEvent[]>([]);

    /** levels of the current account, null if the empire page was not opened yet */
    const buildings = shallowRef<AnomalyBuildings | null>(null);

    /** the events of linked accounts are stored in other databases */
    const accountByEventId = new Map<string, MessageOgameMeta>();

    const count = computed(() => events.value.length);

    const dailyResults = computed<Partial<Record<number, DailyAnomalyResult>>>(() => {
        const results: Partial<Record<number, DailyAnomalyResult>> = {};
        events.value.forEach(event => {
            const day = startOfDay(event.date).getTime();
            addEventToDailyResult(event, (results[day] ??= getNewDailyResult(day)));
        });
        return results;
    });

    const dailyResultsArray = computed(() => Object.values(dailyResults.value) as DailyAnomalyResult[]);

    const firstDay = computed(() =>
        startOfDay(events.value.reduce((min, event) => Math.min(min, event.date), Date.now())).getTime(),
    );

    function addEventToDailyResult(event: AnomalyEvent, result: DailyAnomalyResult) {
        switch (event.type) {
            case AnomalyEventType.collection: {
                result.missionIds.push(event.anomalyId || event.id);
                result.waves += event.waves;
                result.lithium.collections += event.lithiumCost;

                const shipResources = getShipResources(event.ships);
                ResourceTypes.forEach(resource => {
                    result.resources[resource] += event.resources[resource];
                    result.shipResources[resource] += shipResources[resource];
                    if (event.isFromMessage) {
                        result.resourcesWithoutCosts[resource] += event.resources[resource] + shipResources[resource];
                    }
                });
                ShipTypes.forEach(ship => (result.ships[ship] += event.ships[ship] ?? 0));
                event.items.forEach(item => (result.items += item.amount));
                event.others.forEach(({ type, name, amount }) => {
                    const key = type ?? name;
                    result.others[key] = (result.others[key] ?? 0) + amount;
                });
                break;
            }
            case AnomalyEventType.scan: {
                result.scans++;
                result.lithium.scans += event.lithiumCost;
                break;
            }
            case AnomalyEventType.lithiumFind: {
                result.lithium.found += event.lithium;
                break;
            }
        }
    }

    function getNewDailyResult(date: number): DailyAnomalyResult {
        return {
            date,
            missionIds: [],
            waves: 0,
            resources: createRecord(ResourceTypes, 0),
            ships: createRecord(ShipTypes, 0),
            shipResources: createRecord(ResourceTypes, 0),
            resourcesWithoutCosts: createRecord(ResourceTypes, 0),
            items: 0,
            others: {},
            scans: 0,
            lithium: { collections: 0, scans: 0, found: 0 },
        };
    }

    async function initialize() {
        listenForMessages(onMessage);
        await useUniversesAndAccountsStore().ready;

        const linkedAccounts = useUniversesAndAccountsStore().currentAccount.linkedAccounts ?? [];
        const accounts: MessageOgameMeta[] = [
            GlobalOgameMetaData,
            ...linkedAccounts.map(acc => ({
                playerId: acc.id,
                language: acc.serverLanguage,
                serverId: acc.serverId,
                userLanguage: 'doesnt-matter',
            })),
        ];
        for (const account of accounts) {
            const db = await getPlayerDatabase(account);
            addEvents(await db.getAll('anomalyEvents'), account);
        }
        await loadBuildings();

        resolveReady();
    }

    async function loadBuildings() {
        const db = await getPlayerDatabase(GlobalOgameMetaData);
        buildings.value = ((await db.get('empire', 'anomalyBuildings')) as AnomalyBuildings | undefined) ?? null;
    }

    function addEvents(newEvents: AnomalyEvent[], account: MessageOgameMeta) {
        // an event may arrive as message while the stored events are still loading
        const knownIds = new Set(events.value.map(event => event.id));
        const unknownEvents = newEvents.filter(event => !knownIds.has(event.id));
        unknownEvents.forEach(event => accountByEventId.set(event.id, account));
        events.value = [...events.value, ...unknownEvents];
    }

    async function onMessage(message: Message) {
        if (!ogameMetasEqual(message.ogameMeta, GlobalOgameMetaData)) {
            return;
        }
        if (message.type == MessageType.NewAnomalyEvent) {
            addEvents([(message as NewAnomalyEventMessage).data], GlobalOgameMetaData);
        } else if (message.type == MessageType.NotifyEmpireDataUpdate) {
            await loadBuildings();
        }
    }

    async function deleteEvent(id: string): Promise<void> {
        const db = await getPlayerDatabase(accountByEventId.get(id) ?? GlobalOgameMetaData);
        await db.delete('anomalyEvents', id);
        events.value = events.value.filter(event => event.id != id);
    }

    async function updateEvent(event: AnomalyEvent): Promise<void> {
        const db = await getPlayerDatabase(accountByEventId.get(event.id) ?? GlobalOgameMetaData);
        await db.put('anomalyEvents', toDatabaseRecord(event));
        events.value = events.value.map(e => (e.id == event.id ? event : e));
    }

    async function clear(): Promise<void> {
        const db = await getPlayerDatabase(GlobalOgameMetaData);
        await db.clear('anomalyEvents');
    }

    void initialize().catch(rejectReady);

    return {
        ready,
        events,
        buildings,
        count,
        dailyResults,
        dailyResultsArray,
        firstDay,
        deleteEvent,
        updateEvent,
        clear,
    };
});
