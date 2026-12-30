import { ArrowLeft } from 'lucide-react';

import { type Theme, THEMES } from '../types';
import { useEscape } from '../utils/escape';

const LABELS: Record<Theme, string> = { system: 'System', light: 'Light', dark: 'Dark' };

type Props = {
    theme: Theme;
    isClosing: boolean;
    onTheme: (theme: Theme) => void;
    onClose: () => void;
    onClosed: () => void;
};

export const Settings = ({ theme, isClosing, onTheme, onClose, onClosed }: Props) => {
    useEscape(onClose);

    return (
        <section
            className={isClosing ? 'settings settings--closing' : 'settings'}
            onAnimationEnd={() => isClosing && onClosed()}
        >
            <header className="header">
                <button type="button" className="icon" aria-label="Back" onClick={onClose}>
                    <ArrowLeft size={20} />
                </button>
                <h2 className="title">Settings</h2>
            </header>
            {THEMES.map((value) => (
                <label key={value} className="settings__row">
                    <input
                        type="radio"
                        name="theme"
                        checked={theme === value}
                        onChange={() => onTheme(value)}
                    />
                    {LABELS[value]}
                </label>
            ))}
        </section>
    );
};
