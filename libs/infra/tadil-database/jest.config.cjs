const path = require('path');

module.exports = {
  displayName: 'tadil-database',
  rootDir: path.resolve(__dirname, '../../..'),
  testEnvironment: 'node',
  testMatch: ['<rootDir>/libs/infra/tadil-database/src/**/*.spec.ts'],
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
    '^@tadil-tailor$': '<rootDir>/libs/core/tadil-tailor/src/index.ts',
    '^@tadil-courier$': '<rootDir>/libs/core/tadil-courier/src/index.ts',
    '^@tadil-customer$': '<rootDir>/libs/core/tadil-customer/src/index.ts',
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
  clearMocks: true,
};
