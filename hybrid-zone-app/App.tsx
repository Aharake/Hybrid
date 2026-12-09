import '@/engine/locationTask'; // registers the background run-tracking task — must load before anything else
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { OnboardingNavigator } from '@/navigation/OnboardingNavigator';
import { TrackerNavigator } from '@/navigation/TrackerNavigator';
import { AuthScreen } from '@/screens/AuthScreen';
import { SubscriptionGate } from '@/screens/SubscriptionGate';
import { IntroSplash } from '@/components/IntroSplash';
import { useAppFonts } from '@/theme/fonts';
import { colors } from '@/theme/tokens';
import { useRootStore } from '@/store/rootStore';
import { useAuthStore } from '@/store/authStore';
import { useSubscriptionStore } from '@/store/subscriptionStore';
import { useHealthStore } from '@/store/healthStore';
import { useTrackerStore } from '@/store/trackerStore';
import { startOfflineSync } from '@/engine/offlineSync';
import { startLiveWorkout } from '@/engine/liveWorkout';
import { startReminders } from '@/engine/reminders';
import { flushDeepLink, navigationRef, startDeepLinks } from '@/engine/deepLinks';
import { startWidgetSync } from '@/engine/widgetSync';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [fontsLoaded, fontError] = useAppFonts();
  const phase = useRootStore((s) => s.phase);
  const setPhase = useRootStore((s) => s.setPhase);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const configureSubscriptions = useSubscriptionStore((s) => s.configure);
  const subsConfigured = useSubscriptionStore((s) => s.configured);
  const subsChecked = useSubscriptionStore((s) => s.checked);
  const isPro = useSubscriptionStore((s) => s.isPro);
  const [introDone, setIntroDone] = useState(false);
  const finishIntro = useCallback(() => setIntroDone(true), []);

  useEffect(() => {
    // Configure RevenueCat first (no-op until it's set up — see
    // subscriptionStore.ts) so bootstrap's logIn call below has a
    // configured SDK to attach the restored session to.
    configureSubscriptions().finally(() => bootstrap());
  }, [configureSubscriptions, bootstrap]);

  useEffect(() => {
    useHealthStore.getState().init();
    startOfflineSync();
    startLiveWorkout();
    startWidgetSync();
    startReminders();
    startDeepLinks();
  }, []);

  // If the app opened while offline (signed in, but the account couldn't be
  // loaded), try again whenever it comes back to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      // Coming back from the App Store (a redeemed code, a changed plan) or
      // after a renewal date passed: re-read the entitlement.
      if (state === 'active') useSubscriptionStore.getState().refreshCustomerInfo().catch(() => {});
      if (state !== 'active' || useRootStore.getState().phase !== 'authenticated') return;
      if (!useAuthStore.getState().user) bootstrap();
      else useTrackerStore.getState().retryUnsynced().catch(() => {});
    });
    return () => sub.remove();
  }, [bootstrap]);

  // The native splash is plain black; as soon as the fonts are in, the app's own
  // intro screen (logo + name) takes over from it and covers the sign-in check.
  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          {phase !== 'checking' && (
            <NavigationContainer ref={navigationRef} onReady={flushDeepLink}>
              <StatusBar style="light" />
              {phase === 'authenticated' && (!subsConfigured || isPro ? <TrackerNavigator /> : subsChecked ? <SubscriptionGate /> : <View style={{ flex: 1, backgroundColor: colors.bg }} />)}
              {phase === 'onboarding' && <OnboardingNavigator />}
              {phase === 'loggedOut' && <AuthScreen onAuthenticated={() => setPhase('authenticated')} />}
            </NavigationContainer>
          )}
          {!introDone && <IntroSplash ready={phase !== 'checking'} onDone={finishIntro} />}
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
