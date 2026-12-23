import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import * as SplashScreen from 'expo-splash-screen';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

// iOS shows a still launch image (assets/splash.png: the leaf). This takes over from it, same place and size, and moves.
void SplashScreen.preventAutoHideAsync().catch(() => {});

const NAVY = '#12203F';
const SIZE = 200;
/** Length of the check mark, in the logo's units. */
const CHECK = 385;
const APath = Animated.createAnimatedComponent(Path);

/** The logo's opening: the leaf breathes, its check mark is drawn, the name rises, then the app appears. About 1.7 s. */
export function Opening() {
  const [done, setDone] = useState(false);
  const still = useReducedMotion();
  const leaf = useSharedValue(1), turn = useSharedValue(0), check = useSharedValue(still ? 0 : CHECK), name = useSharedValue(still ? 1 : 0), out = useSharedValue(0);

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    if (!still) {
      leaf.value = withSequence(withTiming(0.9, { duration: 180, easing: ease }), withTiming(1.06, { duration: 260, easing: ease }), withTiming(1, { duration: 180 }));
      turn.value = withSequence(withTiming(-7, { duration: 180, easing: ease }), withTiming(3, { duration: 260, easing: ease }), withTiming(0, { duration: 180 }));
      check.value = withDelay(380, withTiming(0, { duration: 420, easing: Easing.inOut(Easing.cubic) }));
      name.value = withDelay(620, withTiming(1, { duration: 380, easing: ease }));
    }
    out.value = withDelay(still ? 700 : 1350, withTiming(1, { duration: 320, easing: Easing.in(Easing.cubic) }, () => runOnJS(setDone)(true)));
    // Whatever happens to the animation, the app is never left covered.
    const t = setTimeout(() => setDone(true), 3000);
    return () => clearTimeout(t);
  }, [still, leaf, turn, check, name, out]);

  const cover = useAnimatedStyle(() => ({ opacity: 1 - out.value }));
  const logo = useAnimatedStyle(() => ({ transform: [{ scale: leaf.value * (1 + (still ? 0 : out.value * 0.6)) }, { rotate: `${turn.value}deg` }] }));
  const title = useAnimatedStyle(() => ({ opacity: name.value, transform: [{ translateY: (1 - name.value) * 14 }] }));
  const mark = useAnimatedProps(() => ({ strokeDashoffset: check.value }));

  if (done) return null;
  return (
    <Animated.View pointerEvents="none" onLayout={() => { void SplashScreen.hideAsync().catch(() => {}); }}
      style={[StyleSheet.absoluteFill, { backgroundColor: NAVY, alignItems: 'center', justifyContent: 'center', zIndex: 10 }, cover]}>
      <Animated.View style={logo}>
        <Svg width={SIZE} height={SIZE} viewBox="0 0 1024 1024">
          <Defs>
            <LinearGradient id="leaf" x1="0" y1="1" x2="1" y2="0">
              <Stop offset="0" stopColor="#2FAE78" />
              <Stop offset="1" stopColor="#5FD9A4" />
            </LinearGradient>
          </Defs>
          <Path d="M318 742 L236 824" stroke="#2FAE78" strokeWidth={40} strokeLinecap="round" />
          <Path d="M318 742 C 286 470, 468 248, 790 226 C 812 548, 610 760, 318 742 Z" fill="url(#leaf)" />
          <APath animatedProps={mark} d="M418 516 L506 604 L676 408" fill="none" stroke={NAVY} strokeWidth={54} strokeLinejoin="round" strokeDasharray={[CHECK, CHECK]} />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', top: '50%', marginTop: SIZE / 2 + 6, alignItems: 'center' }, title]}>
        <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800' }}>Sciences naturelles</Text>
        <Text style={{ color: '#5FD9A4', fontSize: 16, fontWeight: '600', marginTop: 4 }}>Corrigés du Bac</Text>
      </Animated.View>
    </Animated.View>
  );
}
