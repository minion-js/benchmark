const DAY_SECONDS = 86_400;
const dateFormat = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
});

export const dayOf = (time: number) => Math.floor(time / DAY_SECONDS);

export const formatTime = (time: number) => new Date(time * 1000).toISOString().slice(11, 16);

export const formatDate = (time: number) => dateFormat.format(time * 1000);

export const formatDuration = (seconds: number) => {
    const whole = Math.floor(seconds);

    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};
