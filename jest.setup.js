/* eslint-env jest */

const createMockComponent = name => {
  const React = require('react');
  const { View } = require('react-native');
  const Component = props => React.createElement(View, props, props.children);
  Component.displayName = name;
  return Component;
};

jest.mock('react-native-mmkv', () => {
  const stores = new Map();

  const getOrCreateStore = (id = 'default') => {
    if (!stores.has(id)) {
      stores.set(id, new Map());
    }
    return stores.get(id);
  };

  const createInstance = config => {
    const id = config?.id ?? 'default';
    getOrCreateStore(id);
    return {
      set: jest.fn((key, value) => {
        getOrCreateStore(id).set(key, value);
      }),
      getString: jest.fn(key => {
        const val = getOrCreateStore(id).get(key);
        return typeof val === 'string' ? val : undefined;
      }),
      getNumber: jest.fn(key => {
        const val = getOrCreateStore(id).get(key);
        return typeof val === 'number' ? val : undefined;
      }),
      getBoolean: jest.fn(key => {
        const val = getOrCreateStore(id).get(key);
        return typeof val === 'boolean' ? val : undefined;
      }),
      contains: jest.fn(key => getOrCreateStore(id).has(key)),
      remove: jest.fn(key => getOrCreateStore(id).delete(key)),
      getAllKeys: jest.fn(() => Array.from(getOrCreateStore(id).keys())),
      clearAll: jest.fn(() => getOrCreateStore(id).clear()),
      addOnValueChangedListener: jest.fn(() => ({ remove: jest.fn() })),
    };
  };

  return {
    createMMKV: jest.fn(config => createInstance(config)),
    existsMMKV: jest.fn(id => stores.has(id)),
    deleteMMKV: jest.fn(id => stores.delete(id)),
    __resetMockMmkv: () => {
      stores.forEach(store => store.clear());
      stores.clear();
    },
  };
});

jest.mock('react-native-keychain', () => {
  const credentialsByService = new Map();
  return {
    ACCESSIBLE: {
      AFTER_FIRST_UNLOCK: 'AccessibleAfterFirstUnlock',
      WHEN_UNLOCKED: 'AccessibleWhenUnlocked',
    },
    SECURITY_LEVEL: {
      SECURE_HARDWARE: 'SECURE_HARDWARE',
      SECURE_SOFTWARE: 'SECURE_SOFTWARE',
    },
    setGenericPassword: jest.fn(async (username, password, options) => {
      const service = options?.service ?? 'default';
      credentialsByService.set(service, { username, password });
      return { service, storage: 'mock' };
    }),
    getGenericPassword: jest.fn(async options => {
      const service = options?.service ?? 'default';
      return credentialsByService.get(service) ?? false;
    }),
    resetGenericPassword: jest.fn(async options => {
      const service = options?.service ?? 'default';
      credentialsByService.delete(service);
      return true;
    }),
    __resetMockKeychain: () => {
      credentialsByService.clear();
    },
  };
});

jest.mock('react-native-screens', () => {
  const React = require('react');
  return {
    enableScreens: jest.fn(),
    enableFreeze: jest.fn(),
    screensEnabled: jest.fn(() => true),
    freezeEnabled: jest.fn(() => false),
    isSearchBarAvailableForCurrentPlatform: jest.fn(() => false),
    executeNativeBackPress: jest.fn(),
    useTransitionProgress: jest.fn(() => ({
      progress: { value: 1 },
      closing: { value: 0 },
      goingForward: { value: 0 },
    })),
    compatibilityFlags: {
      isNewBackTitleImplementation: true,
      usesHeaderFlexboxImplementation: true,
      usesNewAndroidHeaderHeightImplementation: true,
      usesStableTabsApi: true,
    },
    featureFlags: {
      experiment: {},
      stable: {},
    },
    ScreenContext: React.createContext(null),
    Screen: createMockComponent('Screen'),
    InnerScreen: createMockComponent('InnerScreen'),
    ScreenContainer: createMockComponent('ScreenContainer'),
    ScreenStack: createMockComponent('ScreenStack'),
    ScreenStackItem: createMockComponent('ScreenStackItem'),
    ScreenStackHeaderConfig: createMockComponent('ScreenStackHeaderConfig'),
    ScreenStackHeaderSubview: createMockComponent('ScreenStackHeaderSubview'),
    ScreenStackHeaderLeftView: createMockComponent('ScreenStackHeaderLeftView'),
    ScreenStackHeaderCenterView: createMockComponent(
      'ScreenStackHeaderCenterView',
    ),
    ScreenStackHeaderRightView: createMockComponent(
      'ScreenStackHeaderRightView',
    ),
    ScreenStackHeaderBackButtonImage: createMockComponent(
      'ScreenStackHeaderBackButtonImage',
    ),
    ScreenStackHeaderSearchBarView: createMockComponent(
      'ScreenStackHeaderSearchBarView',
    ),
    SearchBar: createMockComponent('SearchBar'),
    FullWindowOverlay: createMockComponent('FullWindowOverlay'),
    ScreenFooter: createMockComponent('ScreenFooter'),
    ScreenContentWrapper: createMockComponent('ScreenContentWrapper'),
  };
});

jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: createMockComponent('Svg'),
  Svg: createMockComponent('Svg'),
  Circle: createMockComponent('Circle'),
  Rect: createMockComponent('Rect'),
  Path: createMockComponent('Path'),
  G: createMockComponent('G'),
  Text: createMockComponent('SvgText'),
  TSpan: createMockComponent('TSpan'),
  Line: createMockComponent('Line'),
  Polygon: createMockComponent('Polygon'),
  Polyline: createMockComponent('Polyline'),
  Defs: createMockComponent('Defs'),
  LinearGradient: createMockComponent('LinearGradient'),
  RadialGradient: createMockComponent('RadialGradient'),
  Stop: createMockComponent('Stop'),
  ClipPath: createMockComponent('ClipPath'),
}));

jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(async () => ({ didCancel: true, assets: [] })),
  launchImageLibrary: jest.fn(async () => ({ didCancel: true, assets: [] })),
}));

jest.mock('./src/features/media/services/mediaPermissions', () => ({
  requestCameraAccess: jest.fn(async () => true),
  requestLibraryAccess: jest.fn(async () => true),
  showCameraPermissionDenied: jest.fn(),
}));

jest.mock('react-native-compressor', () => ({
  Image: {
    compress: jest.fn(async uri => uri),
  },
}));

jest.mock('react-native-gifted-charts', () => ({
  BarChart: createMockComponent('BarChart'),
  LineChart: createMockComponent('LineChart'),
}));

jest.mock('@react-native-firebase/app', () => {
  let apps = [];
  const getApps = jest.fn(() => apps);
  const getApp = jest.fn(() => apps[0] ?? null);
  const initializeApp = jest.fn(async (options, name = '[DEFAULT]') => {
    const app = { name, options };
    apps = [...apps, app];
    return app;
  });

  const firebaseApp = {
    get apps() {
      return apps;
    },
    getApps,
    getApp,
    initializeApp,
    __setMockFirebaseApps: nextApps => {
      apps = Array.isArray(nextApps) ? [...nextApps] : [];
    },
    __resetMockFirebaseApp: () => {
      apps = [];
      getApps.mockClear();
      getApp.mockClear();
      initializeApp.mockClear();
    },
  };

  return {
    __esModule: true,
    default: firebaseApp,
    getApps,
    getApp,
    initializeApp,
    __setMockFirebaseApps: firebaseApp.__setMockFirebaseApps,
    __resetMockFirebaseApp: firebaseApp.__resetMockFirebaseApp,
  };
});

jest.mock('@react-native-firebase/messaging', () => {
  let permissionStatus = 1;
  let fcmToken = 'mock-fcm-token';
  let initialNotification = null;
  const notificationOpenedListeners = new Set();
  const messageListeners = new Set();
  const tokenRefreshListeners = new Set();

  const requestPermission = jest.fn(async () => permissionStatus);
  const getToken = jest.fn(async () => fcmToken);
  const getInitialNotification = jest.fn(async () => initialNotification);
  const onNotificationOpenedApp = jest.fn(listener => {
    notificationOpenedListeners.add(listener);
    return () => notificationOpenedListeners.delete(listener);
  });
  const onMessage = jest.fn(listener => {
    messageListeners.add(listener);
    return () => messageListeners.delete(listener);
  });
  const onTokenRefresh = jest.fn(listener => {
    tokenRefreshListeners.add(listener);
    return () => tokenRefreshListeners.delete(listener);
  });
  const setBackgroundMessageHandler = jest.fn();

  const messagingInstance = {
    requestPermission,
    getToken,
    getInitialNotification,
    onNotificationOpenedApp,
    onMessage,
    onTokenRefresh,
    setBackgroundMessageHandler,
  };

  const messaging = jest.fn(() => messagingInstance);
  messaging.AuthorizationStatus = {
    NOT_DETERMINED: -1,
    DENIED: 0,
    AUTHORIZED: 1,
    PROVISIONAL: 2,
  };

  return {
    __esModule: true,
    default: messaging,
    AuthorizationStatus: messaging.AuthorizationStatus,
    getMessaging: jest.fn(() => messagingInstance),
    requestPermission: jest.fn(() => requestPermission()),
    getToken: jest.fn(() => getToken()),
    getInitialNotification: jest.fn(() => getInitialNotification()),
    onNotificationOpenedApp: jest.fn((_m, listener) =>
      onNotificationOpenedApp(listener),
    ),
    onMessage: jest.fn((_m, listener) => onMessage(listener)),
    onTokenRefresh: jest.fn((_m, listener) => onTokenRefresh(listener)),
    __setMockFirebaseMessagingState: next => {
      if ('permissionStatus' in next) {
        permissionStatus = next.permissionStatus;
      }
      if ('fcmToken' in next) {
        fcmToken = next.fcmToken;
      }
      if ('initialNotification' in next) {
        initialNotification = next.initialNotification;
      }
    },
    __emitMockNotificationOpenedApp: remoteMessage => {
      notificationOpenedListeners.forEach(listener => listener(remoteMessage));
    },
    __emitMockMessage: remoteMessage => {
      messageListeners.forEach(listener => listener(remoteMessage));
    },
    __resetMockFirebaseMessaging: () => {
      permissionStatus = 1;
      fcmToken = 'mock-fcm-token';
      initialNotification = null;
      notificationOpenedListeners.clear();
      messageListeners.clear();
      tokenRefreshListeners.clear();
      messaging.mockClear();
      requestPermission.mockClear();
      getToken.mockClear();
      getInitialNotification.mockClear();
      onNotificationOpenedApp.mockClear();
      onMessage.mockClear();
      onTokenRefresh.mockClear();
      setBackgroundMessageHandler.mockClear();
    },
  };
});

const resetInMemoryMocks = () => {
  require('react-native-mmkv').__resetMockMmkv();
  require('react-native-keychain').__resetMockKeychain();
  require('@react-native-firebase/app').__resetMockFirebaseApp();
  require('@react-native-firebase/messaging').__resetMockFirebaseMessaging();
};

beforeEach(() => {
  resetInMemoryMocks();
});

afterEach(() => {
  resetInMemoryMocks();
});
