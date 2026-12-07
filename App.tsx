import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, StatusBar, ActivityIndicator, Linking } from 'react-native';
import {
  NavigationContainer,
  DarkTheme,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Flame } from 'lucide-react-native';

import { Colors } from './src/theme/colors';
import { initializeDatabase } from './src/database/db';
import { CycleRepository } from './src/database/repositories/cycleRepository';
import { syncDailyWorkoutNotification } from './src/utils/notifications';
import { syncBerzerkWidgets } from './src/widgets/syncWidgets';
import { PillTabBar } from './src/components/PillTabBar';

// Screens
import { HomeScreen } from './src/screens/HomeScreen';
import { CalendarScreen } from './src/screens/CalendarScreen';
import { WorkoutsLibraryScreen } from './src/screens/WorkoutsLibraryScreen';
import { MetricsScreen } from './src/screens/MetricsScreen';
import { ActiveWorkoutScreen } from './src/screens/ActiveWorkoutScreen';
import { RoutineEditorScreen } from './src/screens/RoutineEditorScreen';
import { ExerciseDetailScreen } from './src/screens/ExerciseDetailScreen';
import { CalendarDayScreen } from './src/screens/CalendarDayScreen';
import { PlanImportScreen } from './src/screens/PlanImportScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef<any>();

const CustomDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: Colors.background,
    card: Colors.backgroundSecondary,
    text: Colors.text,
    border: Colors.cardBorder,
    primary: Colors.primary,
  },
};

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
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const setup = async () => {
      try {
        await initializeDatabase();
        syncDailyWorkoutNotification().catch(() => {});
        syncBerzerkWidgets().catch(() => {});
      } catch (err) {
        console.error('Initialization error:', err);
      } finally {
        setIsReady(true);
      }
    };
    setup();
  }, []);

  const handleDeepLink = useCallback(async (url: string | null | undefined) => {
    if (!url || !navigationRef.isReady()) return;
    const route = url
      .replace(/^berzerk:\/\//i, '')
      .split('?')[0]
      .replace(/^\/+/, '')
      .toLowerCase();

    if (route === 'start-next') {
      try {
        const next = await CycleRepository.getNextUp();
        if (next && next.kind === 'workout') {
          navigationRef.navigate('ActiveWorkout', { routineId: next.routine.id });
          return;
        }
      } catch {
        // Fall through to Home on lookup failure
      }
      navigationRef.navigate('MainTabs', { screen: 'Home' });
    } else if (route === 'home') {
      navigationRef.navigate('MainTabs', { screen: 'Home' });
    }
  }, []);

  useEffect(() => {
    if (!isReady) return;
    const subscription = Linking.addEventListener('url', ({ url }) => {
      handleDeepLink(url);
    });
    return () => subscription.remove();
  }, [isReady, handleDeepLink]);

  if (!isReady) {
    return (
      <SafeAreaProvider>
        <View style={styles.splashContainer}>
          <StatusBar barStyle="light-content" />
          <Flame size={48} color={Colors.primary} />
          <Text style={styles.splashTitle}>BERZERK</Text>
          <Text style={styles.splashSubtitle}>FORGING STRENGTH</Text>
          <ActivityIndicator size="small" color={Colors.primary} style={{ marginTop: 20 }} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: Colors.background }}>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: Colors.background }}>
        <NavigationContainer
          ref={navigationRef}
          theme={CustomDarkTheme}
          onReady={() => {
            Linking.getInitialURL()
              .then((url) => handleDeepLink(url))
              .catch(() => {});
          }}
        >
          <StatusBar barStyle="light-content" />
          <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
            <Stack.Screen name="MainTabs" component={TabNavigator} />
            <Stack.Screen
              name="ActiveWorkout"
              component={ActiveWorkoutScreen}
              options={{
                animation: 'slide_from_bottom',
                gestureEnabled: false,
              }}
            />
            <Stack.Screen name="RoutineEditor" component={RoutineEditorScreen} />
            <Stack.Screen name="ExerciseDetail" component={ExerciseDetailScreen} />
            <Stack.Screen name="CalendarDay" component={CalendarDayScreen} />
            <Stack.Screen name="PlanImport" component={PlanImportScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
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
});
