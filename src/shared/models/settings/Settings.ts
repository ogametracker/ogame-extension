import { LanguageKey } from '../../i18n/LanguageKey';
import { ExpeditionEventType } from '../expeditions/ExpeditionEventType';
import { ExpeditionEventSize } from '../expeditions/ExpeditionEventSize';
import { ResourceType } from '../ogame/resources/ResourceType';
import { ShipType } from '../ogame/ships/ShipType';
import { DateRange } from './DateRange';
import { CombatResultType } from '../combat-reports/CombatResultType';
import { ExpeditionDepletionLevel } from '../expeditions/ExpeditionDepletionLevel';
import { LifeformDiscoveryEventType } from '../lifeform-discoveries/LifeformDiscoveryEventType';
import { ValidLifeformType } from '../ogame/lifeforms/LifeformType';
import { LifeformDiscoveryEventArtifactFindingSize } from '../lifeform-discoveries/LifeformDiscoveryEventArtifactFindingSize';
import { ExpeditionEventCombatSize } from '../expeditions/ExpeditionEvents';

export interface ColorSettings {
    expeditions: {
        events: Record<ExpeditionEventType, string>;
        sizes: Record<ExpeditionEventSize | ExpeditionEventCombatSize, string>;
        depletion: Record<ExpeditionDepletionLevel | 'unknown', string>;
    };
    lifeformDiscoveries: {
        events: Record<LifeformDiscoveryEventType, string>;
        artifactFindingSizes: Record<LifeformDiscoveryEventArtifactFindingSize, string>;
    };
    lifeforms: Record<ValidLifeformType, string>;
    resources: Record<ResourceType | 'totalConverted', string>;
    ships: Record<ShipType, string>;
    combatResults: Record<CombatResultType, string>;
}

export interface MsuConversionRates {
    crystal: number;
    deuterium: number;
}
export interface DsuConversionRates {
    metal: number;
    crystal: number;
}
export type ResourceConversionMode = 'msu' | 'dsu';

export interface ShipResourceUnitsFactors {
    factor: number;
    deuteriumFactor: number;
}

export interface Settings {
    extensionLanguage: LanguageKey;
    extensionLanguageRegion?: string;

    dateRanges: DateRange[];
    colors: ColorSettings;
    conversionRates: {
        mode: ResourceConversionMode;
        msu: MsuConversionRates;
        dsu: DsuConversionRates;
    };
    showCellsWithConvertedResourceUnits: boolean;

    lostShipsResourceUnits: ShipResourceUnitsFactors;
    expeditionFoundShipsResourceUnits: ShipResourceUnitsFactors;

    defaultRoutes: Record<string, string | undefined>;

    universeHistory: {
        enabled: boolean;
        trackHistory: boolean;
        /** update times in milliseconds of a day (min = 0, max = 86399999) */
        updateTimes: number[];
    };

    combatTracking: {
        ignoreEspionageFights: boolean;
    };

    resourceBalance: {
        showDetailedBreakdown: boolean;
        includeExpeditionFoundShipsResourceUnits: boolean;
        includeLostShipsResourceUnits: boolean;
        includeLostLootResources: boolean;
    };

    debrisFields: {
        separateExpeditionDebrisFields: boolean;
    };

    anomalies: {
        /** how much metal 1 lithium is worth, used to include lithium costs in the anomaly balance */
        lithiumMetalValue: number;
    };

    messageTracking: {
        showSimplifiedResults: boolean;
    };
}
