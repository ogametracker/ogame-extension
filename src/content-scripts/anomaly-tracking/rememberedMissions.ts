import { Anomaly } from '@ogame-tracker/shared/models/anomalies/AnomalyEvent';
import { readAcceptedAnomaly } from './readMission';

const storageKey = 'ogame-tracker.anomaly-missions';

// Completed missions only show their rewards, but neither name, level nor stars.
// That's why running missions are remembered until they are no longer listed.

export function rememberMissions() {
    const missions = [...document.querySelectorAll('.anomalyMission')];
    if (missions.length == 0) {
        return;
    }

    const known = getRememberedMissions();
    const result: Record<string, Anomaly> = {};
    for (const mission of missions) {
        const id = mission.getAttribute('data-space-object-id') ?? '';
        const anomaly = readAcceptedAnomaly(id) ?? known[id];
        if (anomaly != null) {
            result[id] = anomaly;
        }
    }

    const json = JSON.stringify(result);
    if (json != localStorage.getItem(storageKey)) {
        localStorage.setItem(storageKey, json);
    }
}

export function getMission(anomalyId: string): Anomaly | null {
    return readAcceptedAnomaly(anomalyId) ?? getRememberedMissions()[anomalyId] ?? null;
}

function getRememberedMissions(): Partial<Record<string, Anomaly>> {
    try {
        return JSON.parse(localStorage.getItem(storageKey) ?? '{}') ?? {};
    } catch {
        return {};
    }
}
