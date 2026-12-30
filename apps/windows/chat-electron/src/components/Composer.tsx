import { SendHorizontal } from 'lucide-react';
import { type KeyboardEvent, useRef } from 'react';

export const Composer = ({ onSend }: { onSend: (text: string) => void }) => {
    const field = useRef<HTMLTextAreaElement>(null);

    const send = () => {
        const { value } = field.current!;

        if (!value.trim()) return;

        field.current!.value = '';
        onSend(value);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;

        event.preventDefault();
        send();
    };

    return (
        <footer className="composer">
            <textarea
                ref={field}
                className="composer__field"
                placeholder="Write a message"
                rows={1}
                spellCheck={false}
                onKeyDown={handleKeyDown}
            />
            <button type="button" className="icon" aria-label="Send" onClick={send}>
                <SendHorizontal size={20} />
            </button>
        </footer>
    );
};
