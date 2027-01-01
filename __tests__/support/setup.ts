process.env.EXPO_PUBLIC_API_URL = 'https://api.test/api/v1';

// The device keychain, kept in memory.
jest.mock('expo-secure-store', () => {
  const values = new Map<string, string>();
  return {
    getItem: jest.fn((key: string) => values.get(key) ?? null),
    getItemAsync: jest.fn(async (key: string) => values.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => void values.set(key, value)),
    deleteItemAsync: jest.fn(async (key: string) => void values.delete(key)),
  };
});

jest.mock('socket.io-client', () => ({
  io: jest.fn(() => ({ on: jest.fn(), off: jest.fn(), emit: jest.fn(), connected: false })),
}));
