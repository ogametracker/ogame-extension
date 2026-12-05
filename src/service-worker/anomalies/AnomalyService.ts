import { Message } from '@ogame-tracker/shared/messages/Message';
import { MessageType } from '@ogame-tracker/shared/messages/MessageType';
import { MessageService } from '../MessageService';
import { broadcastMessage } from '@ogame-tracker/shared/communication/broadcastMessage';
import {
    AnomalyRewardMessage,
    NewAnomalyCostMessage,
    NewAnomalyRewardMessage,
    TrackAnomalyCostMessage,
    TrackAnomalyMissionMessage,
    TrackAnomalyRewardMessage,
} from '@ogame-tracker/shared/messages/tracking/anomalies';
import { MessageTrackingErrorMessage } from '@ogame-tracker/shared/messages/tracking/misc';
import { serviceWorkerUuid } from '@ogame-tracker/shared/uuid';
import { getPlayerDatabase } from '@ogame-tracker/shared/db/access';
import { _logError } from '@ogame-tracker/shared/utils/_log';

export class AnomalyService implements MessageService {
    public async onMessage(message: Message<MessageType, any>): Promise<void> {
        try {
            switch (message.type) {
                case MessageType.TrackAnomalyReward:
                    await this.#trackReward(message as TrackAnomalyRewardMessage);
                    break;

                case MessageType.TrackAnomalyMission:
                    await this.#trackMission(message as TrackAnomalyMissionMessage);
                    break;

                case MessageType.TrackAnomalyCost:
                    await this.#trackCost(message as TrackAnomalyCostMessage);
                    break;
            }
        } catch (error) {
            _logError({ error, message });

            if (message.type == MessageType.TrackAnomalyReward) {
                const errorMessage: MessageTrackingErrorMessage = {
                    ogameMeta: message.ogameMeta,
                    type: MessageType.TrackingError,
                    data: { id: (message as TrackAnomalyRewardMessage).data.id, type: 'anomaly-reward' },
                    senderUuid: serviceWorkerUuid,
                };
                await broadcastMessage(errorMessage);
            }
        }
    }

    async #trackReward({ ogameMeta, data: reward }: TrackAnomalyRewardMessage) {
        const db = await getPlayerDatabase(ogameMeta);

        const knownReward = await db.get('anomalyRewards', reward.id);
        if (knownReward != null) {
            const rewardMessage: AnomalyRewardMessage = {
                ogameMeta,
                type: MessageType.AnomalyReward,
                data: knownReward,
                senderUuid: serviceWorkerUuid,
            };
            await broadcastMessage(rewardMessage);
            return;
        }

        await db.put('anomalyRewards', reward);

        const newRewardMessage: NewAnomalyRewardMessage = {
            ogameMeta,
            type: MessageType.NewAnomalyReward,
            data: reward,
            senderUuid: serviceWorkerUuid,
        };
        await broadcastMessage(newRewardMessage);
    }

    async #trackMission({ ogameMeta, data: mission }: TrackAnomalyMissionMessage) {
        const db = await getPlayerDatabase(ogameMeta);

        // there is one holding message per fleet, keep the earliest one
        const knownMission = await db.get('anomalyMissions', mission.anomalyId);
        if (knownMission != null && knownMission.date <= mission.date) {
            return;
        }

        await db.put('anomalyMissions', mission);
    }

    async #trackCost({ ogameMeta, data: cost }: TrackAnomalyCostMessage) {
        const db = await getPlayerDatabase(ogameMeta);
        if ((await db.get('anomalyCosts', cost.id)) != null) {
            return;
        }

        await db.put('anomalyCosts', cost);

        const newCostMessage: NewAnomalyCostMessage = {
            ogameMeta,
            type: MessageType.NewAnomalyCost,
            data: cost,
            senderUuid: serviceWorkerUuid,
        };
        await broadcastMessage(newCostMessage);
    }
}
