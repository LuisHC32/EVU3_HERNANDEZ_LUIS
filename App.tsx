import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ActivityIndicator, PaperProvider } from 'react-native-paper';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import { TasksProvider } from './src/context/TasksContext';
import { ForgotPasswordScreen } from './src/screens/ForgotPasswordScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { ResetPasswordScreen } from './src/screens/ResetPasswordScreen';
import { TaskFormScreen } from './src/screens/TaskFormScreen';
import { TaskListScreen } from './src/screens/TaskListScreen';
import { palette, theme } from './src/theme/theme';
import type { AuthStackParamList, RootStackParamList } from './src/types/navigation';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type PaperSettings = NonNullable<ComponentProps<typeof PaperProvider>['settings']>;

const Stack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();

const paperSettings: PaperSettings = {
  icon: ({ name, color, size, direction }) => (
    <MaterialCommunityIcons
      name={name as IconName}
      color={color}
      size={size}
      style={{ transform: [{ scaleX: direction === 'rtl' ? -1 : 1 }] }}
    />
  ),
};

export default function App() {
  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <PaperProvider theme={theme} settings={paperSettings}>
          <AuthProvider>
            <Root />
          </AuthProvider>
        </PaperProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}

function Root() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator />
      </View>
    );
  }
  if (!user) {
    return (
      <NavigationContainer>
        <StatusBar style="dark" />
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="Login" component={LoginScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
          <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <AuthStack.Screen name="ResetPassword" component={ResetPasswordScreen} />
        </AuthStack.Navigator>
      </NavigationContainer>
    );
  }
  return (
    <TasksProvider>
      <NavigationContainer>
        <StatusBar style="dark" />
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="TaskList" component={TaskListScreen} />
          <Stack.Screen name="TaskForm" component={TaskFormScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </TasksProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.surface,
  },
});
