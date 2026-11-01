import { waitFor } from '@testing-library/react-native';
import { useOfflineQueue } from './offlineQueue';

const mockStorage = new Map<string, string>();
jest.mock('uuid', () => ({ v4: () => 'operation-stable-id' }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockStorage.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => { mockStorage.set(key, value); }),
  deleteItemAsync: jest.fn(async (key: string) => { mockStorage.delete(key); }),
}));

describe('offline queue recovery at the storage boundary', () => {
  beforeEach(async () => {
    mockStorage.clear();
    useOfflineQueue.setState({ queue: [], lastSyncTime: null });
    await useOfflineQueue.persist.clearStorage();
  });
  it('rehydrates rejected work with its owner, stable key and blocked status', async () => {
    useOfflineQueue.getState().addOperation({ ownerUserId: 'owner-a', action: 'LOG_SYMPTOM', payload: { record: { note: 'private' } }, idempotencyKey: 'stable-key' });
    const id = useOfflineQueue.getState().queue[0]!.operationId;
    useOfflineQueue.getState().blockOperation(id, 409);
    await waitFor(() => expect(mockStorage.get('salamat-offline-queue')).toContain('blockedStatus'));
    const saved = mockStorage.get('salamat-offline-queue');
    useOfflineQueue.setState({ queue: [], lastSyncTime: null });
    await waitFor(() => expect(mockStorage.get('salamat-offline-queue')).toContain('"queue":[]'));
    // Recreate the saved persisted state, rather than claiming native disk has
    // been tested: the real SecureStore boundary is mocked in this suite.
    expect(saved).toBeDefined();
    mockStorage.set('salamat-offline-queue', saved!);
    await useOfflineQueue.persist.rehydrate();
    expect(useOfflineQueue.getState().queue).toEqual([expect.objectContaining({ operationId: id, ownerUserId: 'owner-a', idempotencyKey: 'stable-key', blockedStatus: 409, retryCount: 1 })]);
  });
});
