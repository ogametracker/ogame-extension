import { AmortizationItem } from '../empire/amortization/models';

/** everything is optional, missing values are calculated or replaced with defaults */
export interface AnomalySettings {
    lithiumPerHour?: number;
    /** calculated by the production of the empire if not set */
    metalPerDay?: number;
    /** in MSU or DSU, calculated by the building levels if not set */
    investment?: number;
    includeItems?: boolean;
    includeExpeditions?: boolean;
    /** subtracts the ships lost in combats on anomalies from the total value */
    includeLostShips?: boolean;
    /** debris fields collected within this time after a combat belong to the combat */
    debrisFieldHours?: number;
    shortNumbers?: boolean;
    upgrades?: {
        /** in percent, the active boosters are used if not set */
        resourceBooster?: number;
        shipBooster?: number;
        /** the class of the player is used if not set */
        isGeneral?: boolean;
        /** share of PvP missions in percent */
        pvpShare?: number;
        count?: number;
    };
}

export interface UniverseSpecificSettings {
    universeHistory: {
        players: {
            highscore: number[];
            history?: number;
        };
        alliances: {
            highscore: number[];
            history?: number;
        };
    };

    anomalies?: AnomalySettings;

    savedAmortization?: {
        date: number;
        items: AmortizationItem[];
    };
}
