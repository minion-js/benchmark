import type { Message, Photo } from '../types';
import { fitSize } from './motion';
import { dayOf } from './time';

export const MEDIA_SIZE = 320;

const SIDE_MARGIN = 16;
const GROUP_INDENT = 40;
const MAX_BUBBLE_WIDTH = 480;
const BUBBLE_PADDING_X = 24;
const BUBBLE_PADDING_Y = 16;
const LINE_HEIGHT = 20;
const TIME_HEIGHT = 14;
const NAME_HEIGHT = 18;
const DAY_HEIGHT = 48;
const QUOTE_HEIGHT = 50;
const LINK_HEIGHT = 114;
const VOICE_HEIGHT = 40;
const EMOJI_LINE_HEIGHT = 48;
const STICKER_HEIGHT = 160;
const SAME_AUTHOR_GAP = 4;
const OTHER_AUTHOR_GAP = 12;
const FONT = '14px "Segoe UI", "Segoe UI Emoji"';
const NO_BUBBLE = ['emoji', 'sticker', 'photo', 'video'];

// from this width on, a wider list changes no bubble
export const FULL_WIDTH = MAX_BUBBLE_WIDTH + GROUP_INDENT + 2 * SIDE_MARGIN;

const context = document.createElement('canvas').getContext('2d')!;
context.font = FONT;

const wordWidths = new Map<string, number>();

const measureWord = (word: string) => {
    let width = wordWidths.get(word);

    if (width === undefined) {
        width = context.measureText(word).width;
        wordWidths.set(word, width);
    }

    return width;
};

const countLines = (text: string, maximum: number) => {
    const space = measureWord(' ');
    let lines = 0;

    for (const paragraph of text.split('\n')) {
        let width = 0;
        lines++;

        for (const word of paragraph.split(' ')) {
            const wordWidth = measureWord(word);

            if (width && width + wordWidth > maximum) {
                lines++;
                width = 0;
            }

            width += wordWidth + space;
        }
    }

    return lines;
};

export const hasBubble = ({ kind }: Message) => !NO_BUBBLE.includes(kind);

export const describeMessage = (messages: Message[], index: number, isGroup: boolean) => {
    const message = messages[index];
    const previous = messages[index - 1];
    const startsDay = !previous || dayOf(previous.time) !== dayOf(message.time);
    const startsRun = startsDay || previous.author !== message.author;
    const hasAvatar = isGroup && startsRun && message.author !== 0;

    return {
        startsDay,
        hasAvatar,
        hasName: hasAvatar && hasBubble(message),
        gap: startsDay ? 0 : startsRun ? OTHER_AUTHOR_GAP : SAME_AUTHOR_GAP,
    };
};

export const mediaSizeOf = (photo: Photo) =>
    fitSize(photo, { width: MEDIA_SIZE, height: MEDIA_SIZE });

export const estimateHeight = (
    messages: Message[],
    index: number,
    { isGroup, listWidth }: { isGroup: boolean; listWidth: number },
) => {
    const message = messages[index];
    const { startsDay, hasName, gap } = describeMessage(messages, index, isGroup);
    const indent = isGroup && message.author ? GROUP_INDENT : 0;
    const maximum = Math.min(MAX_BUBBLE_WIDTH, listWidth - 2 * SIDE_MARGIN - indent);
    const outside = gap + (startsDay ? DAY_HEIGHT : 0);

    if (message.kind === 'emoji') return outside + EMOJI_LINE_HEIGHT + TIME_HEIGHT;
    if (message.kind === 'sticker') return outside + STICKER_HEIGHT + TIME_HEIGHT;
    if (message.kind === 'photo' || message.kind === 'video') {
        const { width, height } = mediaSizeOf(
            message.kind === 'photo' ? message.photo : message.video,
        );

        return outside + height * Math.min(1, maximum / width);
    }

    const bubble = outside + BUBBLE_PADDING_Y + TIME_HEIGHT + (hasName ? NAME_HEIGHT : 0);

    if (message.kind === 'voice') return bubble + VOICE_HEIGHT;

    const text = countLines(message.text, maximum - BUBBLE_PADDING_X) * LINE_HEIGHT;

    if (message.kind === 'reply') return bubble + text + QUOTE_HEIGHT;
    if (message.kind === 'link') return bubble + text + LINK_HEIGHT;

    return bubble + text;
};
