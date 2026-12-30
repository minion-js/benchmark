// 0 in a build for test runs, so that no part of the app can make a sound
export const MAX_VOLUME = import.meta.env?.PUBLIC_SILENT ? 0 : 1;
