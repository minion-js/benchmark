import { createRouter } from 'minion-js/router';
import { routes } from 'minion-js/routes';

import { EASING } from './utils/motion.ts';

export const router = createRouter({
    routes,
    initialPath: '/',
    transition: { duration: 300, easing: EASING, parallax: 0.25 },
});
