module.exports = {
  preset: '@react-native/jest-preset',
  testTimeout: 15000,
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-screens|react-native-safe-area-context|react-native-svg|react-native-gifted-charts)/)',
  ],
  coverageThreshold: {
    './src/core/': {
      statements: 80,
      branches: 80,
      functions: 80,
      lines: 80,
    },
    './src/features/ai-predict/api/aiPredictClient.ts': {
      statements: 80,
      branches: 80,
      functions: 80,
      lines: 80,
    },
    './src/features/dynamic-form/engine/visibilityEngine.ts': {
      statements: 80,
      branches: 80,
      functions: 80,
      lines: 80,
    },
    './src/features/dynamic-form/engine/answerReducer.ts': {
      statements: 80,
      branches: 80,
      functions: 80,
      lines: 80,
    },
    './src/features/dynamic-form/engine/formValidator.ts': {
      statements: 80,
      branches: 80,
      functions: 80,
      lines: 80,
    },
    './src/features/notifications/services/deepLinkRouter.ts': {
      statements: 80,
      branches: 80,
      functions: 80,
      lines: 80,
    },
    './src/features/lesion/utils/lesionValidator.ts': {
      statements: 80,
      branches: 80,
      functions: 80,
      lines: 80,
    },
    './src/features/clinical/utils/clinicalValidators.ts': {
      statements: 80,
      branches: 80,
      functions: 80,
      lines: 80,
    },
    './src/features/media/services/mediaUploadQueue.ts': {
      statements: 80,
      branches: 80,
      functions: 80,
      lines: 80,
    },
    './src/features/uas7/utils/uas7Calculator.ts': {
      statements: 80,
      branches: 80,
      functions: 80,
      lines: 80,
    },
  },
};
