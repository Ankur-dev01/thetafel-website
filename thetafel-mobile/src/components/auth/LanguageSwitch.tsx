// NL/EN switch on the sign-in screen. Same pill as the website's dashboard
// header. The choice applies at once and is saved to the account after
// signing in (see setLocale in @/i18n).

import { StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/kit';
import { Text } from '@/components/primitives';
import { fontFamily } from '@/design-system';
import { setLocale, useLocale, useT, type AppLocale } from '@/i18n';

const OPTIONS: readonly AppLocale[] = ['nl', 'en'];

export function LanguageSwitch() {
  const { t } = useT();
  const current = useLocale();
  return (
    <View style={styles.track} accessibilityRole="radiogroup" accessibilityLabel={t('settings.appearance.language.label')}>
      {OPTIONS.map((option) => {
        const active = option === current;
        return (
          <PressableScale
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ selected: active, checked: active }}
            accessibilityLabel={t(`settings.appearance.language.${option}`)}
            hitSlop={{ top: 8, bottom: 8 }}
            onPress={() => {
              if (!active) void setLocale(option, { signedIn: false });
            }}
            style={[styles.option, active && styles.optionActive]}>
            <Text style={[styles.label, active && styles.labelActive]}>{option.toUpperCase()}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    height: 34,
    padding: 3,
    gap: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255,246,236,0.12)',
  },
  option: { minWidth: 42, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  optionActive: { backgroundColor: '#fff6ec' },
  label: { fontFamily: fontFamily.monoMedium, fontSize: 13, color: 'rgba(255,246,236,0.72)' },
  labelActive: { color: '#101010' },
});
