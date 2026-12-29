import { TryActionResult } from '@ogame-tracker/shared/TryActionResult';
import { _log, _logError } from '@ogame-tracker/shared/utils/_log';
import { _throw } from '@ogame-tracker/shared/utils/_throw';
import {
    RawDebrisFieldMessageData,
    TrackDebrisFieldReportMessage,
    TrackManualDebrisFieldReportMessage,
} from '@ogame-tracker/shared/messages/tracking/debris-fields';
import { DebrisFieldReport } from '@ogame-tracker/shared/models/debris-field-reports/DebrisFieldReport';
import { getPlayerDatabase } from '@ogame-tracker/shared/db/access';

interface DebrisFieldReportResult {
    report: DebrisFieldReport;
    isAlreadyTracked: boolean;
}

export class DebrisFieldReportModule {
    public async trackManualDebrisFieldReport(message: TrackManualDebrisFieldReportMessage): Promise<void> {
        const report = message.data;
        const db = await getPlayerDatabase(message.ogameMeta);
        await db.put('debrisFieldReports', report);
    }

    public async tryTrackDebrisFieldReport(
        message: TrackDebrisFieldReportMessage,
    ): Promise<TryActionResult<DebrisFieldReportResult>> {
        const messageData = message.data;
        const db = await getPlayerDatabase(message.ogameMeta);

        // check if expedition already tracked => if true, return tracked data
        const knownReport = await db.get('debrisFieldReports', messageData.id);
        if (knownReport != null) {
            // add data to reports tracked before it was saved
            if (
                knownReport.coordinates == null
                || (knownReport.availableResources == null && messageData.availableResources != null)
            ) {
                knownReport.coordinates = messageData.coords;
                knownReport.availableResources = messageData.availableResources;
                await db.put('debrisFieldReports', knownReport);
            }

            return {
                success: true,
                result: {
                    report: knownReport,
                    isAlreadyTracked: true,
                },
            };
        }

        // otherwise parse and save result
        let report: DebrisFieldReport;

        try {
            const parseResult = this.tryParseDebrisFieldReport(messageData);

            report = parseResult.report;

            await db.put('debrisFieldReports', report);

            return {
                success: true,
                result: {
                    report,
                    isAlreadyTracked: false,
                },
            };
        } catch (error) {
            _logError({ error, message });
            return { success: false };
        }
    }

    private tryParseDebrisFieldReport(data: RawDebrisFieldMessageData): { success: true; report: DebrisFieldReport } {
        const deuterium = data.resources.deuterium ?? undefined;
        const isExpeditionDebrisField = data.coords.position == 16;

        return {
            success: true,
            report: {
                id: data.id,
                date: data.date,
                metal: data.resources.metal,
                crystal: data.resources.crystal,
                deuterium: deuterium,
                isExpeditionDebrisField,
                coordinates: data.coords,
                availableResources: data.availableResources,
            },
        };
    }
}
