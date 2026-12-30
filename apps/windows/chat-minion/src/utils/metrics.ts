const FONT_FAMILY = 'Segoe UI';

export const TEXT_STYLES = {
    title: { fontFamily: FONT_FAMILY, fontSize: 16, lineHeight: 22, fontWeight: 600 },
    name: { fontFamily: FONT_FAMILY, fontSize: 14, lineHeight: 20, fontWeight: 600 },
    body: { fontFamily: FONT_FAMILY, fontSize: 14, lineHeight: 20, fontWeight: 400 },
    author: { fontFamily: FONT_FAMILY, fontSize: 13, lineHeight: 18, fontWeight: 600 },
    small: { fontFamily: FONT_FAMILY, fontSize: 11, lineHeight: 14, fontWeight: 400 },
    emoji: { fontFamily: FONT_FAMILY, fontSize: 40, lineHeight: 48, fontWeight: 400 },
} as const;

export const SIDE_MARGIN = 16;
export const MAX_BUBBLE_WIDTH = 480;
export const LINK_CARD_WIDTH = 320;
export const MEDIA_SIZE = { width: 320, height: 320 };
export const ENTER_SENDS = true;
