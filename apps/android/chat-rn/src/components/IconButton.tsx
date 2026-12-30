import { Pressable } from 'react-native';

import { useTheme } from '../utils/theme';
import { Icon, type IconName } from './Icon';

type IconButtonProps = {
    icon: IconName;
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
            <Icon name={icon} color={color ?? colors.muted} />
        </Pressable>
    );
};
