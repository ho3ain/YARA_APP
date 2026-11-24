import { communityApi } from './community';

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPatch = jest.fn();
const mockDelete = jest.fn();

jest.mock('@/src/lib/api/client', () => ({
  apiClient: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

describe('Community Feed V1 Contract Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockResolvedValue({ data: { data: {} } });
    mockPost.mockResolvedValue({ data: { data: {} } });
    mockPatch.mockResolvedValue({ data: { data: {} } });
    mockDelete.mockResolvedValue({ data: { data: {} } });
  });

  describe('3 Feed Tabs & Cursors', () => {
    it('gets For You feed with cursor and limit', async () => {
      await communityApi.getForYouFeed({ limit: 15, cursor: 'cur-123' });
      expect(mockGet).toHaveBeenCalledWith('/community/feed/for-you', {
        params: { limit: 15, cursor: 'cur-123' },
      });
    });

    it('gets Following feed', async () => {
      await communityApi.getFollowingFeed({ limit: 10 });
      expect(mockGet).toHaveBeenCalledWith('/community/feed/following', {
        params: { limit: 10 },
      });
    });

    it('gets Latest feed', async () => {
      await communityApi.getLatestFeed();
      expect(mockGet).toHaveBeenCalledWith('/community/feed/latest', {
        params: undefined,
      });
    });
  });

  describe('Onboarding & Preferences', () => {
    it('gets onboarding suggested topics and publishers', async () => {
      await communityApi.getOnboardingData();
      expect(mockGet).toHaveBeenCalledWith('/community/feed/onboarding');
    });

    it('completes onboarding with chosen hashtags and publishers', async () => {
      await communityApi.completeOnboarding({
        selected_hashtag_ids: ['tag-1', 'tag-2'],
        followed_publisher_ids: ['pub-1'],
      });
      expect(mockPost).toHaveBeenCalledWith('/community/feed/onboarding/complete', {
        selected_hashtag_ids: ['tag-1', 'tag-2'],
        followed_publisher_ids: ['pub-1'],
      });
    });

    it('skips onboarding', async () => {
      await communityApi.skipOnboarding();
      expect(mockPost).toHaveBeenCalledWith('/community/feed/onboarding/skip');
    });

    it('gets feed preferences', async () => {
      await communityApi.getFeedPreferences();
      expect(mockGet).toHaveBeenCalledWith('/community/feed/preferences');
    });

    it('updates feed preferences', async () => {
      await communityApi.updateFeedPreferences({ personalization_enabled: false });
      expect(mockPatch).toHaveBeenCalledWith('/community/feed/preferences', {
        personalization_enabled: false,
      });
    });

    it('resets feed preferences', async () => {
      await communityApi.resetFeedPreferences();
      expect(mockPost).toHaveBeenCalledWith('/community/feed/preferences/reset');
    });
  });

  describe('Hashtags & Publishers', () => {
    it('lists hashtags with filters', async () => {
      await communityApi.listHashtags({ featured_only: true, limit: 20 });
      expect(mockGet).toHaveBeenCalledWith('/community/hashtags', {
        params: { featured_only: true, limit: 20 },
      });
    });

    it('gets hashtag detail by slug', async () => {
      await communityApi.getHashtagDetail('cardiology');
      expect(mockGet).toHaveBeenCalledWith('/community/hashtags/cardiology');
    });

    it('gets hashtag feed', async () => {
      await communityApi.getHashtagFeed('cardiology', { limit: 10 });
      expect(mockGet).toHaveBeenCalledWith('/community/hashtags/cardiology/feed', {
        params: { limit: 10 },
      });
    });

    it('follows and unfollows hashtag', async () => {
      await communityApi.followHashtag('tag-uuid');
      expect(mockPost).toHaveBeenCalledWith('/community/hashtags/tag-uuid/follow');

      await communityApi.unfollowHashtag('tag-uuid');
      expect(mockDelete).toHaveBeenCalledWith('/community/hashtags/tag-uuid/follow');
    });

    it('follows and unfollows publisher', async () => {
      await communityApi.followPublisher('pub-uuid');
      expect(mockPost).toHaveBeenCalledWith('/community/publishers/pub-uuid/follow');

      await communityApi.unfollowPublisher('pub-uuid');
      expect(mockDelete).toHaveBeenCalledWith('/community/publishers/pub-uuid/follow');
    });

    it('requests publisher permission', async () => {
      await communityApi.requestPublisherPermission('I am a certified cardiologist');
      expect(mockPost).toHaveBeenCalledWith('/community/publishers/request', {
        notes: 'I am a certified cardiologist',
      });
    });

    it('gets my publisher status', async () => {
      await communityApi.getMyPublisherStatus();
      expect(mockGet).toHaveBeenCalledWith('/community/publishers/status');
    });

    it('hides content and marks not interested', async () => {
      await communityApi.hideContent('post-1', 'repetitive');
      expect(mockPost).toHaveBeenCalledWith('/community/content/post-1/hide', {
        reason: 'repetitive',
      });

      await communityApi.notInterested('post-1', 'topic');
      expect(mockPost).toHaveBeenCalledWith('/community/content/post-1/not-interested', {
        reason: 'topic',
      });
    });
  });
});
