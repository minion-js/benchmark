import { createRandom } from './random.mjs';

const SEED = 7803;
const FIRST_TIME = Date.UTC(2026, 0, 5, 8) / 1000;
const SEARCH_WORD = 'harbour';
const WAVE_BARS = 48;
// exact counts, so that a changed seed never changes the mix. a fixed last text makes it 5,000
const HISTORY_MIX = {
    text: 2999,
    emoji: 400,
    link: 250,
    reply: 500,
    photo: 400,
    video: 100,
    voice: 200,
    sticker: 150,
};
const STREAM_MIX = { text: 840, emoji: 120, reply: 120, sticker: 120 };
const FIRST_NAMES =
    'Ada Bruno Clara Deniz Elif Felix Greta Hugo Iris Jonas Kaan Lena Milo Nora Oscar Petra Quinn Rosa Selim Tara Umut Vera Wendy Yusuf Zoe'.split(
        ' ',
    );
const LAST_NAMES =
    'Acker Boyd Cole Demir Engel Frost Gray Holm Ivers Jansen Kaya Lind Moss North Oakes Price Quist Reed Stone Toprak'.split(
        ' ',
    );
const WORDS =
    'about after again almost always around because before better between bring build call change city coffee could dinner early enough evening every feel first follow forget friend garden great guess happy house idea just keep know later leave letter light little long maybe meet minute money month morning music never next night office often open other paper people perfect photo picture place plan please pretty quick quiet rain ready really remember river same second send should since sleep small some soon start still story street summer sunday sure table take talk thanks their there thing think ticket time today together tomorrow tonight train travel under until version very wait walk water weather week weekend what where window with without work world would write yellow yesterday'.split(
        ' ',
    );
const EMOJI = [...'😀😂😍😎🤔😴😭😡👍👏🙏💪🎉🎂🌹🌊🍕🍓🚲🚀🐶🐱🌙🔥'];
const SITES = ['northwind.test', 'dailypaper.test', 'cookbook.test', 'trailmap.test'];

export const VOICE_COUNT = 24;
export const STICKER_COUNT = 12;
export const LINK_IMAGE_COUNT = 40;
export const CLIP_COUNT = 12;
export const ALBUM_COUNT = 20;
export const PERSON_COUNT = 500;
export const PHOTO_COUNT = HISTORY_MIX.photo;
export const PHOTO_SIZES = [
    { width: 1280, height: 960 },
    { width: 960, height: 1280 },
    { width: 1280, height: 720 },
];
export const ALBUM_SIZE = { width: 4032, height: 3024 };

export const fileName = (folder, index, extension) =>
    `${folder}/${String(index + 1).padStart(3, '0')}.${extension}`;

export const createData = () => {
    const random = createRandom(SEED);
    const sentence = (minimum, maximum) => {
        const words = Array.from({ length: random.integer(minimum, maximum) }, () =>
            random.pick(WORDS),
        );
        const text = words.join(' ');

        return text[0].toUpperCase() + text.slice(1) + random.pick(['.', '.', '.', '?', '!']);
    };
    const paragraph = () => {
        const length = random.pick([1, 1, 1, 1, 2, 2, 3, 6]);
        const text = Array.from({ length }, () => sentence(2, 14)).join(' ');

        return random.next() < 0.15 ? `${text} ${random.pick(EMOJI)}` : text;
    };
    const names = random
        .shuffle(FIRST_NAMES.flatMap((first) => LAST_NAMES.map((last) => `${first} ${last}`)))
        .slice(0, PERSON_COUNT);
    const people = names.map((name, index) => ({
        id: index + 1,
        name,
        avatar: fileName('avatars', index, 'jpg'),
    }));
    const voices = Array.from({ length: VOICE_COUNT }, (_, index) => ({
        file: fileName('voice', index, 'm4a'),
        seconds: 4 + ((index * 7) % 29),
        wave: Array.from({ length: WAVE_BARS }, () => random.integer(3, 31)),
    }));
    const clips = Array.from({ length: CLIP_COUNT }, (_, index) => ({
        file: fileName('video', index, 'mp4'),
        poster: fileName('video', index, 'jpg'),
        width: 1280,
        height: 720,
        seconds: 10,
    }));
    const film = {
        file: 'video/film.mp4',
        poster: 'video/film.jpg',
        width: 1920,
        height: 1080,
        seconds: 60,
    };
    const used = { photo: 0, video: 0, voice: 0, link: 0 };

    const createContent = (kind, earlier) => {
        if (kind === 'text') return { text: paragraph() };
        if (kind === 'reply') return { text: paragraph(), replyTo: random.pick(earlier).id };
        if (kind === 'sticker') {
            const index = random.integer(0, STICKER_COUNT - 1);

            return {
                sticker: {
                    file: fileName('stickers', index, 'webp'),
                    sheet: fileName('stickers', index, 'png'),
                },
            };
        }

        if (kind === 'emoji') {
            const length = random.integer(1, 3);

            return { text: Array.from({ length }, () => random.pick(EMOJI)).join('') };
        }

        const index = used[kind]++;

        if (kind === 'voice') return { voice: voices[index % VOICE_COUNT] };
        if (kind === 'video') return { video: clips[index % CLIP_COUNT] };
        if (kind === 'photo') {
            return {
                photo: {
                    file: fileName('photos', index, 'jpg'),
                    ...PHOTO_SIZES[index % PHOTO_SIZES.length],
                },
            };
        }

        const site = random.pick(SITES);

        return {
            text: sentence(3, 10),
            link: {
                url: `https://${site}/${random.pick(WORDS)}-${random.pick(WORDS)}`,
                site,
                title: sentence(3, 7).slice(0, -1),
                description: sentence(8, 18),
                image: fileName('links', index % LINK_IMAGE_COUNT, 'jpg'),
            },
        };
    };
    // the first id and time let the stream continue the history
    const createMessages = ({ kinds, authors, id = 1, time = FIRST_TIME, earlier = [] }) => {
        const messages = [];

        for (const kind of kinds) {
            time += random.integer(20, 3400);
            // a reply needs something to point at
            const ownKind = kind === 'reply' && !messages.length && !earlier.length ? 'text' : kind;
            messages.push({
                id: id + messages.length,
                author: random.next() < 0.35 ? 0 : random.pick(authors),
                time,
                kind: ownKind,
                ...createContent(ownKind, messages.length ? messages.slice(-40) : earlier),
            });
        }

        return messages;
    };
    const deck = (mix) =>
        random.shuffle(Object.entries(mix).flatMap(([kind, count]) => Array(count).fill(kind)));

    const conversations = new Map();
    const group = [1, 5, 6, 7, 8, 9, 10, 11];
    const history = createMessages({ kinds: deck(HISTORY_MIX), authors: group });
    const plainTexts = history.filter((message) => message.kind === 'text');

    for (const message of random.shuffle([...plainTexts]).slice(0, 60)) {
        message.text = `${message.text} See you at the ${SEARCH_WORD}.`;
    }

    // a fixed end, so that the first screen after opening is known
    history.push({
        id: history.length + 1,
        author: 5,
        time: history.at(-1).time + 60,
        kind: 'text',
        text: 'This is the last message.',
    });
    conversations.set(1, history);

    const textVideo = Array.from({ length: CLIP_COUNT }, () => ['text', 'video']).flat();
    used.video = 0;
    const videos = createMessages({ kinds: textVideo, authors: [2] });
    videos.push({
        id: videos.length + 1,
        author: 2,
        time: videos.at(-1).time + 60,
        kind: 'video',
        video: film,
    });
    conversations.set(2, videos);
    conversations.set(
        3,
        Array.from({ length: ALBUM_COUNT }, (_, index) => ({
            id: index + 1,
            author: 3,
            time: FIRST_TIME + index * 60,
            kind: 'photo',
            photo: { file: fileName('album', index, 'jpg'), ...ALBUM_SIZE },
        })),
    );
    used.voice = 0;
    conversations.set(
        4,
        createMessages({
            kinds: Array.from({ length: 40 }, () => ['voice', 'text']).flat(),
            authors: [4],
        }),
    );

    for (let chat = 5; chat <= PERSON_COUNT; chat++) {
        conversations.set(chat, createMessages({ kinds: Array(40).fill('text'), authors: [chat] }));
    }

    const titles = { 1: 'Everything', 2: 'Video club', 3: 'Photo album', 4: 'Voice notes' };
    const chats = people.map(({ id, name, avatar }) => {
        const last = conversations.get(id).at(-1);

        return {
            id,
            title: titles[id] ?? name,
            avatar,
            isGroup: id === 1,
            preview:
                last.text ?? { photo: 'Photo', video: 'Video', voice: 'Voice message' }[last.kind],
            time: last.time,
            unread: id > 4 && random.next() < 0.3 ? random.integer(1, 120) : 0,
        };
    });
    const stream = createMessages({
        kinds: deck(STREAM_MIX),
        authors: group,
        id: history.length + 1,
        time: history.at(-1).time,
        earlier: history.slice(-40),
    });
    const matches = Object.fromEntries(
        Array.from(SEARCH_WORD, (_, index) => {
            const query = SEARCH_WORD.slice(0, index + 1);

            return [
                query,
                history.filter(({ text }) => text?.toLowerCase().includes(query)).length,
            ];
        }),
    );

    return { people, chats, conversations, stream, voices, expected: { matches } };
};
