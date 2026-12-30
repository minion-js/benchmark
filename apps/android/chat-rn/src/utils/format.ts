const MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];

const pad = (value: number) => String(value).padStart(2, '0');

export const formatTime = (time: number) => {
    const date = new Date(time * 1000);

    return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
};

export const formatDate = (time: number) => {
    const date = new Date(time * 1000);

    return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
};

export const formatDuration = (seconds: number) =>
    `${Math.floor(seconds / 60)}:${pad(Math.floor(seconds % 60))}`;
