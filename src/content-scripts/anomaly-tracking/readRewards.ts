import shipTranslations from '@ogame-tracker/shared/i18n/ogame/ships';
import { parseHighestNumber } from '@ogame-tracker/shared/ogame-web/parseDisplayedNumbers';
import { ShipType } from '@ogame-tracker/shared/models/ogame/ships/ShipType';

/** attributes of <technology-icon> */
const shipByIconAttribute: Record<string, ShipType> = {
    transportersmall: ShipType.smallCargo,
    transporterlarge: ShipType.largeCargo,
    fighterlight: ShipType.lightFighter,
    fighterheavy: ShipType.heavyFighter,
    cruiser: ShipType.cruiser,
    battleship: ShipType.battleship,
    colonyship: ShipType.colonyShip,
    recycler: ShipType.recycler,
    espionageprobe: ShipType.espionageProbe,
    bomber: ShipType.bomber,
    solarsatellite: ShipType.solarSatellite,
    destroyer: ShipType.destroyer,
    deathstar: ShipType.deathStar,
    interceptor: ShipType.battlecruiser,
    resbuggy: ShipType.crawler,
    reaper: ShipType.reaper,
    explorer: ShipType.pathfinder,
};

const shipByName: Record<string, ShipType> = {};
for (const translation of Object.values(shipTranslations)) {
    for (const [ship, name] of Object.entries(translation)) {
        shipByName[name.toLowerCase()] = Number(ship);
    }
}

export function getShip(line: Element, name: string): ShipType | undefined {
    const icon = line.querySelector('technology-icon');
    const attribute = icon?.getAttributeNames().find(attr => attr.toLowerCase() in shipByIconAttribute);
    return attribute != null ? shipByIconAttribute[attribute.toLowerCase()] : shipByName[name.toLowerCase()];
}

/** the tooltip contains e.g. "Name|&#43;40% more production<br /><br />Duration: 4w 2d<br /><br />Price: 110,000 Dark Matter" */
export function readItemTooltip(icon: Element): { effect: string; duration: string; price?: number } {
    const html = (icon.getAttribute('data-tooltip-title') ?? '').replace(/<br\s*\/?>/gi, '\n');
    // decodes entities, a parsed document does not execute or load anything
    const text = new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';
    const description = text.slice(text.indexOf('|') + 1);
    const price = parseHighestNumber(text.match(/(?:Preis|Price):\s*([\d.,]+)/i)?.[1]);
    return {
        effect: text.includes('|')
            ? description
                  .split(/\n\s*\n/)[0]
                  .replace(/\s+/g, ' ')
                  .trim()
            : '',
        duration: text.match(/(?:Laufzeit|Duration):\s*([^\n]*)/i)?.[1].trim() ?? '',
        ...(price > 0 && { price }),
    };
}

export function getText(element: Element | null | undefined): string {
    return (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
}
