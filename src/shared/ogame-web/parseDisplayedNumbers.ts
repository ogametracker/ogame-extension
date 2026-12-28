/** "1.234.567" => 1234567, ranges like "8.000 – 10.000" => 10000 */
export function parseHighestNumber(text: string | null | undefined): number {
    const numbers = text?.match(/\d{1,3}(?:[.,]\d{3})+(?!\d)|\d+/g) ?? [];
    return Math.max(0, ...numbers.map(number => parseInt(number.replace(/\D/g, ''), 10)));
}

/** shortened numbers like "1.23Mn" or "1.234,567Mrd", the last separator is the decimal separator */
export function parseShortNumber(text: string | null | undefined): number {
    const [, number, unit] = text?.trim().match(/^([\d.,]+)\s*(Mrd|Bn|Mio|Mn|M|K)?$/) ?? [];
    if (number == null) {
        return 0;
    }
    if (unit == null) {
        return parseHighestNumber(number);
    }

    const factors: Record<string, number> = { Mrd: 1e9, Bn: 1e9, Mio: 1e6, Mn: 1e6, M: 1e6, K: 1e3 };
    const separator = Math.max(number.lastIndexOf('.'), number.lastIndexOf(','));
    const integer = separator < 0 ? number : number.slice(0, separator);
    const decimals = separator < 0 ? '' : number.slice(separator + 1);
    return Math.round(parseFloat(`${integer.replace(/\D/g, '')}.${decimals || 0}`) * factors[unit]);
}
