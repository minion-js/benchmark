import { useState } from 'react';

import type { Message } from '../types';
import { textOf } from '../utils/data';
import { useEscape } from '../utils/escape';

const WIDTH = 200;
const HEIGHT = 170;
const ITEMS = ['Reply', 'Copy', 'Forward', 'Delete'];

export type MenuTarget = { message: Message; x: number; y: number };

export const MessageMenu = ({ target, onClosed }: { target: MenuTarget; onClosed: () => void }) => {
    const [isClosing, setIsClosing] = useState(false);
    const { message, x, y } = target;
    const left = Math.min(x, innerWidth - WIDTH);
    const top = Math.min(y, innerHeight - HEIGHT);

    const close = () => setIsClosing(true);
    const choose = (item: string) => {
        const text = textOf(message);

        if (item === 'Copy' && text) navigator.clipboard.writeText(text).catch(() => null);

        close();
    };

    useEscape(close);

    return (
        <div
            className={isClosing ? 'backdrop backdrop--closing' : 'backdrop'}
            onPointerDown={(event) => event.target === event.currentTarget && close()}
            onAnimationEnd={() => isClosing && onClosed()}
        >
            <div
                role="menu"
                className={isClosing ? 'menu menu--closing' : 'menu'}
                style={{ left, top, transformOrigin: `${x - left}px ${y - top}px` }}
            >
                {ITEMS.map((item) => (
                    <button key={item} type="button" role="menuitem" onClick={() => choose(item)}>
                        {item}
                    </button>
                ))}
            </div>
        </div>
    );
};
