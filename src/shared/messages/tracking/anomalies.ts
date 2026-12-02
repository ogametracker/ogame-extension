import { Message } from '../Message';
import { MessageType } from '../MessageType';
import { AnomalyReward } from '../../models/anomalies/AnomalyReward';

export type TrackAnomalyRewardMessage = Message<MessageType.TrackAnomalyReward, AnomalyReward>;
export type NewAnomalyRewardMessage = Message<MessageType.NewAnomalyReward, AnomalyReward>;
