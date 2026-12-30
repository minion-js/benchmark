import type { StackScreenProps } from '@react-navigation/stack';

export type Routes = {
    List: undefined;
    Chat: { id: number };
    Settings: undefined;
};

export type PageProps<Name extends keyof Routes> = StackScreenProps<Routes, Name>;
