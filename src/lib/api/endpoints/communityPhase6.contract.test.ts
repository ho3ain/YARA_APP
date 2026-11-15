/**
 * Mobile ↔ backend contract for Phase 6 Care Community Foundation.
 * Tests exact method, path, and payload for all Community endpoints.
 */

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

describe('Phase 6 Community Contract Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockResolvedValue({ data: { data: {} } });
    mockPost.mockResolvedValue({ data: { data: {} } });
    mockPatch.mockResolvedValue({ data: { data: {} } });
    mockDelete.mockResolvedValue({ data: { data: {} } });
  });

  describe('Discovery & Community CRUD', () => {
    it('discovers communities with filters', async () => {
      await communityApi.discoverCommunities({ category: 'CARDIOLOGY', search: 'Heart' });
      expect(mockGet).toHaveBeenCalledWith(
        '/community/discover',
        { params: { category: 'CARDIOLOGY', search: 'Heart' } },
      );
    });

    it('gets home feed', async () => {
      await communityApi.getHomeFeed({ limit: 10, offset: 0 });
      expect(mockGet).toHaveBeenCalledWith(
        '/community/feed/home',
        { params: { limit: 10, offset: 0 } },
      );
    });

    it('gets community by slug or id', async () => {
      await communityApi.getCommunity('dr-reza-cardio');
      expect(mockGet).toHaveBeenCalledWith('/community/dr-reza-cardio');
    });

    it('creates community (provider)', async () => {
      await communityApi.createCommunity({
        name: 'Heart Health Hub',
        category: 'CARDIOLOGY',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/community',
        expect.objectContaining({ name: 'Heart Health Hub' }),
      );
    });

    it('updates community settings', async () => {
      await communityApi.updateCommunity('00000000-0000-0000-0000-000000000001', {
        name: 'Heart Health Hub Updated',
      });
      expect(mockPatch).toHaveBeenCalledWith(
        '/community/00000000-0000-0000-0000-000000000001',
        expect.objectContaining({ name: 'Heart Health Hub Updated' }),
      );
    });

    it('pauses and resumes community', async () => {
      await communityApi.pauseCommunity('00000000-0000-0000-0000-000000000001');
      expect(mockPost).toHaveBeenCalledWith('/community/00000000-0000-0000-0000-000000000001/pause');

      await communityApi.resumeCommunity('00000000-0000-0000-0000-000000000001');
      expect(mockPost).toHaveBeenCalledWith('/community/00000000-0000-0000-0000-000000000001/resume');
    });

    it('archives community', async () => {
      await communityApi.archiveCommunity('00000000-0000-0000-0000-000000000001');
      expect(mockDelete).toHaveBeenCalledWith('/community/00000000-0000-0000-0000-000000000001');
    });
  });

  describe('Membership & Invitations', () => {
    it('gets user memberships', async () => {
      await communityApi.getMyMemberships();
      expect(mockGet).toHaveBeenCalledWith('/community/my/memberships');
    });

    it('joins community with invite code', async () => {
      await communityApi.joinCommunity('00000000-0000-0000-0000-000000000001', {
        invite_code: 'abc-123',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/community/00000000-0000-0000-0000-000000000001/join',
        { invite_code: 'abc-123' },
      );
    });

    it('leaves community', async () => {
      await communityApi.leaveCommunity('00000000-0000-0000-0000-000000000001');
      expect(mockPost).toHaveBeenCalledWith('/community/00000000-0000-0000-0000-000000000001/leave');
    });

    it('lists members for staff', async () => {
      await communityApi.listMembers('00000000-0000-0000-0000-000000000001', { role: 'MEMBER' });
      expect(mockGet).toHaveBeenCalledWith(
        '/community/00000000-0000-0000-0000-000000000001/members',
        { params: { role: 'MEMBER' } },
      );
    });

    it('reviews membership request', async () => {
      await communityApi.reviewMembershipRequest(
        '00000000-0000-0000-0000-000000000001',
        '00000000-0000-0000-0000-000000000002',
        { decision: 'APPROVE' },
      );
      expect(mockPost).toHaveBeenCalledWith(
        '/community/00000000-0000-0000-0000-000000000001/members/00000000-0000-0000-0000-000000000002/review',
        { decision: 'APPROVE' },
      );
    });

    it('creates invitation', async () => {
      await communityApi.createInvitation('00000000-0000-0000-0000-000000000001', {
        expires_in_days: 7,
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/community/00000000-0000-0000-0000-000000000001/invitations',
        { expires_in_days: 7 },
      );
    });
  });

  describe('Provider Follow', () => {
    it('follows provider', async () => {
      await communityApi.followProvider('00000000-0000-0000-0000-000000000001');
      expect(mockPost).toHaveBeenCalledWith('/community/follow/00000000-0000-0000-0000-000000000001');
    });

    it('unfollows provider', async () => {
      await communityApi.unfollowProvider('00000000-0000-0000-0000-000000000001');
      expect(mockDelete).toHaveBeenCalledWith('/community/follow/00000000-0000-0000-0000-000000000001');
    });

    it('gets followed providers', async () => {
      await communityApi.getMyFollows();
      expect(mockGet).toHaveBeenCalledWith('/community/my/follows');
    });
  });

  describe('Posts & Comments', () => {
    it('lists community posts', async () => {
      await communityApi.listCommunityPosts('00000000-0000-0000-0000-000000000001', { post_type: 'EDUCATIONAL_POST' });
      expect(mockGet).toHaveBeenCalledWith(
        '/community/00000000-0000-0000-0000-000000000001/posts',
        { params: { post_type: 'EDUCATIONAL_POST' } },
      );
    });

    it('creates post', async () => {
      await communityApi.createPost('00000000-0000-0000-0000-000000000001', {
        post_type: 'MEMBER_DISCUSSION',
        body: 'How to manage BP?',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/community/00000000-0000-0000-0000-000000000001/posts',
        expect.objectContaining({ body: 'How to manage BP?' }),
      );
    });

    it('creates and lists comments', async () => {
      await communityApi.createComment('00000000-0000-0000-0000-000000000001', {
        body: 'Great discussion!',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/community/posts/00000000-0000-0000-0000-000000000001/comments',
        { body: 'Great discussion!' },
      );

      await communityApi.listComments('00000000-0000-0000-0000-000000000001');
      expect(mockGet).toHaveBeenCalledWith(
        '/community/posts/00000000-0000-0000-0000-000000000001/comments',
        { params: undefined },
      );
    });

    it('pins post and locks comments', async () => {
      await communityApi.pinPost('00000000-0000-0000-0000-000000000001', { pinned: true });
      expect(mockPost).toHaveBeenCalledWith(
        '/community/posts/00000000-0000-0000-0000-000000000001/pin',
        { pinned: true },
      );

      await communityApi.lockComments('00000000-0000-0000-0000-000000000001', { locked: true });
      expect(mockPost).toHaveBeenCalledWith(
        '/community/posts/00000000-0000-0000-0000-000000000001/lock-comments',
        { locked: true },
      );
    });
  });

  describe('Reporting & Moderation Actions', () => {
    it('submits report', async () => {
      await communityApi.submitReport('00000000-0000-0000-0000-000000000001', {
        target_type: 'POST',
        target_id: '00000000-0000-0000-0000-000000000002',
        violation_category: 'HEALTH_MISINFORMATION',
        description: 'Dangerous advice',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/community/00000000-0000-0000-0000-000000000001/reports',
        expect.objectContaining({ violation_category: 'HEALTH_MISINFORMATION' }),
      );
    });

    it('executes moderation action', async () => {
      await communityApi.executeModerationAction('00000000-0000-0000-0000-000000000001', {
        target_type: 'POST',
        target_id: '00000000-0000-0000-0000-000000000002',
        action_type: 'REMOVE_CONTENT',
        reason: 'Violation of guidelines',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/community/00000000-0000-0000-0000-000000000001/moderation/actions',
        expect.objectContaining({ action_type: 'REMOVE_CONTENT' }),
      );
    });

    it('submits appeal', async () => {
      await communityApi.submitAppeal('00000000-0000-0000-0000-000000000001', {
        reason: 'The content was citing an official clinical guideline',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/community/moderation/actions/00000000-0000-0000-0000-000000000001/appeal',
        { reason: 'The content was citing an official clinical guideline' },
      );
    });
  });

  describe('Notification Preferences', () => {
    it('gets and updates preferences', async () => {
      await communityApi.getNotificationPreferences('00000000-0000-0000-0000-000000000001');
      expect(mockGet).toHaveBeenCalledWith(
        '/community/00000000-0000-0000-0000-000000000001/notifications/preferences',
      );

      await communityApi.updateNotificationPreferences('00000000-0000-0000-0000-000000000001', {
        announcements_enabled: true,
        comments_enabled: false,
      });
      expect(mockPatch).toHaveBeenCalledWith(
        '/community/00000000-0000-0000-0000-000000000001/notifications/preferences',
        { announcements_enabled: true, comments_enabled: false },
      );
    });
  });
});
