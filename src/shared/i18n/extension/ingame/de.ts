import { ExtensionIngameTranslations } from './type';

export const de: ExtensionIngameTranslations = {
    tooltipNewTab: 'Öffnet das Interface des OGame Trackers in einem neuen Tab.',
    anomalyScanner: {
        msu: 'MSE',
        dsu: 'DSE',
        tooltip: 'Wert der Belohnungen und Wert je Lithium',
        estimatedShips: '≈ Der Wert der zufälligen Schiffe ist geschätzt.',
        unvaluedRewards: '+ Es gibt weitere Belohnungen, die nicht mitgerechnet sind (z. B. Items).',
        unknownValue: 'Wert unbekannt',

        opponent: { title: 'Gegner', options: { all: 'alle', pvp: 'PvP', pve: 'PvE' } },
        mission: { title: 'Typ', options: { all: 'alle', combat: 'Kampf', delivery: 'Lieferung' } },
        minRatio: 'Wert je Lithium ab',
        minRatioTooltip: 'Schlechtere Anomalien ausblenden. Anomalien mit Items bleiben immer sichtbar.',
        onlyColored: 'nur farbige',
        sort: {
            title: 'Sortieren',
            options: {
                game: 'Spiel',
                ratio: 'Wert je Lithium',
                value: 'Wert',
                lithiumCost: 'Lithiumkosten',
                duration: 'Dauer',
                valuePerHour: 'Wert je Stunde',
                valuePerWave: 'Wert je Welle',
            },
        },
        missionSort: {
            title: 'Sortieren',
            options: {
                game: 'Spiel',
                duration: 'Dauer',
                nextWave: 'Nächste Welle',
                waves: 'Wellen',
                coordinates: 'Koordinaten',
            },
        },
        coordinates: {
            tooltip:
                'Von hier willst du scannen: 1:1:1 oder nur das System 1:1. Leer lassen, um die Prüfung auszuschalten.',
            wrong: 'Du bist nicht auf den eingestellten Koordinaten',
        },
        lithiumReserve: {
            reserved: 'Für laufende Missionen reserviert',
            free: 'Noch frei',
            missing: 'Es fehlen',
            missions: 'Missionen',
            waves: 'Wellen',
            unknown: 'Freies Lithium: Öffne einmal „Missionen“, dann werden die laufenden Missionen eingerechnet.',
            unknownCosts: '⚠ Kosten einer Mission unbekannt',
            outdated: '⚠ Stand veraltet: Öffne einmal „Missionen“.',
            lastUpdate: 'Missionen zuletzt gelesen',
            info: 'Kommende Wellen zählen mit, die laufende Lithiumproduktion nicht.',
        },
        colors: {
            title: 'Farben',
            item: 'Items',
            level: 'Wert je Lithium ab',
            add: 'Stufe hinzufügen',
            remove: 'Stufe entfernen',
            reset: 'Zurücksetzen',
        },
    },
    anomalyTracking: {
        saved: {
            collection: 'OGame Tracker: Belohnung erfasst',
            scan: 'OGame Tracker: Scan erfasst',
            'lithium-find': 'OGame Tracker: Lithium-Cashback erfasst',
        },
        notSaved: 'OGame Tracker: Konnte nicht erfasst werden. Bitte die Seite neu laden.',
    },
};
