import { Message } from '@ogame-tracker/shared/messages/Message';
import { MessageType } from '@ogame-tracker/shared/messages/MessageType';
import { MessageService } from '../MessageService';
import { broadcastMessage } from '@ogame-tracker/shared/communication/broadcastMessage';
import { NewAnomalyRewardMessage, TrackAnomalyRewardMessage } from '@ogame-tracker/shared/messages/tracking/anomalies';
import { serviceWorkerUuid } from '@ogame-tracker/shared/uuid';
import { getPlayerDatabase } from '@ogame-tracker/shared/db/access';
import { _logError } from '@ogame-tracker/shared/utils/_log';

export class AnomalyRewardService implements MessageService {
    public async onMessage(message: Message<MessageType, any>): Promise<void> {
        switch (message.type) {
            case MessageType.TrackAnomalyReward: {
                const { data: reward, ogameMeta } = message as TrackAnomalyRewardMessage;

                try {
                    const db = await getPlayerDatabase(ogameMeta);
                    const isAlreadyTracked = (await db.get('anomalyRewards', reward.id)) != null;
                    if (isAlreadyTracked) {
                        return;
                    }

                    await db.put('anomalyRewards', reward);
                } catch (error) {
                    _logError({ error, message });
                    return;
                }

                const newRewardMessage: NewAnomalyRewardMessage = {
                    ogameMeta,
                    type: MessageType.NewAnomalyReward,
                    data: reward,
                    senderUuid: serviceWorkerUuid,
                };
                await broadcastMessage(newRewardMessage);
                break;
            }
        }
    }
}
