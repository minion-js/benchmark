import type { MediaPlayer } from 'app-chatkit';
import type { LongPressGestureRecognizer, ViewRef } from 'nitro-ui-renderer';
import { createContext, useContext } from 'react';

import type { Message, VideoMessage, VoiceMessage } from './data.ts';

export type MountedMessages = Map<number, { message: Message; view: ViewRef }>;

type Conversation = {
    isGroup: boolean;
    mounted: MountedMessages;
    // messages that move in when their row is built
    enteringIds: Set<number>;
    videoPlayers: ReadonlyMap<number, MediaPlayer>;
    expandedVideoId: number | undefined;
    voiceId: number | undefined;
    voicePlayer: MediaPlayer | undefined;
    isVoicePlaying: boolean;
    onVoiceToggle: (message: VoiceMessage) => void;
    onQuotePress: (id: number) => void;
    onPhotoPress: (id: number) => void;
    onVideoPress: (message: VideoMessage) => void;
    onMenu: (message: Message, recognizer: LongPressGestureRecognizer) => void;
};

export const ConversationContext = createContext<Conversation | undefined>(undefined);

export const useConversation = () => useContext(ConversationContext)!;
