const path = require('path');

module.exports = {
  displayName: 'tadil-customer',
  rootDir: path.resolve(__dirname, '../../..'),
  testEnvironment: 'node',
  testMatch: ['<rootDir>/libs/core/tadil-customer/src/**/*.spec.ts'],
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
    '^@tadil-common$': '<rootDir>/libs/core/tadil-common/src/index.ts',
    '^@tadil-customer$': '<rootDir>/libs/core/tadil-customer/src/index.ts',
    '^@tadil-wallet$': '<rootDir>/libs/core/tadil-wallet/src/index.ts',
    '^@tadil-orders$': '<rootDir>/libs/core/tadil-orders/src/index.ts',
    '^@tadil-users$': '<rootDir>/libs/core/tadil-users/src/index.ts',
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
  clearMocks: true,
};
