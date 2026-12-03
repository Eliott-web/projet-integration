module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    testMatch: ['**/tests/integration/**/*.test.ts'],
    setupFiles: ['dotenv/config'],
    transform: {
        '^.+\\.tsx?$': [
            'ts-jest',
            { tsconfig: './server/tsconfig.json' }
        ]
    },
    moduleNameMapper: {
        '^(\\.{1,2}/.*)\\.js$': '$1'
    },
    testTimeout: 15000,
    clearMocks: true,
    restoreMocks: true
};
