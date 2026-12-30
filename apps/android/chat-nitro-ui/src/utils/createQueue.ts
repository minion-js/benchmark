// runs at most `limit` tasks at once, the others wait in order
export const createQueue = (limit: number) => {
    const waiting: (() => void)[] = [];
    let running = 0;

    return async <Result>(task: () => Promise<Result>) => {
        if (running >= limit) await new Promise<void>((resolve) => waiting.push(resolve));
        else running++;

        try {
            return await task();
        } finally {
            const next = waiting.shift();

            // a finished task hands its place to the next one
            if (next) next();
            else running--;
        }
    };
};
