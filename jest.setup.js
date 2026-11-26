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
  let storedCredentials = null;
  return {
    ACCESSIBLE: {
      AFTER_FIRST_UNLOCK: 'AccessibleAfterFirstUnlock',
      WHEN_UNLOCKED: 'AccessibleWhenUnlocked',
    },
    SECURITY_LEVEL: {
      SECURE_HARDWARE: 'SECURE_HARDWARE',
      SECURE_SOFTWARE: 'SECURE_SOFTWARE',
    },
    setGenericPassword: jest.fn(async (username, password) => {
      storedCredentials = { username, password };
      return { service: 'default', storage: 'mock' };
    }),
    getGenericPassword: jest.fn(async () => storedCredentials ?? false),
    resetGenericPassword: jest.fn(async () => {
      storedCredentials = null;
      return true;
    }),
    __resetMockKeychain: () => {
      storedCredentials = null;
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

jest.mock('react-native-compressor', () => ({
  Image: {
    compress: jest.fn(async uri => uri),
  },
}));

const resetInMemoryMocks = () => {
  require('react-native-mmkv').__resetMockMmkv();
  require('react-native-keychain').__resetMockKeychain();
};

beforeEach(() => {
  resetInMemoryMocks();
});

afterEach(() => {
  resetInMemoryMocks();
});
