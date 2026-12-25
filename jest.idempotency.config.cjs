const path = require('path');

module.exports = {
  displayName: 'idempotency',
  rootDir: path.resolve(__dirname),
  testEnvironment: 'node',
  testMatch: [
    '<rootDir>/libs/core/tadil-orders/src/**/*.spec.ts',
    '<rootDir>/libs/core/tadil-wallet/src/**/*.spec.ts',
    '<rootDir>/libs/core/tadil-customer/src/**/*.spec.ts',
    '<rootDir>/libs/core/tadil-chat/src/**/*.spec.ts',
    '<rootDir>/libs/infra/tadil-database/src/**/*.spec.ts',
    '<rootDir>/apps/tadil-mobile-api/src/app/common/files/**/*.spec.ts',
  ],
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
    '^@tadil-orders$': '<rootDir>/libs/core/tadil-orders/src/index.ts',
    '^@tadil-wallet$': '<rootDir>/libs/core/tadil-wallet/src/index.ts',
    '^@tadil-customer$': '<rootDir>/libs/core/tadil-customer/src/index.ts',
    '^@tadil-users$': '<rootDir>/libs/core/tadil-users/src/index.ts',
    '^@tadil-chat$': '<rootDir>/libs/core/tadil-chat/src/index.ts',
    '^@tadil-tailor$': '<rootDir>/libs/core/tadil-tailor/src/index.ts',
    '^@tadil-courier$': '<rootDir>/libs/core/tadil-courier/src/index.ts',
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
  modulePathIgnorePatterns: ['<rootDir>/dist/', '<rootDir>/.nx/'],
  clearMocks: true,
};
