import { broadcastMessage } from '@ogame-tracker/shared/communication/broadcastMessage';
import { getPlayerDatabase } from '@ogame-tracker/shared/db/access';
import { Message, MessageOgameMeta } from '@ogame-tracker/shared/messages/Message';
import { MessageType } from '@ogame-tracker/shared/messages/MessageType';
import { NotifyEmpireDataUpdateMessage } from '@ogame-tracker/shared/messages/tracking/empire';
import {
    AnomalyRewardMessagesResultMessage,
    NewAnomalyEventMessage,
    TrackAnomalyEventMessage,
    TrackAnomalyRewardMessagesMessage,
    UpdateAnomalyBuildingsMessage,
} from '@ogame-tracker/shared/messages/tracking/anomalies';
import { AnomalyEvent } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import { serviceWorkerUuid } from '@ogame-tracker/shared/uuid';
import { MessageService } from '../MessageService';
import { matchRewardMessages } from './matchRewardMessages';

export class AnomalyService implements MessageService {
    public async onMessage(message: Message<MessageType, any>): Promise<void> {
        switch (message.type) {
            case MessageType.TrackAnomalyEvent: {
                await this.trackEvent(message as TrackAnomalyEventMessage);
                break;
            }
            case MessageType.TrackAnomalyRewardMessages: {
                await this.trackRewardMessages(message as TrackAnomalyRewardMessagesMessage);
                break;
            }
            case MessageType.UpdateAnomalyBuildings: {
                await this.updateBuildings(message as UpdateAnomalyBuildingsMessage);
                break;
            }
        }
    }

    private async trackEvent({ data, ogameMeta }: TrackAnomalyEventMessage) {
        const db = await getPlayerDatabase(ogameMeta);
        if ((await db.get('anomalyEvents', data.id)) != null) {
            return;
        }
        await db.put('anomalyEvents', data);
        await this.broadcastNewEvent(ogameMeta, data);
    }

    private async updateBuildings({ data, ogameMeta }: UpdateAnomalyBuildingsMessage) {
        const db = await getPlayerDatabase(ogameMeta);
        await db.put('empire', data, 'anomalyBuildings');

        const message: NotifyEmpireDataUpdateMessage = {
            ogameMeta,
            type: MessageType.NotifyEmpireDataUpdate,
            senderUuid: serviceWorkerUuid,
        };
        await broadcastMessage(message);
    }

    private async trackRewardMessages({ data, ogameMeta }: TrackAnomalyRewardMessagesMessage) {
        const db = await getPlayerDatabase(ogameMeta);
        // a single transaction, otherwise two open tabs could add the same rewards
        const tx = db.transaction('anomalyEvents', 'readwrite');
        const { newEvents, linkedEvents, results } = matchRewardMessages(await tx.store.getAll(), data);
        for (const event of [...newEvents, ...linkedEvents]) {
            await tx.store.put(event);
        }
        await tx.done;

        for (const event of newEvents) {
            await this.broadcastNewEvent(ogameMeta, event);
        }
        const resultMessage: AnomalyRewardMessagesResultMessage = {
            ogameMeta,
            type: MessageType.AnomalyRewardMessagesResult,
            data: results,
            senderUuid: serviceWorkerUuid,
        };
        await broadcastMessage(resultMessage);
    }

    private async broadcastNewEvent(ogameMeta: MessageOgameMeta, data: AnomalyEvent) {
        const message: NewAnomalyEventMessage = {
            ogameMeta,
            type: MessageType.NewAnomalyEvent,
            data,
            senderUuid: serviceWorkerUuid,
        };
        await broadcastMessage(message);
    }
}
