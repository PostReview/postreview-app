/** @type {import('jest').Config} */
const config = {
  preset: "ts-jest",
  testEnvironment: "jsdom",
  transform: {
    "^.+\\.(ts|tsx)$": [
      "ts-jest",
      {
        tsconfig: "tsconfig.spec.json",
      },
    ],
  },
  moduleNameMapper: {
    "^src/(.*)$": "<rootDir>/src/$1",
    "^test/(.*)$": "<rootDir>/test/$1",
    "^app/(.*)$": "<rootDir>/src/$1",
    "^db$": "<rootDir>/db/index.ts",
    "^mailers/(.*)$": "<rootDir>/mailers/$1",
    "^public/.+$": "<rootDir>/test/__mocks__/fileMock.js",
    "\\.(png|jpg|jpeg|gif|svg|woff|woff2|ttf|eot)$": "<rootDir>/test/__mocks__/fileMock.js",
    "\\.(css|less|scss|sass|min\\.css)$": "<rootDir>/test/__mocks__/styleMock.js",
    "^@algolia/autocomplete-theme-classic$": "<rootDir>/test/__mocks__/styleMock.js",
  },
  setupFilesAfterEnv: ["<rootDir>/test/setup.ts"],
  transformIgnorePatterns: [],
}

module.exports = config
