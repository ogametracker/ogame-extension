import { ExtensionIngameTranslations } from '@ogame-tracker/shared/i18n/extension/ingame/type';
import { createButtonGroup, createElement } from './dom';
import { resetColors, saveSettings, settings } from './settings';

export const toolbarClass = 'ogame-tracker-anomaly-toolbar';

type Translations = ExtensionIngameTranslations['anomalyScanner'];

let isColorPanelOpen = false;

/** filters, sorting and colors above the result cards of the scanner */
export function createToolbar(i18n: Translations, cardCount: string, onChange: () => void): HTMLElement {
    const change = (action: () => void) => {
        action();
        saveSettings();
        onChange();
    };

    const minRatioInput = createElement('input', {
        type: 'number',
        min: '0',
        step: '5',
        value: settings.minRatio > 0 ? `${settings.minRatio}` : '',
        // "change" instead of "input", because the toolbar is rebuilt
        onchange: () => change(() => (settings.minRatio = Math.max(0, minRatioInput.valueAsNumber || 0))),
    });
    const onlyColoredInput = createElement('input', {
        type: 'checkbox',
        checked: settings.onlyColored,
        onchange: () => change(() => (settings.onlyColored = onlyColoredInput.checked)),
    });
    const colorButton = createElement('button', {
        type: 'button',
        textContent: i18n.colors.title,
        onclick: () => {
            isColorPanelOpen = !isColorPanelOpen;
            onChange();
        },
    });
    colorButton.setAttribute('aria-pressed', `${isColorPanelOpen}`);

    const toolbar = createElement(
        'div',
        { className: toolbarClass },
        createElement(
            'div',
            {},
            createButtonGroup(i18n.opponent.title, i18n.opponent.options, { key: settings.opponent }, key =>
                change(() => (settings.opponent = key)),
            ),
            createButtonGroup(i18n.mission.title, i18n.mission.options, { key: settings.mission }, key =>
                change(() => (settings.mission = key)),
            ),
            createElement('label', { title: i18n.minRatioTooltip }, i18n.minRatio, minRatioInput),
            createElement('label', {}, onlyColoredInput, i18n.onlyColored),
            createElement('span', { className: 'card-count', textContent: cardCount }),
        ),
        createElement(
            'div',
            {},
            createButtonGroup(
                i18n.sort.title,
                i18n.sort.options,
                { key: settings.sort.key, suffix: getSortSuffix(settings.sort) },
                key => change(() => (settings.sort = getNextSort(settings.sort, key))),
            ),
            createElement('div', { className: 'button-group' }, createElement('span', {}, colorButton)),
        ),
    );
    if (isColorPanelOpen) {
        toolbar.append(createColorPanel(i18n, change));
    }
    ignoreShortcuts(toolbar);
    return toolbar;
}

/** selecting the same key again reverses the order */
export function getNextSort<T extends string>(
    current: { key: T; reversed: boolean },
    key: T,
): { key: T; reversed: boolean } {
    return { key, reversed: key == current.key && key != 'game' && !current.reversed };
}

export function getSortSuffix(sort: { key: string; reversed: boolean }): string {
    // these are sorted from high to low by default
    const isDescending = ['ratio', 'value', 'valuePerHour', 'valuePerWave'].includes(sort.key) != sort.reversed;
    return sort.key == 'game' ? '' : isDescending ? ' ▼' : ' ▲';
}

function createColorPanel(i18n: Translations, change: (action: () => void) => void): HTMLElement {
    const createRow = (label: string, level: { enabled: boolean; color: string }, ...elements: HTMLElement[]) => {
        const enabledInput = createElement('input', {
            type: 'checkbox',
            checked: level.enabled,
            onchange: () => change(() => (level.enabled = enabledInput.checked)),
        });
        const colorInput = createElement('input', {
            type: 'color',
            value: level.color,
            onchange: () => change(() => (level.color = colorInput.value)),
        });
        return createElement('div', {}, createElement('label', {}, enabledInput, label), ...elements, colorInput);
    };

    const levelRows = settings.colorLevels.map(level => {
        const ratioInput = createElement('input', {
            type: 'number',
            min: '0',
            step: '0.5',
            value: `${level.minRatio}`,
            onchange: () => change(() => (level.minRatio = Math.max(0, ratioInput.valueAsNumber || 0))),
        });
        const removeButton = createElement('button', {
            type: 'button',
            textContent: '✕',
            title: i18n.colors.remove,
            onclick: () => change(() => (settings.colorLevels = settings.colorLevels.filter(l => l != level))),
        });
        const row = createRow(i18n.colors.level, level, ratioInput);
        row.append(removeButton);
        return row;
    });

    return createElement(
        'div',
        { className: 'color-panel' },
        createRow(i18n.colors.item, settings.itemColor),
        ...levelRows,
        createElement(
            'div',
            {},
            createElement('button', {
                type: 'button',
                textContent: i18n.colors.add,
                onclick: () =>
                    change(() => settings.colorLevels.push({ enabled: true, minRatio: 50, color: '#b46cff' })),
            }),
            createElement('button', {
                type: 'button',
                textContent: i18n.colors.reset,
                onclick: () => change(resetColors),
            }),
        ),
    );
}

/** typing in the inputs should not trigger the shortcuts of OGame */
export function ignoreShortcuts(element: HTMLElement) {
    for (const eventName of ['keydown', 'keypress', 'keyup']) {
        element.addEventListener(eventName, event => event.stopPropagation());
    }
}
