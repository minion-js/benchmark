import './styles.css';

import { createRoot } from 'react-dom/client';

import { App } from './components/App';
import { loadChats, loadPeople } from './utils/data';
import { openStream } from './utils/stream';

(async () => {
    openStream();

    const [chats] = await Promise.all([loadChats(), loadPeople()]);

    createRoot(document.querySelector('#root')!).render(<App chats={chats} />);
})();
