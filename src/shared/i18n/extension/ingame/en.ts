import { ExtensionIngameTranslations } from './type';

export const en: ExtensionIngameTranslations = {
    tooltipNewTab: 'Opens the interface of the OGame Tracker in a new tab.',
    anomalyScanner: {
        msu: 'MSU',
        dsu: 'DSU',
        tooltip: 'Value of the rewards and value per lithium',
        estimatedShips: '≈ The value of the random ships is an estimate.',
        unvaluedRewards: '+ There are more rewards that are not included (e.g. items).',
        unknownValue: 'Value unknown',

        opponent: { title: 'Opponent', options: { all: 'all', pvp: 'PvP', pve: 'PvE' } },
        mission: { title: 'Type', options: { all: 'all', combat: 'Combat', delivery: 'Delivery' } },
        minRatio: 'Min. value per lithium',
        minRatioTooltip: 'Hide worse anomalies. Anomalies with items are always visible.',
        onlyColored: 'only colored',
        sort: {
            title: 'Sort by',
            options: {
                game: 'Game',
                ratio: 'Value per lithium',
                value: 'Value',
                lithiumCost: 'Lithium costs',
                duration: 'Duration',
                valuePerHour: 'Value per hour',
                valuePerWave: 'Value per wave',
            },
        },
        missionSort: {
            title: 'Sort by',
            options: {
                game: 'Game',
                duration: 'Duration',
                nextWave: 'Next wave',
                waves: 'Waves',
                coordinates: 'Coordinates',
            },
        },
        coordinates: {
            tooltip: 'You want to scan from here: 1:1:1 or only the system 1:1. Leave it empty to disable the check.',
            wrong: 'You are not at the configured coordinates',
        },
        lithiumReserve: {
            reserved: 'Reserved for running missions',
            free: 'Still free',
            missing: 'Missing',
            missions: 'missions',
            waves: 'waves',
            unknown: 'Free lithium: open "Missions" once to include the running missions.',
            unknownCosts: '⚠ Costs of a mission are unknown',
            outdated: '⚠ Outdated: open "Missions" once.',
            lastUpdate: 'Missions last read',
            info: 'Upcoming waves are included, the lithium production is not.',
        },
        colors: {
            title: 'Colors',
            item: 'Items',
            level: 'Min. value per lithium',
            add: 'Add level',
            remove: 'Remove level',
            reset: 'Reset',
        },
    },
    anomalyTracking: {
        saved: {
            collection: 'OGame Tracker: Reward tracked',
            scan: 'OGame Tracker: Scan tracked',
            'lithium-find': 'OGame Tracker: Lithium cashback tracked',
        },
        notSaved: 'OGame Tracker: Could not be tracked. Please reload the page.',
    },
};
