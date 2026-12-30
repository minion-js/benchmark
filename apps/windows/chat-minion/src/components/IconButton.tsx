import { Iconify, Pressable } from 'minion-js';

import { useTheme } from '../utils/theme.ts';

type IconButtonProps = {
    icon: string;
    label: string;
    color?: string;
    onPress: () => void;
};

export const IconButton = ({ icon, label, color, onPress }: IconButtonProps) => {
    const { colors } = useTheme();

    return (
        <Pressable
            accessibilityRole='button'
            accessibilityLabel={label}
            onPress={onPress}
            style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
        >
            <Iconify icon={icon} size={20} color={color ?? colors.muted} />
        </Pressable>
    );
};
