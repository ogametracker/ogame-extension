export function createElement<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    properties: Partial<HTMLElementTagNameMap[K]> = {},
    ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
    const element = Object.assign(document.createElement(tag), properties);
    element.append(...children);
    return element;
}

/** a row of buttons, one of them is active */
export function createButtonGroup<T extends string>(
    label: string,
    options: Record<T, string>,
    active: { key: T; suffix?: string },
    onSelect: (key: T) => void,
): HTMLElement {
    const buttons = (Object.keys(options) as T[]).map(key => {
        const isActive = key == active.key;
        const button = createElement('button', {
            type: 'button',
            textContent: options[key] + (isActive ? (active.suffix ?? '') : ''),
            onclick: () => onSelect(key),
        });
        button.setAttribute('aria-pressed', `${isActive}`);
        return button;
    });
    return createElement('div', { className: 'button-group' }, label, createElement('span', {}, ...buttons));
}

/** only moves elements when necessary, otherwise a mutation observer would trigger itself forever */
export function sortElements<T extends Element>(elements: T[], getValue: (element: T) => number) {
    if (elements.length == 0) {
        return;
    }
    const values = new Map(elements.map(element => [element, getValue(element)]));
    const sorted = [...elements].sort((a, b) => {
        const valueA = values.get(a)!;
        const valueB = values.get(b)!;
        return valueA == valueB ? getOriginalIndex(a) - getOriginalIndex(b) : valueA < valueB ? -1 : 1;
    });
    if (sorted.some((element, i) => element != elements[i])) {
        const parent = elements[0].parentElement!;
        const end = elements[elements.length - 1].nextSibling;
        sorted.forEach(element => parent.insertBefore(element, end));
    }
}

const originalIndices = new WeakMap<Element, number>();
let nextIndex = 0;

function getOriginalIndex(element: Element): number {
    let index = originalIndices.get(element);
    if (index == null) {
        index = nextIndex++;
        originalIndices.set(element, index);
    }
    return index;
}

/** has to be called before the first sorting */
export function rememberOriginalOrder(elements: Element[]) {
    elements.forEach(element => getOriginalIndex(element));
}
