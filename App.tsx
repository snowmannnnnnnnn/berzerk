import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, StatusBar, ActivityIndicator } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Flame, Dumbbell, Calendar, BookOpen, Scale } from 'lucide-react-native';

import { Colors } from './src/theme/colors';
import { initializeDatabase } from './src/database/db';

// Screens
import { TodayScreen } from './src/screens/TodayScreen';
import { WorkoutsLibraryScreen } from './src/screens/WorkoutsLibraryScreen';
import { CalendarScreen } from './src/screens/CalendarScreen';
import { CatalogScreen } from './src/screens/CatalogScreen';
import { MetricsScreen } from './src/screens/MetricsScreen';
import { ActiveWorkoutScreen } from './src/screens/ActiveWorkoutScreen';
import { RoutineEditorScreen } from './src/screens/RoutineEditorScreen';
import { ExerciseDetailScreen } from './src/screens/ExerciseDetailScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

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
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarLabelStyle: styles.tabBarLabel,
      }}
    >
      <Tab.Screen
        name="Today"
        component={TodayScreen}
        options={{
          tabBarLabel: 'Today',
          tabBarIcon: ({ color, size }) => <Flame size={size - 2} color={color} />,
        }}
      />
      <Tab.Screen
        name="WorkoutsLibrary"
        component={WorkoutsLibraryScreen}
        options={{
          tabBarLabel: 'Workouts',
          tabBarIcon: ({ color, size }) => <Dumbbell size={size - 2} color={color} />,
        }}
      />
      <Tab.Screen
        name="Calendar"
        component={CalendarScreen}
        options={{
          tabBarLabel: 'Mesocycle',
          tabBarIcon: ({ color, size }) => <Calendar size={size - 2} color={color} />,
        }}
      />
      <Tab.Screen
        name="Catalog"
        component={CatalogScreen}
        options={{
          tabBarLabel: 'Exercises',
          tabBarIcon: ({ color, size }) => <BookOpen size={size - 2} color={color} />,
        }}
      />
      <Tab.Screen
        name="Metrics"
        component={MetricsScreen}
        options={{
          tabBarLabel: 'Metrics',
          tabBarIcon: ({ color, size }) => <Scale size={size - 2} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
};

export default function App() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const setup = async () => {
      try {
        await initializeDatabase();
      } catch (err) {
        console.error('Initialization error:', err);
      } finally {
        setIsReady(true);
      }
    };
    setup();
  }, []);

  if (!isReady) {
    return (
      <View style={styles.splashContainer}>
        <StatusBar barStyle="light-content" backgroundColor={Colors.background} />
        <Flame size={48} color={Colors.primary} />
        <Text style={styles.splashTitle}>BERZERK</Text>
        <Text style={styles.splashSubtitle}>FORGING STRENGTH</Text>
        <ActivityIndicator size="small" color={Colors.primary} style={{ marginTop: 20 }} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={CustomDarkTheme}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />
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
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Colors.backgroundSecondary,
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
    height: 60,
    paddingBottom: 8,
    paddingTop: 6,
  },
  tabBarLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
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
