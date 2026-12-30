import NativeChatHost from '../specs/NativeChatHost';

// 0 in a build for test runs, so that no part of the app can make a sound
export const MAX_VOLUME = NativeChatHost.getConstants().isSilent ? 0 : 1;
