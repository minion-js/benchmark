import { BackHandler } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { App } from '../src/App';
import NativeChatHost from '../src/specs/NativeChatHost';

type BackListener = Parameters<typeof BackHandler.addEventListener>[1];

let app: ReactTestRenderer;
let backHandlers: BackListener[] = [];

const wait = (duration = 500) => act(async () => jest.advanceTimersByTimeAsync(duration));

const findAll = (label: string) =>
    app.root.findAll(
        ({ props }) => props.accessibilityLabel === label && typeof props.onPress === 'function',
        { deep: false },
    );
const has = (label: string) => findAll(label).length > 0;

const press = async (label: string) => {
    await act(async () => findAll(label).at(-1)!.props.onPress({ nativeEvent: {} }));
    await wait();
};

const getTexts = () =>
    app.root
        .findAll(({ type }) => (type as unknown) === 'Text')
        .map(({ props }) => props.children)
        .filter((children) => typeof children === 'string');

// like the system, the handler that was added last goes first
const goBack = async () => {
    await act(async () => {
        backHandlers.toReversed().some((handler) => handler({} as never));
    });
    await wait();
};

const openChat = async (title: string) => {
    const [row] = app.root.findAll(({ props }) => props.chat?.title === title && props.onOpen);

    await act(async () => row.props.onOpen(row.props.chat.id));
    await wait();
};

beforeEach(async () => {
    jest.useFakeTimers();
    backHandlers = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
        backHandlers.push(handler);

        return {
            remove: () => {
                backHandlers = backHandlers.filter((item) => item !== handler);
            },
        };
    });
    await act(async () => {
        app = create(<App />);
    });
    await wait();
});

afterEach(() => {
    act(() => app.unmount());
    jest.useRealTimers();
});

test('the list shows the chats in order and a chat is a second page', async () => {
    expect(getTexts()).toContain('This is the last message.');

    await openChat('Everything');
    expect(has('Search')).toBe(true);

    await press('Back');
    expect(has('Search')).toBe(false);
});

test('the search counts the results and back closes it before the chat', async () => {
    await openChat('Everything');
    await press('Search');

    const field = app.root.findAll(
        ({ props }) => props.placeholder === 'Search' && props.onChangeText,
    )[0];

    await act(async () => field.props.onChangeText('harbour'));
    expect(getTexts()).toContain('60 results');

    await goBack();
    expect(has('Close search')).toBe(false);
    expect(has('Search')).toBe(true);
});

test('a sent message empties the field, an empty one is not sent', async () => {
    await openChat('Everything');

    const getField = () =>
        app.root.findAll(
            ({ props }) => props.placeholder === 'Write a message' && props.onChangeText,
        )[0];
    const getCount = () =>
        app.root.findAll(({ props }) => props.isFrozen !== undefined && props.messages)[0].props
            .messages.length;
    const count = getCount();

    await press('Send');
    expect(getCount()).toBe(count);

    await act(async () => getField().props.onChangeText('Hello\nthere'));
    await press('Send');
    expect(getCount()).toBe(count + 1);
    expect(getField().props.value).toBe('');
});

test('the settings change the theme', async () => {
    await press('Settings');

    const [dark] = app.root
        .findAll(
            ({ props }) =>
                props.accessibilityRole === 'radio' &&
                props.accessibilityState &&
                !props.accessibilityState.checked &&
                props.onPress,
        )
        .slice(-1);

    await act(async () => dark.props.onPress());
    expect(
        app.root.findAll(({ props }) => props.barStyle === 'light-content').length,
    ).toBeGreaterThan(0);
});

test('back closes the menu and the photo before the chat', async () => {
    await openChat('Photo album');

    const [row] = app.root.findAll(({ props }) => props.onLongPress && props.message);

    await act(async () => row.props.onLongPress({ message: row.props.message, x: 100, y: 100 }));
    expect(has('Reply')).toBe(true);

    await goBack();
    expect(has('Reply')).toBe(false);

    await act(async () => row.props.actions.onPhotoPress(row.props.message.id));
    await wait();
    expect(app.root.findAll(({ props }) => props.photos).length).toBe(1);

    await goBack();
    expect(app.root.findAll(({ props }) => props.photos).length).toBe(0);
    expect(has('Search')).toBe(true);
});

test('the header does not wait for the messages', async () => {
    const readAsset = jest
        .spyOn(NativeChatHost, 'readAsset')
        .mockReturnValue(new Promise(() => {}));

    await openChat('Everything');
    expect(has('Back')).toBe(true);
    expect(has('Search')).toBe(true);
    readAsset.mockRestore();
});
