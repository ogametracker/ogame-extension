import { defineStore } from 'pinia';
import { computed, onScopeDispose, ref } from 'vue';
import { createReadiness, listenForMessages } from './lifecycle';
import type { AnomalyReward } from '@ogame-tracker/shared/models/anomalies/AnomalyReward';
import { MessageType } from '@ogame-tracker/shared/messages/MessageType';
import type { NewAnomalyRewardMessage } from '@ogame-tracker/shared/messages/tracking/anomalies';
import type { Message, MessageOgameMeta } from '@ogame-tracker/shared/messages/Message';
import { GlobalOgameMetaData } from './global';
import { startOfDay } from 'date-fns';
import { ogameMetasEqual } from '@ogame-tracker/shared/ogame-web/ogameMetasEqual';
import { getPlayerDatabase } from '@ogame-tracker/shared/db/access';
import { useUniversesAndAccountsStore } from './UniversesAndAccountsDataModule';
import { ResourceType, ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import { ShipType } from '@ogame-tracker/shared/models/ogame/ships/ShipType';
import { ShipByTypes, ShipTypes } from '@ogame-tracker/shared/models/ogame/ships/ShipTypes';
import { createRecord } from '@ogame-tracker/shared/utils/createRecord';
import { multiplyCost } from '@ogame-tracker/shared/models/ogame/common/Cost';

export interface DailyAnomalyRewardResult {
    date: number;
    count: number;
    resources: Record<ResourceType, number>;
    ships: Record<ShipType, number>;
    /** raw resource cost of the rewarded ships, factors are applied in the views */
    shipResourceUnits: Record<ResourceType, number>;
    lithiumCost: number;
    darkMatterCost: number;
}

export const useAnomalyRewardStore = defineStore('anomalyReward', () => {
    const { ready, resolveReady, rejectReady } = createReadiness();

    const dailyResults = ref<Partial<Record<number, DailyAnomalyRewardResult>>>({});

    const rewards = ref<AnomalyReward[]>([]);

    const internal_firstDate = ref<number | null>(null);

    const count = computed(() => rewards.value.length);

    const dailyResultsArray = computed<DailyAnomalyRewardResult[]>(() => {
        return Object.values(dailyResults.value) as DailyAnomalyRewardResult[];
    });

    async function initialize() {
        listenForMessages(onMessage);
        await loadData();
    }

    async function loadData() {
        await useUniversesAndAccountsStore().ready;

        const la = useUniversesAndAccountsStore().currentAccount.linkedAccounts ?? [];
        const linkedAccounts = la.map<MessageOgameMeta>(acc => ({
            playerId: acc.id,
            language: acc.serverLanguage,
            serverId: acc.serverId,
            userLanguage: 'doesnt-matter',
        }));
        const accounts: MessageOgameMeta[] = [GlobalOgameMetaData, ...linkedAccounts];

        for (const account of accounts) {
            const db = await getPlayerDatabase(account);
            const accountRewards = await db.getAll('anomalyRewards');
            accountRewards.forEach(reward => addReward(reward));
        }

        resolveReady();
    }

    let addTimeout: number | undefined = undefined;
    let pendingRewards: AnomalyReward[] = [];

    function addReward_delayed(reward: AnomalyReward) {
        pendingRewards.push(reward);

        clearTimeout(addTimeout);
        addTimeout = window.setTimeout(() => {
            const add = pendingRewards;
            pendingRewards = [];
            add.forEach(reward => addReward(reward));
        }, 500);
    }

    function addReward(reward: AnomalyReward) {
        rewards.value.push(reward);
        internal_firstDate.value = Math.min(internal_firstDate.value ?? Number.MAX_SAFE_INTEGER, reward.date);

        const day = startOfDay(reward.date).getTime();
        dailyResults.value[day] ??= getNewDailyResult(day);
        const dailyResult = dailyResults.value[day];

        dailyResult.count++;
        dailyResult.lithiumCost += reward.cost.lithium;
        dailyResult.darkMatterCost += reward.cost.darkMatter;
        ResourceTypes.forEach(resource => (dailyResult.resources[resource] += reward.resources[resource]));

        for (const ship of ShipTypes) {
            const amount = reward.ships[ship] ?? 0;
            if (amount == 0) {
                continue;
            }

            dailyResult.ships[ship] += amount;
            const resourceUnits = multiplyCost(ShipByTypes[ship].cost, amount);
            ResourceTypes.forEach(resource => (dailyResult.shipResourceUnits[resource] += resourceUnits[resource]));
        }
    }

    function getNewDailyResult(date: number): DailyAnomalyRewardResult {
        return {
            date,
            count: 0,
            resources: createRecord(ResourceTypes, 0),
            ships: createRecord(ShipTypes, 0),
            shipResourceUnits: createRecord(ResourceTypes, 0),
            lithiumCost: 0,
            darkMatterCost: 0,
        };
    }

    function onMessage(msg: Message) {
        if (!ogameMetasEqual(msg.ogameMeta, GlobalOgameMetaData)) {
            return;
        }

        if (msg.type == MessageType.NewAnomalyReward) {
            addReward_delayed((msg as NewAnomalyRewardMessage).data);
        }
    }

    const firstDay = computed<number>(() => {
        return startOfDay(internal_firstDate.value ?? Date.now()).getTime();
    });

    async function clear(): Promise<void> {
        const db = await getPlayerDatabase(GlobalOgameMetaData);
        await db.clear('anomalyRewards');
    }

    onScopeDispose(() => clearTimeout(addTimeout));

    void initialize().catch(rejectReady);

    return {
        ready,
        dailyResults,
        dailyResultsArray,
        rewards,
        count,
        firstDay,
        clear,
    };
});
