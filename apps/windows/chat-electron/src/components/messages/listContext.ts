import { createContext, use } from 'react';

import type { VideoPlayback } from '../../utils/videoPlayback';
import type { MenuTarget } from '../MessageMenu';

export type ListActions = {
    playback: VideoPlayback;
    showMessage: (index: number) => void;
    openMenu: (target: MenuTarget) => void;
    openPhoto: (index: number, source: HTMLElement) => void;
    setFullScreenIndex: (index: number | null) => void;
};

export const ListContext = createContext<ListActions>(null!);

export const useListActions = () => use(ListContext);
