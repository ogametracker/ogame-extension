import { ExtensionIngameTranslations } from '@ogame-tracker/shared/i18n/extension/ingame/type';
import { createElement } from './dom';
import { saveSettings, settings } from './settings';
import { ignoreShortcuts } from './toolbar';

const className = 'ogame-tracker-anomaly-coordinates';

let elements: { box: HTMLElement; current: HTMLElement; warning: HTMLElement } | null = null;

/** compares the active planet or moon with the coordinates the player wants to scan from */
export function checkCoordinates(i18n: ExtensionIngameTranslations['anomalyScanner']['coordinates']) {
    const menu = document.querySelector<HTMLElement>('#scannerMenu');
    const lithium = document.querySelector<HTMLElement>('#lithiumQuantity');
    const title = document.querySelector<HTMLElement>('#scannerMenuTitle');
    if (menu == null || lithium == null || title == null) {
        return;
    }

    elements ??= createElements(i18n);
    const { box, current, warning } = elements;

    const active = getActiveCoordinates();
    const expected = settings.coordinates;
    const isWrong = active != null && expected != '' && active != expected && !active.startsWith(`${expected}:`);
    const isCorrect = active != null && expected != '' && !isWrong;

    // only write changes, otherwise the mutation observer would trigger itself forever
    setText(current, active ?? '?');
    current.classList.toggle('is-correct', isCorrect);
    current.classList.toggle('is-wrong', isWrong);
    setText(warning, isWrong ? `⚠ ${i18n.wrong} ${expected}` : '');

    if (box.parentElement != menu) {
        menu.append(box, warning);
    }
    setPosition(box, { left: lithium.offsetLeft + 8, top: lithium.offsetTop, height: lithium.offsetHeight });
    setPosition(warning, {
        left: title.offsetLeft + title.offsetWidth / 2,
        top: title.offsetTop + 2,
        height: title.offsetHeight - 4,
    });
}

function createElements(i18n: ExtensionIngameTranslations['anomalyScanner']['coordinates']) {
    const input = createElement('input', {
        type: 'text',
        maxLength: 12,
        placeholder: '1:1:1',
        autocomplete: 'off',
        title: i18n.tooltip,
        value: settings.coordinates,
        onchange: () => {
            const coordinates = parseCoordinates(input.value);
            input.classList.toggle('is-invalid', coordinates == null);
            if (coordinates != null) {
                input.value = coordinates;
                settings.coordinates = coordinates;
                saveSettings();
                checkCoordinates(i18n);
            }
        },
        onkeydown: event => {
            if (event.key == 'Enter') {
                event.preventDefault();
                input.blur();
            }
        },
    });
    const current = createElement('span');
    const box = createElement('div', { className }, input, current);
    ignoreShortcuts(box);

    return { box, current, warning: createElement('div', { className: `${className}-warning` }) };
}

/** "1:2:3" or only the system "1:2", empty to disable the check, null if invalid */
function parseCoordinates(text: string): string | null {
    if (text.trim() == '') {
        return '';
    }
    const [, galaxy, system, position] =
        text.match(/^\s*\[?(\d{1,2})[\s:.]+(\d{1,3})(?:[\s:.]+(\d{1,2}))?[\s:.]*\]?\s*$/) ?? [];
    if (galaxy == null) {
        return null;
    }
    return [galaxy, system, position]
        .filter(part => part != null)
        .map(part => parseInt(part, 10))
        .join(':');
}

function getActiveCoordinates(): string | null {
    const text = document.querySelector<HTMLMetaElement>('meta[name="ogame-planet-coordinates"]')?.content;
    return text?.match(/\d+:\d+:\d+/)?.[0] ?? null;
}

function setText(element: HTMLElement, text: string) {
    if (element.textContent != text) {
        element.textContent = text;
    }
}

function setPosition(element: HTMLElement, position: Record<'left' | 'top' | 'height', number>) {
    for (const [key, value] of Object.entries(position)) {
        element.style.setProperty(key, `${value}px`);
    }
}
