import {
    mdiArrowDown,
    mdiArrowLeft,
    mdiClose,
    mdiCogOutline,
    mdiFullscreenExit,
    mdiMagnify,
    mdiPause,
    mdiPlay,
    mdiSendOutline,
    mdiVolumeOff,
} from '@mdi/js';
import Svg, { Path } from 'react-native-svg';

const PATHS = {
    back: mdiArrowLeft,
    close: mdiClose,
    down: mdiArrowDown,
    leaveFullscreen: mdiFullscreenExit,
    muted: mdiVolumeOff,
    pause: mdiPause,
    play: mdiPlay,
    search: mdiMagnify,
    send: mdiSendOutline,
    settings: mdiCogOutline,
};

export type IconName = keyof typeof PATHS;

type IconProps = { name: IconName; size?: number; color: string };

export const Icon = ({ name, size = 20, color }: IconProps) => (
    <Svg width={size} height={size} viewBox='0 0 24 24'>
        <Path d={PATHS[name]} fill={color} />
    </Svg>
);
