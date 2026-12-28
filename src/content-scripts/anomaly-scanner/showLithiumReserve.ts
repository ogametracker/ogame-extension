import { ExtensionIngameTranslations } from '@ogame-tracker/shared/i18n/extension/ingame/type';
import { MessageOgameMeta } from '@ogame-tracker/shared/messages/Message';
import {
    AnomalyMissionCosts,
    AnomalyMissionCostsState,
    loadAnomalyMissionCosts,
    saveAnomalyMissionCosts,
} from '@ogame-tracker/shared/ogame-web/anomalyMissionCosts';
import { parseHighestNumber, parseShortNumber } from '@ogame-tracker/shared/ogame-web/parseDisplayedNumbers';
import { createElement } from './dom';

// Shows how much lithium is needed to collect the rewards of all running missions and how much is left.
// Only reads the list of missions opened by the player and the card of an accepted mission.

type Translations = ExtensionIngameTranslations['anomalyScanner']['lithiumReserve'];

const className = 'ogame-tracker-anomaly-lithium';

const getText = (element: Element | null | undefined) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

const getCoordinates = (text: string) => text.match(/\d+:\d+:\d+/)?.[0] ?? '';

const getLastNumber = (text: string) => parseHighestNumber(text.match(/\d{1,3}(?:[.,]\d{3})+|\d+/g)?.pop());

const getLithium = (element: Element | null | undefined) =>
    parseHighestNumber(element?.getAttribute('data-tooltip-title') ?? element?.getAttribute('title'))
    || parseShortNumber(element?.textContent?.trim().match(/^[\d.,]+\s*(?:Mrd|Bn|Mio|Mn|M|K)?/)?.[0]);

const isVisible = (element: Element | null | undefined): element is Element =>
    element != null && element.getClientRects().length > 0;

export function showLithiumReserve(meta: MessageOgameMeta, i18n: Translations, language: string) {
    let lastSeen: string | null = null;
    let emptySince = 0;
    let differsSince = 0;

    const numberFormat = new Intl.NumberFormat(language, { maximumFractionDigits: 0 });
    const reserved = createElement('span');
    const free = createElement('span');
    const warning = createElement('span', { className: 'is-missing' });
    const line = createElement('div', { className }, reserved, free, warning);

    trackAcceptedMissions(meta, () => update());
    update();
    // the tabs of the page are loaded later, the amounts change without a new element
    window.setInterval(() => update(), 500);

    function update() {
        readMissions();
        updateLine();
    }

    /** only saves changes on this page, otherwise an outdated tab would overwrite newer data */
    function readMissions() {
        // the second element exists if there are no active missions
        const list =
            document.querySelector('.anomalyMissions')
            ?? document.querySelector('#orionMissionMenu .informationalContent');
        if (!isVisible(list)) {
            lastSeen = null;
            emptySince = 0;
            return;
        }

        const cards = [...list.querySelectorAll('.anomalyMission')];
        if (cards.length == 0) {
            // the list may still be loading
            emptySince ||= Date.now();
            if (Date.now() - emptySince < 2000) {
                return;
            }
        } else {
            emptySince = 0;
        }

        const seen = cards
            .map(card =>
                [
                    card.getAttribute('data-space-object-id'),
                    getText(card.querySelector('.nodeWave')),
                    getText(card.querySelector('.missionCompletedCost')),
                    getLithium(card.querySelector('.rewardCostsValue')),
                    card.querySelector<HTMLButtonElement>('.collectRewards')?.disabled,
                    getText(card.querySelector('.collectRewards .btnSub')),
                ].join('|'),
            )
            .join('\n');
        if (seen == lastSeen) {
            return;
        }

        const state = loadAnomalyMissionCosts(meta);
        const missions = cards.map(card => readMission(card, state));
        if (missions.some(mission => mission == null)) {
            return;
        }
        lastSeen = seen;

        const ids = new Set(missions.map(mission => mission!.id));
        saveAnomalyMissionCosts(meta, {
            date: Date.now(),
            missions: missions as AnomalyMissionCosts[],
            collectedWaves: Object.fromEntries(Object.entries(state.collectedWaves).filter(([id]) => ids.has(id))),
        });
    }

    function updateLine() {
        const amount = [...document.querySelectorAll('#lithiumAmount, .orionLithiumAmount')].find(isVisible);
        if (amount == null) {
            return;
        }
        const container = amount.closest('#lithiumQuantity, .orionLithiumBar') ?? amount.parentElement!;
        if (container.nextElementSibling != line) {
            container.after(line);
        }

        const { date, missions } = loadAnomalyMissionCosts(meta);
        if (date == 0) {
            setText(reserved, i18n.unknown);
            setText(free, '');
            setText(warning, '');
            setTitle('');
            return;
        }

        const available = parseHighestNumber(amount.textContent?.match(/\d{1,3}(?:[.,]\d{3})+|\d+/)?.[0]);
        const costs = missions.reduce((acc, mission) => acc + (mission.openCosts ?? 0), 0);
        const waves = missions.reduce((acc, mission) => acc + mission.openWaves, 0);
        const freeLithium = available - costs;
        setText(
            reserved,
            `${i18n.reserved}: ${numberFormat.format(costs)} (${i18n.missions}: ${missions.length}, ${i18n.waves}: ${waves})`,
        );
        setText(free, `${freeLithium < 0 ? i18n.missing : i18n.free}: ${numberFormat.format(Math.abs(freeLithium))}`);
        const freeClass = freeLithium < 0 ? 'is-missing' : 'is-free';
        if (free.className != freeClass) {
            free.className = freeClass;
        }

        const isUnknown = missions.some(mission => mission.openCosts == null);
        setText(warning, isOutdated(amount, missions.length) ? i18n.outdated : isUnknown ? i18n.unknownCosts : '');
        setTitle(
            [
                ...missions.map(({ name, coordinates, openCosts, openWaves }) => {
                    const lithium = openCosts == null ? '?' : numberFormat.format(openCosts);
                    return `${name || '?'} ${coordinates == '' ? '' : `[${coordinates}]`}: ${lithium} (${i18n.waves}: ${openWaves})`;
                }),
                `${i18n.lastUpdate}: ${new Date(date).toLocaleString(language)}`,
                i18n.info,
            ].join('\n'),
        );
    }

    /** the scanner shows the number of running missions, e.g. "6 / 7" */
    function isOutdated(amount: Element, missionCount: number): boolean {
        const running =
            amount.id == 'lithiumAmount'
                ? getText(document.querySelector('#scannerPanelGroup')).match(
                      /(?<![\d.,:])(\d{1,2})\s*\/\s*\d{1,2}(?![\d.,:])/,
                  )?.[1]
                : null;
        if (running == null || Number(running) == missionCount) {
            differsSince = 0;
            return false;
        }
        differsSince ||= Date.now();
        return Date.now() - differsSince > 2000;
    }

    // only write changes, otherwise the observers of the page would be triggered twice a second
    function setText(element: HTMLElement, text: string) {
        if (element.textContent != text) {
            element.textContent = text;
        }
    }

    function setTitle(title: string) {
        if (line.title != title) {
            line.title = title;
        }
    }
}

function readMission(card: Element, state: AnomalyMissionCostsState): AnomalyMissionCosts | null {
    const id = card.getAttribute('data-space-object-id') ?? '';

    // the game shows the open costs of completed missions
    const completed = card.querySelector('.missionCompletedCost');
    if (completed != null) {
        const known = state.missions.find(mission => mission.id == id);
        const openCosts = getLastNumber(getText(completed));
        const costsPerWave = known != null && known.waves > 0 ? known.totalCosts / known.waves : 0;
        return {
            ...(known ?? { id, coordinates: '', name: '', waves: 0, totalCosts: 0 }),
            openWaves: costsPerWave > 0 ? Math.max(1, Math.round(openCosts / costsPerWave)) : 0,
            openCosts,
        };
    }

    const wave = getText(card.querySelector('.nodeWave')).match(/(\d+)\s*\/\s*(\d+)/);
    if (wave == null) {
        return null;
    }
    const nextWave = Number(wave[1]);
    const waves = Number(wave[2]);
    const totalCosts = getLithium(card.querySelector('.rewardCostsValue'));

    let collectableWaves = 0;
    const button = card.querySelector<HTMLButtonElement>('.collectRewards');
    if (button?.disabled) {
        // nothing to collect: all previous waves were collected or missed
        state.collectedWaves[id] = Math.max(nextWave - 1, state.collectedWaves[id] ?? 0);
    } else if (button != null) {
        // the button shows the exact costs of the collectable waves
        const costs = totalCosts > 0 ? getLastNumber(getText(button.querySelector('.btnSub'))) : 0;
        collectableWaves = Math.max(
            1,
            costs > 0 ? Math.round(costs / (totalCosts / waves)) : nextWave - 1 - (state.collectedWaves[id] ?? 0),
        );
    }

    const openWaves = Math.min(waves, Math.max(0, waves - nextWave + 1) + collectableWaves);
    const locations = card.querySelectorAll('.nodeCoords');
    return {
        id,
        coordinates: getCoordinates(getText(locations[locations.length - 1])),
        name: getText(card.querySelector('.missionNameText')),
        waves,
        totalCosts,
        openWaves,
        openCosts: totalCosts > 0 ? Math.round((totalCosts / waves) * openWaves) : null,
    };
}

function trackAcceptedMissions(meta: MessageOgameMeta, onAccepted: () => void) {
    document.addEventListener(
        'click',
        event => {
            const button = (event.target as Element | null)?.closest?.<HTMLButtonElement>('.discoverButton');
            const card = button?.disabled ? null : button?.closest('.scannerResultCard');
            if (card == null) {
                return;
            }

            // the card is read now, but only counts as soon as the game removes it
            const cells = card.querySelectorAll('.scannerResultRow:not(.header) .cell');
            const totalCosts = getLithium(cells[cells.length - 1]);
            const waves = parseHighestNumber(cells[3]?.textContent);
            const mission: AnomalyMissionCosts = {
                id: '',
                coordinates: getCoordinates(getText(cells[1])),
                name: getText(card.querySelector('.scannerResultName')),
                waves,
                totalCosts,
                openWaves: waves,
                openCosts: totalCosts || null,
            };
            const start = Date.now();
            const interval = window.setInterval(() => {
                const isAccepted = card.classList.contains('slideOut') || !card.isConnected;
                if (!isAccepted && Date.now() - start < 10_000) {
                    return;
                }
                clearInterval(interval);
                if (isAccepted && mission.coordinates != '') {
                    const state = loadAnomalyMissionCosts(meta);
                    state.missions = [...state.missions.filter(m => m.coordinates != mission.coordinates), mission];
                    saveAnomalyMissionCosts(meta, state);
                    onAccepted();
                }
            }, 100);
        },
        true,
    );
}
