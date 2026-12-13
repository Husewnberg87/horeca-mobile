// Stand-ins for native parts that do not exist in tests.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@react-native-community/netinfo', () => ({ addEventListener: () => () => {} }));
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true, null] }));
jest.mock('expo-localization', () => ({ useLocales: jest.fn(() => [{ languageCode: 'en' }]), getLocales: () => [{ languageCode: 'en' }] }));
jest.mock('expo/fetch', () => ({ fetch: require('./fakes').streamFetch }));
