import { createContext, type RefObject } from 'react';

import type { ViewRef } from './layout';

// the photos that are mounted in the list, by the id of their message
export const PlacesContext = createContext(new Map<number, RefObject<ViewRef | null>>());
