import { Coordinates } from '../models/ogame/common/Coordinates';
import { PlanetType } from '../models/ogame/common/PlanetType';
import { parseIntSafe } from './parseNumbers';

// coordinates may be part of a longer text, e.g. 'Anomaly name [1:2:3]'
const coordsRegex = /(?<galaxy>\d+):(?<system>\d+):(?<position>\d+)/;

export function parseCoordinates(coords: string, type = PlanetType.planet): Coordinates {
    const match = coords.match(coordsRegex);

    if (match?.groups == null) {
        throw new Error(`invalid coordinates '${coords}'`);
    }

    return {
        galaxy: parseIntSafe(match.groups.galaxy),
        system: parseIntSafe(match.groups.system),
        position: parseIntSafe(match.groups.position),
        type,
    };
}
