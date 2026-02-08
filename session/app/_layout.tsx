import React, { useEffect, Component } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { Stack, SplashScreen } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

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

export default function RootLayout() {
  useEffect(() => {
    // Guard: avoid unhandled promise rejection in production (e.g. TestFlight) if hideAsync fails
    SplashScreen.hideAsync().catch(() => {});
    // Uncomment to confirm JS runs: you should see an alert when layout mounts
    // Alert.alert('Debug', 'Root layout mounted – React is running');
  }, []);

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
