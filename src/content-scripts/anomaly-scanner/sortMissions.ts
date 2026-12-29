import { ExtensionIngameTranslations } from '@ogame-tracker/shared/i18n/extension/ingame/type';
import { createButtonGroup, createElement, rememberOriginalOrder, sortElements } from './dom';
import { MissionSortKey, saveSettings, settings } from './settings';
import { getNextSort, getSortSuffix, toolbarClass } from './toolbar';

let toolbar: HTMLElement | null = null;
let toolbarState = '';

/** sorts the running anomaly missions */
export function sortMissions(i18n: ExtensionIngameTranslations['anomalyScanner']) {
    const list = document.querySelector('.anomalyMissions .anomalyMission')?.parentElement;
    if (list == null) {
        toolbar?.remove();
        return;
    }

    const state = JSON.stringify(settings.missionSort);
    if (toolbar == null || toolbarState != state) {
        const { missionSort } = settings;
        toolbar?.remove();
        toolbarState = state;
        toolbar = createElement(
            'div',
            { className: toolbarClass },
            createElement(
                'div',
                {},
                createButtonGroup(
                    i18n.missionSort.title,
                    i18n.missionSort.options,
                    { key: missionSort.key, suffix: getSortSuffix(missionSort) },
                    key => {
                        settings.missionSort = getNextSort(missionSort, key);
                        saveSettings();
                        sortMissions(i18n);
                    },
                ),
            ),
        );
    }
    if (toolbar.nextElementSibling != list) {
        list.before(toolbar);
    }

    const missions = [...list.querySelectorAll(':scope > .anomalyMission')];
    rememberOriginalOrder(missions);
    sortElements(missions, mission => {
        const value = getSortValue(mission, settings.missionSort.key);
        // unknown values are always at the end
        return value == null ? Infinity : settings.missionSort.reversed ? -value : value;
    });
}

function getSortValue(mission: Element, key: MissionSortKey): number | null {
    switch (key) {
        case 'game':
            return 0;
        case 'duration':
            return getEndTime(mission.querySelector('[id^="missionTimer_"]'));
        case 'nextWave':
            return getEndTime(mission.querySelector('[id^="npcTimer_"]'));
        case 'waves': {
            // "Wave: 1 / 4"
            const waves = mission.querySelector('.nodeWave')?.textContent?.match(/\/\s*(\d+)/)?.[1];
            return waves == null ? null : parseInt(waves, 10);
        }
        case 'coordinates': {
            // the first coordinates may be the origin of the own fleet
            const coordinates = [...mission.querySelectorAll('.nodeCoords')].at(-1)?.textContent;
            const [, galaxy, system, position] = coordinates?.match(/(\d+):(\d+):(\d+)/) ?? [];
            return galaxy == null ? null : Number(galaxy) * 1e6 + Number(system) * 1e3 + Number(position);
        }
    }
}

const endTimes = new WeakMap<Element, { seconds: number; endTime: number }>();

/** data-seconds is the remaining time when the page was loaded, it is not updated by OGame */
function getEndTime(timer: Element | null): number | null {
    const seconds = parseFloat(timer?.getAttribute('data-seconds') ?? '');
    if (timer == null || Number.isNaN(seconds)) {
        return null;
    }

    let info = endTimes.get(timer);
    if (info?.seconds != seconds) {
        info = { seconds, endTime: Date.now() + seconds * 1000 };
        endTimes.set(timer, info);
    }
    return info.endTime;
}
