export interface ExtensionIngameTranslations {
    tooltipNewTab: string;
    anomalyScanner: {
        msu: string;
        dsu: string;
        tooltip: string;
        estimatedShips: string;
        unvaluedRewards: string;
        unknownValue: string;

        opponent: { title: string; options: Record<'all' | 'pvp' | 'pve', string> };
        mission: { title: string; options: Record<'all' | 'combat' | 'delivery', string> };
        minRatio: string;
        minRatioTooltip: string;
        onlyColored: string;
        sort: {
            title: string;
            options: Record<
                'game' | 'ratio' | 'value' | 'lithiumCost' | 'duration' | 'valuePerHour' | 'valuePerWave',
                string
            >;
        };
        missionSort: {
            title: string;
            options: Record<'game' | 'duration' | 'nextWave' | 'waves' | 'coordinates', string>;
        };
        coordinates: { tooltip: string; wrong: string };
        lithiumReserve: Record<
            | 'reserved'
            | 'free'
            | 'missing'
            | 'missions'
            | 'waves'
            | 'unknown'
            | 'unknownCosts'
            | 'outdated'
            | 'lastUpdate'
            | 'info',
            string
        >;
        colors: {
            title: string;
            item: string;
            level: string;
            add: string;
            remove: string;
            reset: string;
        };
    };
    anomalyTracking: {
        saved: Record<'collection' | 'scan' | 'lithium-find', string>;
        notSaved: string;
    };
}
