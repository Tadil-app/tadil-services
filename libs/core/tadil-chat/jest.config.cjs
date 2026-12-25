const path = require('path');

module.exports = {
  displayName: 'tadil-chat',
  rootDir: path.resolve(__dirname, '../../..'),
  testEnvironment: 'node',
  testMatch: ['<rootDir>/libs/core/tadil-chat/src/**/*.spec.ts'],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          types: ['jest', 'node'],
          esModuleInterop: true,
          target: 'ES2022',
          module: 'commonjs',
          strict: true,
          skipLibCheck: true,
        },
      },
    ],
  },
  moduleNameMapper: {
    '^@tadil-chat$': '<rootDir>/libs/core/tadil-chat/src/index.ts',
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
  clearMocks: true,
};
