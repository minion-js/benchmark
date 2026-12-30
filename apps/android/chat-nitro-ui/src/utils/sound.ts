// 0 in a build for test runs, so that no part of the app can make a sound
export const MAX_VOLUME = process.env.NITRO_PUBLIC_SILENT ? 0 : 1;
