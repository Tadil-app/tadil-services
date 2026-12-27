const path = require('path');

module.exports = {
  rootDir: path.resolve(__dirname),
  testEnvironment: 'node',
  testMatch: [
    '<rootDir>/apps/tadil-mobile-api/src/app/common/cache/**/*.spec.ts',
    '<rootDir>/apps/tadil-mobile-api/src/app/common/rate-limit/**/*.spec.ts',
    '<rootDir>/apps/tadil-mobile-api/src/app/auth/account-status.spec.ts',
    '<rootDir>/apps/tadil-api/src/app/common/cache/**/*.spec.ts',
  ],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          types: ['jest', 'node'],
          esModuleInterop: true,
          experimentalDecorators: true,
          emitDecoratorMetadata: true,
          target: 'ES2022',
          module: 'commonjs',
          strict: true,
          skipLibCheck: true,
        },
      },
    ],
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
  modulePathIgnorePatterns: ['<rootDir>/dist/', '<rootDir>/.nx/'],
  clearMocks: true,
};
