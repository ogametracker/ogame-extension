import { sendMessage } from '@ogame-tracker/shared/communication/sendMessage';
import { MessageOgameMeta } from '@ogame-tracker/shared/messages/Message';
import { MessageType } from '@ogame-tracker/shared/messages/MessageType';
import { UpdateAnomalyBuildingsMessage } from '@ogame-tracker/shared/messages/tracking/anomalies';
import { AnomalyBuildingTypes } from '@ogame-tracker/shared/models/anomalies/AnomalyBuildings';
import { createRecord } from '@ogame-tracker/shared/utils/createRecord';
import { parseIntSafe } from '@ogame-tracker/shared/utils/parseNumbers';
import { empireTrackingUuid } from '@ogame-tracker/shared/uuid';

interface EmpirePagePlanet {
    id: number;
    name: string;
    galaxy: number;
    system: number;
    position: number;
    equipment_html: string;
    [technologyId: number]: number | string | undefined;
}

/** levels of the anomaly scanner and the control center buildings, only complete data is tracked */
export function trackAnomalyBuildings(planets: EmpirePagePlanet[], ogameMeta: MessageOgameMeta) {
    if (planets.length == 0 || planets.some(planet => AnomalyBuildingTypes.some(type => planet[type] == null))) {
        return;
    }

    const message: UpdateAnomalyBuildingsMessage = {
        ogameMeta,
        type: MessageType.UpdateAnomalyBuildings,
        data: {
            date: Date.now(),
            planets: planets.map(planet => ({
                id: planet.id,
                name: planet.name,
                coordinates: {
                    galaxy: Number(planet.galaxy),
                    system: Number(planet.system),
                    position: Number(planet.position),
                },
                levels: createRecord(AnomalyBuildingTypes, type => parseIntSafe(`${planet[type]}`, 10)),
            })),
            boosters: getBoosters(planets),
        },
        senderUuid: empireTrackingUuid,
    };
    sendMessage(message);
}

function getBoosters(planets: EmpirePagePlanet[]): { resources: number; ships: number } {
    const boosters = { resources: 0, ships: 0 };
    for (const planet of planets) {
        const doc = new DOMParser().parseFromString(planet.equipment_html ?? '', 'text/html');
        for (const item of doc.querySelectorAll('.item_img')) {
            const name = (item.getAttribute('data-tooltip-title') || item.getAttribute('title') || '').split('|')[0];
            const [, type, percentage] =
                name.match(/Orion[- ](Ressourcen|Resource|Schiffs|Ship)[- ]Booster.*?(\d+)\s*%/i) ?? [];
            if (type != null) {
                const key = /^R/i.test(type) ? 'resources' : 'ships';
                boosters[key] = Math.max(boosters[key], parseIntSafe(percentage, 10));
            }
        }
    }
    return boosters;
}
