// same sequence on every machine, unlike Math.random
export const createRandom = (seed) => {
    let state = seed;

    const next = () => {
        state = (state + 0x6d2b79f5) | 0;
        let value = Math.imul(state ^ (state >>> 15), 1 | state);
        value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;

        return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32;
    };
    const integer = (minimum, maximum) => minimum + Math.floor(next() * (maximum - minimum + 1));
    const pick = (items) => items[integer(0, items.length - 1)];
    const shuffle = (items) => {
        for (let i = items.length - 1; i > 0; i--) {
            const other = integer(0, i);
            [items[i], items[other]] = [items[other], items[i]];
        }

        return items;
    };

    return { next, integer, pick, shuffle };
};
