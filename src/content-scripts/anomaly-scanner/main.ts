import { sendMessage } from '@ogame-tracker/shared/communication/sendMessage';
import ingamei18n from '@ogame-tracker/shared/i18n/extension/ingame';
import { ExtensionIngameTranslations } from '@ogame-tracker/shared/i18n/extension/ingame/type';
import { getLanguage } from '@ogame-tracker/shared/i18n/getLanguage';
import { LanguageKey } from '@ogame-tracker/shared/i18n/LanguageKey';
import { Message } from '@ogame-tracker/shared/messages/Message';
import { MessageType } from '@ogame-tracker/shared/messages/MessageType';
import { RequestSettingsMessage, SettingsMessage } from '@ogame-tracker/shared/messages/settings';
import { Settings } from '@ogame-tracker/shared/models/settings/Settings';
import { getOgameMeta } from '@ogame-tracker/shared/ogame-web/getOgameMeta';
import { ogameMetasEqual } from '@ogame-tracker/shared/ogame-web/ogameMetasEqual';
import { getQueryParameters } from '@ogame-tracker/shared/utils/getQueryParameters';
import { internalUuid } from '@ogame-tracker/shared/uuid';
import { checkCoordinates } from './checkCoordinates';
import { rememberOriginalOrder, sortElements } from './dom';
import { AnomalyOffer, getAnomalyOffer } from './getAnomalyOffer';
import { getColor, settings } from './settings';
import { showLithiumReserve } from './showLithiumReserve';
import { sortMissions } from './sortMissions';
import { createToolbar } from './toolbar';

import './styles.scss';

// Shows the value and the value per lithium on every result card of the anomaly scanner and allows to color,
// filter and sort the cards.
// Only uses what is already on the page: no requests to OGame, no clicks.

const ratioClass = 'ogame-tracker-anomaly-ratio';
const cardClass = 'ogame-tracker-anomaly-card';

const queryParams = getQueryParameters(location.search);
if (queryParams.page?.toLowerCase() == 'ingame' && queryParams.component?.toLowerCase() == 'orion') {
    extendAnomalyScanner();
}

function extendAnomalyScanner() {
    const ogameMeta = getOgameMeta();
    const language = getLanguage(ogameMeta.userLanguage) ?? LanguageKey.en;
    const i18n = (ingamei18n[language] ?? ingamei18n.en)!
        .anomalyScanner as ExtensionIngameTranslations['anomalyScanner'];
    const valueFormat = new Intl.NumberFormat(language, { notation: 'compact', maximumFractionDigits: 2 });
    const ratioFormat = new Intl.NumberFormat(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    let conversionRates: Settings['conversionRates'] | undefined;
    let toolbar: HTMLElement | null = null;
    let isEnabled = false;
    let toolbarCardCount = '';

    chrome.runtime.onMessage.addListener((message: Message<MessageType, any>) => {
        if (message.type == MessageType.Settings && ogameMetasEqual(ogameMeta, message.ogameMeta)) {
            const settingsMessage = message as SettingsMessage;
            conversionRates = settingsMessage.data.conversionRates;
            // the tracking continues without the display aids
            if (!isEnabled && settingsMessage.data.anomalies.showDisplayAids) {
                isEnabled = true;
                enable();
            } else if (isEnabled) {
                update();
            }
        }
    });
    const requestMessage: RequestSettingsMessage = {
        type: MessageType.RequestSettings,
        ogameMeta,
        senderUuid: internalUuid,
    };
    sendMessage(requestMessage);

    function enable() {
        // the page may already be complete, then the observer is not triggered
        update();
        showLithiumReserve(ogameMeta, i18n.lithiumReserve, language);

        // the results are loaded via ajax
        let updateTimeout: number | undefined;
        const observer = new MutationObserver(() => {
            clearTimeout(updateTimeout);
            updateTimeout = window.setTimeout(() => update(), 150);
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    function update(isToolbarOutdated = false) {
        sortMissions(i18n);
        checkCoordinates(i18n.coordinates);

        const list = document.querySelector('.scannerResultCard')?.parentElement;
        if (conversionRates == null || list == null) {
            toolbar?.remove();
            return;
        }

        const cards = [...document.querySelectorAll<HTMLElement>('.scannerResultCard')];
        const offers = new Map(cards.map(card => [card, getAnomalyOffer(card, conversionRates!)]));

        let visibleCards = 0;
        for (const [card, offer] of offers) {
            const color = offer == null ? null : getColor(offer.value / offer.lithiumCost, offer.hasItem);
            const isVisible = offer == null || isMatchingFilters(offer, color);
            visibleCards += isVisible ? 1 : 0;

            card.classList.add(cardClass);
            card.classList.toggle('is-hidden', !isVisible);
            card.classList.toggle('is-colored', color != null);
            card.style.setProperty('--ogame-tracker-anomaly-color', color ?? '');
            card.style.setProperty('--ogame-tracker-anomaly-text-color', color == null ? '' : getTextColor(color));
            if (offer != null) {
                updateRatio(card, offer);
            }
        }

        rememberOriginalOrder(cards);
        sortElements(
            cards.filter(card => card.parentElement == list),
            card => getSortValue(offers.get(card)),
        );

        const cardCount = `${visibleCards} / ${cards.length}`;
        if (toolbar == null || isToolbarOutdated || toolbarCardCount != cardCount) {
            toolbar?.remove();
            toolbarCardCount = cardCount;
            toolbar = createToolbar(i18n, cardCount, () => update(true));
        }
        if (toolbar.nextElementSibling != list) {
            list.before(toolbar);
        }
    }

    function updateRatio(card: Element, offer: AnomalyOffer) {
        const container = card.querySelector('.scannerResultButtonContainer');
        if (container == null) {
            return;
        }

        const unit = i18n[conversionRates!.mode];
        const prefix = offer.isEstimated ? '≈ ' : '';
        const suffix = offer.hasUnvaluedRewards ? ' +' : '';
        const ratio = ratioFormat.format(offer.value / offer.lithiumCost);
        const valueText = `${prefix}${valueFormat.format(offer.value)} ${unit} | ${ratio} ${unit}/Li${suffix}`;
        // e.g. missions with a single item as reward
        const hasOnlyUnvaluedRewards = offer.value == 0 && offer.hasUnvaluedRewards;
        const text = hasOnlyUnvaluedRewards ? i18n.unknownValue : valueText;
        const title = [
            i18n.tooltip,
            offer.isEstimated ? i18n.estimatedShips : null,
            offer.hasUnvaluedRewards ? i18n.unvaluedRewards : null,
        ]
            .filter(line => line != null)
            .join('\n');

        let element = container.querySelector<HTMLElement>(`.${ratioClass}`);
        if (element == null) {
            element = document.createElement('div');
            element.className = ratioClass;
            container.classList.add(`${ratioClass}-container`);
            container.prepend(element);
        }
        // only write changes, otherwise the observer would trigger itself forever
        if (element.textContent != text) {
            element.textContent = text;
        }
        if (element.title != title) {
            element.title = title;
        }
    }
}

function isMatchingFilters(offer: AnomalyOffer, color: string | null): boolean {
    return (
        (settings.opponent == 'all' || settings.opponent == offer.opponent)
        && (settings.mission == 'all' || settings.mission == offer.mission)
        // the value of items is unknown
        && (offer.value / offer.lithiumCost >= settings.minRatio || offer.hasItem)
        && (!settings.onlyColored || color != null)
    );
}

function getSortValue(offer: AnomalyOffer | null | undefined): number {
    if (offer == null) {
        return Infinity;
    }
    const { value, lithiumCost, hours, waves } = offer;
    const sortValue = {
        game: 0,
        ratio: -value / lithiumCost,
        value: -value,
        lithiumCost,
        duration: hours,
        valuePerHour: hours > 0 ? -value / hours : 0,
        valuePerWave: waves > 0 ? -value / waves : 0,
    }[settings.sort.key];
    return settings.sort.reversed ? -sortValue : sortValue;
}

function getTextColor(backgroundColor: string): string {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(backgroundColor.slice(i, i + 2), 16));
    return 0.299 * r + 0.587 * g + 0.114 * b > 120 ? '#000' : '#fff';
}
