import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { LesionStackParamList } from '../../../core/navigation/routeTypes';

const Stack = createNativeStackNavigator<LesionStackParamList>();

function createStubScreen(label: string, testID: string) {
  return function StubScreen(): React.JSX.Element {
    return (
      <View style={styles.container} testID={testID}>
        <Text style={styles.title}>{label}</Text>
      </View>
    );
  };
}

const LesionEpisodeListStub = createStubScreen(
  'LesionEpisodeList',
  'lesion-episode-list-screen',
);
const LesionEpisodeFormStub = createStubScreen(
  'LesionEpisodeForm',
  'lesion-episode-form-screen',
);
const LesionLocationStub = createStubScreen(
  'LesionLocation',
  'lesion-location-screen',
);
const LesionPhotoStub = createStubScreen('LesionPhoto', 'lesion-photo-screen');

/**
 * Thin Wave 0 stub. Replaced in Wave 2 / EPIC-08.
 */
export function LesionNavigator(): React.JSX.Element {
  return (
    <Stack.Navigator initialRouteName="LesionEpisodeList">
      <Stack.Screen
        name="LesionEpisodeList"
        component={LesionEpisodeListStub}
      />
      <Stack.Screen
        name="LesionEpisodeForm"
        component={LesionEpisodeFormStub}
      />
      <Stack.Screen name="LesionLocation" component={LesionLocationStub} />
      <Stack.Screen name="LesionPhoto" component={LesionPhotoStub} />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
});
