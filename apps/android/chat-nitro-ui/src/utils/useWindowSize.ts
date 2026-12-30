import { type Size, useRootContext } from 'nitro-ui-renderer';
import { useEffect, useState } from 'react';

export const useWindowSize = () => {
    const controller = useRootContext();
    const [size, setSize] = useState<Size>(() => controller.view.getFrame());

    useEffect(() => {
        const subscription = controller.addOnSizeChangedListener(setSize);

        return () => subscription.remove();
    }, [controller]);

    return size;
};
