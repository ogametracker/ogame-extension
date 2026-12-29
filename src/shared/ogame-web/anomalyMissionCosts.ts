import { MessageOgameMeta } from '../messages/Message';

/** a running anomaly mission whose rewards have to be paid with lithium */
export interface AnomalyMissionCosts {
    /** empty until the mission was seen in the list of missions */
    id: string;
    coordinates: string;
    name: string;
    waves: number;
    totalCosts: number;
    /** waves that are not collected yet, including upcoming waves */
    openWaves: number;
    /** null if unknown */
    openCosts: number | null;
}

export interface AnomalyMissionCostsState {
    /** 0 if the list of missions was never opened */
    date: number;
    missions: AnomalyMissionCosts[];
    /** highest collected wave by mission id */
    collectedWaves: Record<string, number>;
}

// kept in the browser: the state is only useful for the display in the game and outdated after a short time
function getStorageKey({ serverId, language, playerId }: MessageOgameMeta) {
    return `ogame-tracker.anomaly-missions.s${serverId}-${language}-${playerId}`;
}

export function loadAnomalyMissionCosts(meta: MessageOgameMeta): AnomalyMissionCostsState {
    try {
        const state = JSON.parse(localStorage.getItem(getStorageKey(meta)) ?? '{}') as AnomalyMissionCostsState | null;
        return {
            date: state?.date ?? 0,
            missions: Array.isArray(state?.missions) ? state.missions : [],
            collectedWaves: state?.collectedWaves ?? {},
        };
    } catch {
        return { date: 0, missions: [], collectedWaves: {} };
    }
}

export function saveAnomalyMissionCosts(meta: MessageOgameMeta, state: AnomalyMissionCostsState) {
    try {
        localStorage.setItem(getStorageKey(meta), JSON.stringify(state));
    } catch {
        // the costs are read again when the list of missions is opened
    }
}

/** removes the paid waves after collecting rewards */
export function removeCollectedAnomalyWaves(
    meta: MessageOgameMeta,
    collection: { anomalyId: string; waves: number; highestWave: number; lithiumCost: number },
    isMissionListVisible: boolean,
) {
    const { anomalyId, waves, highestWave, lithiumCost } = collection;
    if (anomalyId == '') {
        return;
    }

    const state = loadAnomalyMissionCosts(meta);
    if (highestWave > 0) {
        state.collectedWaves[anomalyId] = Math.max(highestWave, state.collectedWaves[anomalyId] ?? 0);
    }

    // a visible list is read again anyway
    const mission = state.missions.find(m => m.id == anomalyId);
    if (mission != null && !isMissionListVisible) {
        mission.openWaves = Math.max(0, mission.openWaves - waves);
        if (mission.openCosts != null) {
            mission.openCosts = Math.max(0, mission.openCosts - lithiumCost);
        }
        if (mission.openWaves == 0 && !mission.openCosts) {
            state.missions = state.missions.filter(m => m != mission);
        }
    }
    saveAnomalyMissionCosts(meta, state);
}
