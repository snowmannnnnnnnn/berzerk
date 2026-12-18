import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Linking,
  Platform,
  TouchableOpacity,
} from 'react-native';
import {
  NavigationContainer,
  DarkTheme,
  DefaultTheme,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Flame } from 'lucide-react-native';
import { useFonts } from 'expo-font';
import { Unbounded_900Black } from '@expo-google-fonts/unbounded';
import {
  Oxanium_500Medium,
  Oxanium_600SemiBold,
  Oxanium_700Bold,
  Oxanium_800ExtraBold,
} from '@expo-google-fonts/oxanium';
import {
  Barlow_400Regular,
  Barlow_500Medium,
  Barlow_600SemiBold,
  Barlow_700Bold,
} from '@expo-google-fonts/barlow';
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
} from '@expo-google-fonts/jetbrains-mono';

import { Colors, ThemeColors } from './src/theme/colors';
import { FontFamily } from './src/theme/typography';
import { ThemeProvider, useTheme, useThemedStyles } from './src/theme/ThemeContext';
import { initializeDatabase } from './src/database/db';
import { loadActiveWorkoutDraft } from './src/utils/activeWorkoutDraft';
import {
  dismissDeliveredRestNotifications,
  syncDailyWorkoutNotification,
} from './src/utils/notifications';
import { endRestLiveActivity } from './src/widgets/liveActivityManager';
import { syncBerzerkWidgets } from './src/widgets/syncWidgets';
import { PillTabBar } from './src/components/PillTabBar';
import { BerzerkMark } from './src/components/BerzerkMark';

// Screens
import { HomeScreen } from './src/screens/HomeScreen';
import { CalendarScreen } from './src/screens/CalendarScreen';
import { WorkoutsLibraryScreen } from './src/screens/WorkoutsLibraryScreen';
import { MetricsScreen } from './src/screens/MetricsScreen';
import { ActiveWorkoutScreen } from './src/screens/ActiveWorkoutScreen';
import { WorkoutSummaryScreen } from './src/screens/WorkoutSummaryScreen';
import { RoutineEditorScreen } from './src/screens/RoutineEditorScreen';
import { ExerciseDetailScreen } from './src/screens/ExerciseDetailScreen';
import { CalendarDayScreen } from './src/screens/CalendarDayScreen';
import { PlanImportScreen } from './src/screens/PlanImportScreen';
import { PlanEditorScreen } from './src/screens/PlanEditorScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef<any>();

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const msg =
      error instanceof Error ? error.message : 'Unexpected rendering error occurred.';
    return { hasError: true, errorMessage: msg };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <StatusBar barStyle="light-content" />
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Something went wrong</Text>
            <Text style={styles.errorBody} numberOfLines={6}>
              {this.state.errorMessage}
            </Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => this.setState({ hasError: false, errorMessage: '' })}
              activeOpacity={0.85}
            >
              <Text style={styles.retryBtnText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }
    return this.props.children;
  }
}

function AppRoot() {
  const { colors: Colors, isLight } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [isReady, setIsReady] = useState(false);
  const [fatalJsError, setFatalJsError] = useState<string | null>(null);
  const [fontsLoaded, fontError] = useFonts({
    Unbounded_900Black,
    Oxanium_500Medium,
    Oxanium_600SemiBold,
    Oxanium_700Bold,
    Oxanium_800ExtraBold,
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    Barlow_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
  });

  const navTheme = React.useMemo(() => {
    const base = isLight ? DefaultTheme : DarkTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: Colors.background,
        card: Colors.backgroundSecondary,
        text: Colors.text,
        border: Colors.cardBorder,
        primary: Colors.primary,
      },
    };
  }, [Colors, isLight]);

  useEffect(() => {
    const errorUtils = (globalThis as any).ErrorUtils;
    if (!errorUtils || typeof errorUtils.setGlobalHandler !== 'function') return;
    const prevHandler =
      typeof errorUtils.getGlobalHandler === 'function' ? errorUtils.getGlobalHandler() : null;

    errorUtils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
      const msg =
        error instanceof Error
          ? `${error.name}: ${error.message}\n${(error.stack || '').slice(0, 400)}`
          : String(error);
      if (isFatal) {
        setFatalJsError(msg);
        return;
      }
      if (prevHandler) {
        prevHandler(error, isFatal);
      }
    });

    return () => {
      if (prevHandler) {
        errorUtils.setGlobalHandler(prevHandler);
      }
    };
  }, []);

  useEffect(() => {
    let widgetTimer: ReturnType<typeof setTimeout> | null = null;
    const setup = async () => {
      try {
        await initializeDatabase();
        // Clean up any orphaned Dynamic Island / Live Activity left over if no workout draft is active
        const existingDraft = await loadActiveWorkoutDraft();
        if (!existingDraft) {
          endRestLiveActivity().catch(() => {});
          dismissDeliveredRestNotifications().catch(() => {});
        }
        syncDailyWorkoutNotification().catch(() => {});
        widgetTimer = setTimeout(() => {
          syncBerzerkWidgets().catch(() => {});
        }, 1200);
      } catch (err) {
        console.error('Initialization error:', err);
      } finally {
        setIsReady(true);
      }
    };
    setup();
    return () => {
      if (widgetTimer) clearTimeout(widgetTimer);
    };
  }, []);

  const handleDeepLink = useCallback(async (url: string | null | undefined) => {
    if (!url || !navigationRef.isReady()) return;
    const route = url
      .replace(/^berzerk:\/\//i, '')
      .split('?')[0]
      .replace(/^\/+/, '')
      .toLowerCase();

    // Dynamic Island / Lock Screen Live Activity & rest-timer notification taps:
    // keep focus on ActiveWorkout (or resume the active draft) instead of bouncing to Home.
    if (route === 'active-workout') {
      const currentRoute = navigationRef.getCurrentRoute()?.name;
      if (currentRoute === 'ActiveWorkout') {
        return;
      }
      const draft = await loadActiveWorkoutDraft();
      if (draft) {
        navigationRef.navigate('ActiveWorkout', { resumeDraft: true });
      } else {
        endRestLiveActivity().catch(() => {});
        navigationRef.navigate('MainTabs', { screen: 'Home' });
      }
      return;
    }

    // Fixed allowlist: Home Screen widgets land cleanly on Home.
    if (route === 'home' || route === 'start-next' || route === '') {
      navigationRef.navigate('MainTabs', { screen: 'Home' });
    }
  }, []);

  useEffect(() => {
    if (!isReady) return;
    const subscription = Linking.addEventListener('url', ({ url }) => {
      handleDeepLink(url);
    });

    let notifSub: { remove: () => void } | null = null;
    if (Platform.OS !== 'web') {
      try {
        const Notifications = require('expo-notifications') as typeof import('expo-notifications');
        notifSub = Notifications.addNotificationResponseReceivedListener((response) => {
          const kind = response?.notification?.request?.content?.data?.kind;
          if (kind === 'rest-timer') {
            handleDeepLink('berzerk://active-workout');
          }
        });
      } catch {
        // ignore if expo-notifications is unavailable
      }
    }

    return () => {
      subscription.remove();
      notifSub?.remove();
    };
  }, [isReady, handleDeepLink]);

  if (fatalJsError) {
    return (
      <View style={styles.errorContainer}>
        <StatusBar barStyle={isLight ? 'dark-content' : 'light-content'} />
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Startup Error</Text>
          <Text style={styles.errorBody} numberOfLines={12}>
            {fatalJsError}
          </Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => setFatalJsError(null)}
            activeOpacity={0.85}
          >
            <Text style={styles.retryBtnText}>Dismiss</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (!isReady || (!fontsLoaded && !fontError)) {
    return (
      <SafeAreaProvider>
        <View style={styles.splashContainer}>
          <StatusBar barStyle={isLight ? 'dark-content' : 'light-content'} />
          <BerzerkMark size={68} />
          <Text style={[styles.splashTitle, fontsLoaded && { fontFamily: FontFamily.wordmark }]}>
            BERZERK
          </Text>
          <Text style={[styles.splashSubtitle, fontsLoaded && { fontFamily: FontFamily.monoMedium }]}>
            TELEMETRY INITIALIZING
          </Text>
          <ActivityIndicator size="small" color={Colors.primary} style={{ marginTop: 20 }} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <AppErrorBoundary>
      <SafeAreaProvider style={{ flex: 1, backgroundColor: Colors.background }}>
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: Colors.background }}>
          <NavigationContainer
            ref={navigationRef}
            theme={navTheme}
            onReady={() => {
              Linking.getInitialURL()
                .then((url) => handleDeepLink(url))
                .catch(() => {});
            }}
          >
            <StatusBar barStyle={isLight ? 'dark-content' : 'light-content'} />
            <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
              <Stack.Screen
                name="MainTabs"
                component={TabNavigator}
                options={{ gestureEnabled: false }}
              />
              <Stack.Screen
                name="ActiveWorkout"
                component={ActiveWorkoutScreen}
                options={{
                  animation: 'slide_from_bottom',
                  gestureEnabled: false,
                }}
              />
              <Stack.Screen
                name="WorkoutSummary"
                component={WorkoutSummaryScreen}
                options={{
                  animation: 'slide_from_bottom',
                  gestureEnabled: false,
                }}
              />
              <Stack.Screen name="RoutineEditor" component={RoutineEditorScreen} />
              <Stack.Screen name="ExerciseDetail" component={ExerciseDetailScreen} />
              <Stack.Screen name="CalendarDay" component={CalendarDayScreen} />
              <Stack.Screen name="PlanImport" component={PlanImportScreen} />
              <Stack.Screen name="PlanEditor" component={PlanEditorScreen} />
              <Stack.Screen name="Settings" component={SettingsScreen} />
            </Stack.Navigator>
          </NavigationContainer>
        </GestureHandlerRootView>
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}

const TabNavigator = () => {
  return (
    <Tab.Navigator
      tabBar={(props) => <PillTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Calendar" component={CalendarScreen} />
      <Tab.Screen name="WorkoutsLibrary" component={WorkoutsLibraryScreen} />
      <Tab.Screen name="Metrics" component={MetricsScreen} />
    </Tab.Navigator>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AppRoot />
    </ThemeProvider>
  );
}

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  splashTitle: {
    fontSize: 32,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: 3,
    marginTop: 12,
  },
  splashSubtitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 2,
  },
  errorContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 22,
    gap: 12,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.text,
  },
  errorBody: {
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
  retryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  retryBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: Colors.buttonText,
  },
});

const styles = createStyles(Colors);
