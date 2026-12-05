import { Message } from '../Message';
import { MessageType } from '../MessageType';
import { AnomalyReward } from '../../models/anomalies/AnomalyReward';
import { AnomalyMission } from '../../models/anomalies/AnomalyMission';
import { AnomalyCost } from '../../models/anomalies/AnomalyCost';

export type TrackAnomalyRewardMessage = Message<MessageType.TrackAnomalyReward, AnomalyReward>;
export type AnomalyRewardMessage = Message<MessageType.AnomalyReward, AnomalyReward>;
export type NewAnomalyRewardMessage = Message<MessageType.NewAnomalyReward, AnomalyReward>;

export type TrackAnomalyMissionMessage = Message<MessageType.TrackAnomalyMission, AnomalyMission>;

export type TrackAnomalyCostMessage = Message<MessageType.TrackAnomalyCost, AnomalyCost>;
export type NewAnomalyCostMessage = Message<MessageType.NewAnomalyCost, AnomalyCost>;
