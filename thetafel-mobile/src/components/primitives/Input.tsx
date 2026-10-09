import { useMemo, forwardRef, useState } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { palette, radius, spacing, typography, type Semantic } from '@/design-system';
import { useTheme } from '@/hooks/use-theme';
import { Text } from './Text';

type Props = TextInputProps & {
  label?: string;
  hint?: string;
  error?: string;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
};

export const Input = forwardRef<TextInput, Props>(function Input(
  {
    label,
    hint,
    error,
    leadingIcon,
    trailingIcon,
    editable = true,
    onFocus,
    onBlur,
    containerStyle,
    style,
    ...rest
  },
  ref,
) {
  const { semantic } = useTheme();
  const styles = useMemo(() => makeStyles(semantic), [semantic]);
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? semantic.status.danger
    : focused
      ? palette.amber
      : semantic.border.strong;

  return (
    <View style={[styles.wrap, containerStyle]}>
      {label ? (
        <Text variant="caption" tone="secondary" style={styles.label}>
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.field,
          {
            borderColor,
            backgroundColor: editable ? semantic.bg.elevated : semantic.bg.subtle,
            opacity: editable ? 1 : 0.7,
          },
        ]}>
        {leadingIcon ? <View style={styles.icon}>{leadingIcon}</View> : null}
        <TextInput
          ref={ref}
          editable={editable}
          placeholderTextColor={semantic.text.muted}
          selectionColor={palette.amber}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, style]}
          {...rest}
        />
        {trailingIcon ? <View style={styles.icon}>{trailingIcon}</View> : null}
      </View>
      {error ? (
        <Text variant="caption" tone="danger" style={styles.helper}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="muted" style={styles.helper}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

const makeStyles = (semantic: Semantic) => StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
  label: {
    marginLeft: spacing.xs,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.input,
    borderWidth: 1,
    paddingHorizontal: spacing.base,
    minHeight: 48,
  },
  input: {
    flex: 1,
    color: semantic.text.primary,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    paddingVertical: spacing.md,
  },
  icon: {
    marginHorizontal: spacing.xs,
  },
  helper: {
    marginLeft: spacing.xs,
  },
});
