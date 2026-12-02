export interface AnomalyCostMission {
    name: string | null;
    level: number | null;
    isPvp: boolean;
}

/**
 * cost of collecting anomaly rewards. It is not part of any message,
 * so it is tracked on the anomaly scanner page when the player collects the rewards.
 */
export interface AnomalyCost {
    /** `${anomalyId}-${date}`, rewards of an anomaly can be collected multiple times */
    id: string;
    date: number;
    anomalyId: number;
    mission: AnomalyCostMission;
    lithium: number;
    darkMatter: number;
}
