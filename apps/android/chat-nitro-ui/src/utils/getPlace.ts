import type { MountedMessages } from './conversation.ts';
import { platform } from './platform.ts';

// the place of a message in the window, undefined while its row is not in the list
export const getPlace = (mounted: MountedMessages, id: number) => {
    const view = mounted.get(id)?.view;

    return view && platform.isAttached(view) ? view.getFrameInWindow() : undefined;
};
