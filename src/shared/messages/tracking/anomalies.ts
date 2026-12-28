import { AnomalyEvent, AnomalyEventCollection } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import { AnomalyBuildings } from '@ogame-tracker/shared/models/anomalies/AnomalyBuildings';
import { Message } from '../Message';
import { MessageType } from '../MessageType';

export type TrackAnomalyEventMessage = Message<MessageType.TrackAnomalyEvent, AnomalyEvent>;
export type NewAnomalyEventMessage = Message<MessageType.NewAnomalyEvent, AnomalyEvent>;

export type UpdateAnomalyBuildingsMessage = Message<MessageType.UpdateAnomalyBuildings, AnomalyBuildings>;

export interface AnomalyRewardMessage extends AnomalyEventCollection {
    messageId: number;
}

export interface AnomalyRewardMessageResult {
    messageId: number;
    /** false if it is unclear whether the rewards are already tracked */
    isTracked: boolean;
}

export type TrackAnomalyRewardMessagesMessage = Message<MessageType.TrackAnomalyRewardMessages, AnomalyRewardMessage[]>;
export type AnomalyRewardMessagesResultMessage = Message<
    MessageType.AnomalyRewardMessagesResult,
    AnomalyRewardMessageResult[]
>;
