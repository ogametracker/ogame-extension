import { LanguageKey } from '../../LanguageKey';

type MissionNames = Partial<Record<LanguageKey, string>>;

const missionNames: MissionNames[] = [
    { en: 'Small Resource Delivery', de: 'Kleine Ressourcenlieferung' },
    { en: 'Small Pirate Encounter', de: 'Kleine Piraten-Begegnung' },
    { en: 'Pirate Ambush', de: 'Piraten-Überfall' },
    { en: 'Lost Deliveries', de: 'Verlorene Lieferungen' },
    { en: 'Valuable Delivery', de: 'Wertvolle Lieferung' },
    { en: 'Delivery: Metal', de: 'Lieferung: Metall' },
    { en: 'Delivery: Crystal', de: 'Lieferung: Kristall' },
    { en: 'Delivery: Deuterium', de: 'Lieferung: Deuterium' },
    { en: 'Resource: Metal', de: 'Ressource: Metall' },
    { en: 'Resource: Crystal', de: 'Ressource: Kristall' },
    { en: 'Resource: Deuterium', de: 'Ressource: Deuterium' },
    { en: 'Medium Pirate Encounter', de: 'Mittlere Piraten-Begegnung' },
    { en: 'Pirate Hideout', de: 'Piratenversteck' },
    { en: 'Small Alien Encounter', de: 'Kleine Alien-Begegnung' },
    { en: 'Medium Alien Encounter', de: 'Mittlere Alien-Begegnung' },
    { en: 'Alien Encounter', de: 'Alien-Begegnung' },
    { en: 'Rescue', de: 'Rettung' },
    { en: 'Lifeform Rescue', de: 'Lebensform-Rettung' },
    { en: 'Defend', de: 'Verteidigen' },
    { en: 'Lost Wreckage', de: 'Verlorenes Wrackfeld' },
    { en: 'Mysterious Cloud Nebula', de: 'Mysteriöser Sternennebel' },
    { en: 'Fighter Patrol', de: 'Jäger-Patrouille' },
    { en: 'Fighter Squadron', de: 'Jäger-Staffel' },
    { en: 'Fighter Armada', de: 'Jäger-Armada' },
    { en: 'Special Merchant', de: 'Spezial-Händler' },
    { en: 'Chaos Mission', de: 'Chaos-Mission' },
    { en: 'Alien Flagship', de: 'Alien-Flaggschiff' },
    { en: 'Alien Mothership', de: 'Alien-Mutterschiff' },
];

/** mission names are tracked in the language of the game, unknown names or languages are not translated */
export function translateAnomalyMission(name: string, language: LanguageKey): string {
    return missionNames.find(names => Object.values(names).includes(name))?.[language] ?? name;
}
