import {
  CommonActions,
  createNavigationContainerRef,
} from '@react-navigation/native';
import type { RootParamList } from './routeTypes';

export const navigationRef = createNavigationContainerRef<RootParamList>();

/**
 * Safely navigates via `navigationRef` only when the NavigationContainer is ready.
 * Returns `true` if navigation was dispatched, `false` otherwise.
 */
export function navigateSafe<RouteName extends keyof RootParamList>(
  screen: RouteName,
  params?: RootParamList[RouteName],
): boolean {
  if (!navigationRef.isReady()) {
    return false;
  }

  navigationRef.dispatch(CommonActions.navigate(screen, params));
  return true;
}
