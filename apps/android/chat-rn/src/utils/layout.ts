import type { ComponentRef } from 'react';
import type { View } from 'react-native';

export const FILL = { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 } as const;

export type ViewRef = ComponentRef<typeof View>;
export type Rect = { x: number; y: number; width: number; height: number };

export const measure = (view: ViewRef) =>
    new Promise<Rect>((resolve) =>
        view.measureInWindow((x, y, width, height) => resolve({ x, y, width, height })),
    );
