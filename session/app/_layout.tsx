import React, { useEffect, Component } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Stack, SplashScreen } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
// TODO: Re-enable RevenueCat with production API key
// import Purchases, { LOG_LEVEL } from 'react-native-purchases';

// Set to true to confirm Xcode build loads JS from Metro (red screen = working)
const DEBUG_DARK_SCREEN = false;

// Root error boundary: catches JS render errors so the app doesn't crash to a blank screen (e.g. on TestFlight)
class RootErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  state = { hasError: false, error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    if (__DEV__) {
      console.error('RootErrorBoundary caught:', error, errorInfo);
    }
  }

  render() {
    if (this.state.hasError && this.state.error) {
      return (
        <View style={debugStyles.container}>
          <Text style={debugStyles.text}>Something went wrong</Text>
          <Text style={debugStyles.subtext}>
            {this.state.error?.message ?? 'Unknown error'}
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

// TODO: Re-enable RevenueCat with production API key
// const REVENUECAT_IOS_API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY ?? '';
// const REVENUECAT_ANDROID_API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY ?? '';

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  // TODO: Re-enable RevenueCat with production API key
  // useEffect(() => {
  //   if (__DEV__) Purchases.setLogLevel(LOG_LEVEL.VERBOSE);
  //   if (Platform.OS === 'ios') {
  //     Purchases.configure({ apiKey: REVENUECAT_IOS_API_KEY });
  //   } else if (Platform.OS === 'android') {
  //     Purchases.configure({ apiKey: REVENUECAT_ANDROID_API_KEY });
  //   }
  // }, []);

  // Minimal UI to verify the JS bundle loaded and React mounted
  if (DEBUG_DARK_SCREEN) {
    return (
      <View style={debugStyles.container}>
        <Text style={debugStyles.text}>React is running</Text>
        <Text style={debugStyles.subtext}>
          If you see this, the JS bundle loaded.{'\n'}
          Set DEBUG_DARK_SCREEN to false in app/_layout.tsx
        </Text>
      </View>
    );
  }

  return (
    <RootErrorBoundary>
      <GestureHandlerRootView style={styles.container}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: '#0e0e11' },
          }}
        />
      </GestureHandlerRootView>
    </RootErrorBoundary>
  );
}

const debugStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#c00',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  text: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  subtext: {
    color: '#fff',
    fontSize: 14,
    textAlign: 'center',
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0e0e11',
  },
});
