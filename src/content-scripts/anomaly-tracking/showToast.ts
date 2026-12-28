const toastClass = 'ogame-tracker-anomaly-toast';
let hideTimeout: number | undefined;

export function showToast(text: string, isWarning = false) {
    let element = document.querySelector<HTMLElement>(`.${toastClass}`);
    if (element == null) {
        element = document.createElement('div');
        document.body.append(element);
    }
    element.className = isWarning ? `${toastClass} is-warning` : toastClass;
    element.textContent = text;

    clearTimeout(hideTimeout);
    hideTimeout = window.setTimeout(() => element.remove(), isWarning ? 8000 : 4000);
}
