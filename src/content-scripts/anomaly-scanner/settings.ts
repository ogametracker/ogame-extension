export type AnomalySortKey = 'game' | 'ratio' | 'value' | 'lithiumCost' | 'duration' | 'valuePerHour' | 'valuePerWave';
export type MissionSortKey = 'game' | 'duration' | 'nextWave' | 'waves' | 'coordinates';

export interface ColorLevel {
    enabled: boolean;
    minRatio: number;
    color: string;
}

export interface AnomalyScannerSettings {
    itemColor: { enabled: boolean; color: string };
    colorLevels: ColorLevel[];

    opponent: 'all' | 'pvp' | 'pve';
    mission: 'all' | 'combat' | 'delivery';
    minRatio: number;
    onlyColored: boolean;

    sort: { key: AnomalySortKey; reversed: boolean };
    missionSort: { key: MissionSortKey; reversed: boolean };

    /** the player wants to scan from here, may be only a system like "1:1", empty if disabled */
    coordinates: string;
}

const storageKey = 'ogame-tracker.anomaly-scanner';

function getDefaultSettings(): AnomalyScannerSettings {
    return {
        itemColor: { enabled: true, color: '#ff2a2a' },
        colorLevels: [
            { enabled: true, minRatio: 60, color: '#ffc400' },
            { enabled: true, minRatio: 55, color: '#19c8ff' },
            { enabled: false, minRatio: 40, color: '#33d14a' },
        ],
        opponent: 'all',
        mission: 'all',
        minRatio: 0,
        onlyColored: false,
        sort: { key: 'game', reversed: false },
        missionSort: { key: 'game', reversed: false },
        coordinates: '',
    };
}

export const settings: AnomalyScannerSettings = getDefaultSettings();
try {
    Object.assign(settings, JSON.parse(localStorage.getItem(storageKey) ?? '{}'));
} catch {
    // unreadable => default settings
}

export function saveSettings() {
    try {
        localStorage.setItem(storageKey, JSON.stringify(settings));
    } catch {
        // the settings are lost after reloading the page
    }
}

export function resetColors() {
    const { itemColor, colorLevels } = getDefaultSettings();
    Object.assign(settings, { itemColor, colorLevels });
}

/** the highest enabled level that is reached, null if there is none */
export function getColor(ratio: number, hasItem: boolean): string | null {
    if (hasItem && settings.itemColor.enabled) {
        return settings.itemColor.color;
    }
    const levels = settings.colorLevels.filter(level => level.enabled && ratio >= level.minRatio);
    return levels.sort((a, b) => b.minRatio - a.minRatio)[0]?.color ?? null;
}
