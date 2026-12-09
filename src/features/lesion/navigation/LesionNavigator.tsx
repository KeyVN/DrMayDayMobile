import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createClinicalHeaderOptions } from '../../../core/navigation/headerOptions';
import type { LesionStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { LesionEpisodeFormScreen } from '../screens/LesionEpisodeFormScreen';
import { LesionEpisodeListScreen } from '../screens/LesionEpisodeListScreen';
import { LesionLocationScreen } from '../screens/LesionLocationScreen';
import { LesionPhotoScreen } from '../screens/LesionPhotoScreen';

const Stack = createNativeStackNavigator<LesionStackParamList>();

export function LesionNavigator(): React.JSX.Element {
  const theme = useTheme();

  return (
    <Stack.Navigator
      initialRouteName="LesionEpisodeList"
      screenOptions={createClinicalHeaderOptions(theme)}
    >
      <Stack.Screen
        name="LesionEpisodeList"
        component={LesionEpisodeListScreen}
        options={{ title: 'Tổn thương da' }}
      />
      <Stack.Screen
        name="LesionEpisodeForm"
        component={LesionEpisodeFormScreen}
        options={{ title: 'Đợt bùng phát' }}
      />
      <Stack.Screen
        name="LesionLocation"
        component={LesionLocationScreen}
        options={{ title: 'Vị trí tổn thương' }}
      />
      <Stack.Screen
        name="LesionPhoto"
        component={LesionPhotoScreen}
        options={{ title: 'Ảnh 3 mốc' }}
      />
    </Stack.Navigator>
  );
}
