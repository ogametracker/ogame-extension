import { NotificationTranslations } from './type';

export const en: NotificationTranslations = {
    combatTracking: {
        title: (value: string) =>
            value == '1' ? `${value} new combat report tracked` : `${value} new combat reports tracked`,
        message: (value: string) =>
            value == '1'
                ? `${value} new combat report has been tracked.`
                : `${value} new combat reports have been tracked.`,
    },
    debrisFieldReportTracking: {
        title: (value: string) =>
            value == '1' ? `${value} new debris field report tracked` : `${value} new debris field reports tracked`,
        message: (value: string) =>
            value == '1'
                ? `${value} new debris field report has been tracked.`
                : `${value} new debris field reports have been tracked.`,
    },
    anomalyRewardTracking: {
        title: (value: string) =>
            value == '1' ? `${value} new anomaly reward tracked` : `${value} new anomaly rewards tracked`,
        message: (value: string) =>
            value == '1'
                ? `${value} new anomaly reward has been tracked.`
                : `${value} new anomaly rewards have been tracked.`,
        ships: 'Ships',
    },
    expeditionTracking: {
        fleetLost: {
            title: (value: string) => (value == '1' ? `${value} lost fleet` : `${value} lost fleet`),
            message: (value: string) =>
                value == '1'
                    ? `${value} fleet did not return from its expedition.`
                    : `${value} fleets did not return from their expeditions.`,
        },
        result: {
            title: (value: string) =>
                value == '1' ? `${value} new expedition tracked` : `${value} new expeditions tracked`,
            summary: 'Summary of findings',
            events: 'Expedition events',
        },
    },
    lifeformDiscoveryTracking: {
        title: (value: string) =>
            value == '1'
                ? `${value} new lifeform discovery mission tracked`
                : `${value} new lifeform discovery missions tracked`,
        message: (value: string) =>
            value == '1'
                ? `${value} new lifeform discovery mission has been tracked.`
                : `${value} new lifeform discovery missions have been tracked.`,
    },

    messageTrackingError: {
        title: (value: string) =>
            value == '1' ? `Failed to process ${value} message` : `Failed to process ${value} messages`,
        message: (value: string) =>
            value == '1'
                ? `${value} message caused an error and has not been tracked. The causing message has been marked in red. Please contact the developer.`
                : `${value} messages caused an error and have not been tracked. The causing messages have been marked in red. Please contact the developer.`,
    },
};
