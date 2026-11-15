import { apiClient } from '../client';

export type CommunityAccessMode = 'PUBLIC' | 'APPROVAL_REQUIRED' | 'INVITE_ONLY';
export type CommunityStatus = 'DRAFT' | 'PENDING_REVIEW' | 'ACTIVE' | 'PAUSED' | 'SUSPENDED' | 'ARCHIVED';
export type MembershipRole = 'OWNER' | 'MODERATOR' | 'MEMBER';
export type MembershipStatus = 'INVITED' | 'PENDING_APPROVAL' | 'ACTIVE' | 'LEFT' | 'REMOVED' | 'BANNED' | 'EXPIRED';
export type PostType = 'ANNOUNCEMENT' | 'EDUCATIONAL_POST' | 'COMMUNITY_QA' | 'MEMBER_DISCUSSION';
export type PostStatus = 'DRAFT' | 'PUBLISHED' | 'HIDDEN' | 'REMOVED' | 'ARCHIVED';
export type CommentStatus = 'PUBLISHED' | 'HIDDEN' | 'REMOVED';
export type ReportTargetType = 'POST' | 'COMMENT' | 'COMMUNITY' | 'MEMBER';
export type ViolationCategory =
  | 'HARASSMENT'
  | 'THREATS'
  | 'PRIVACY_VIOLATION'
  | 'HEALTH_MISINFORMATION'
  | 'IMPERSONATION'
  | 'SPAM'
  | 'FRAUD'
  | 'INAPPROPRIATE'
  | 'RULES_VIOLATION'
  | 'OTHER';
export type ModerationActionType =
  | 'WARNING'
  | 'HIDE_CONTENT'
  | 'REMOVE_CONTENT'
  | 'LOCK_COMMENTS'
  | 'RESTRICT_MEMBER'
  | 'SUSPEND_MEMBER'
  | 'BAN_MEMBER'
  | 'SUSPEND_COMMUNITY'
  | 'RESTORE_CONTENT'
  | 'RESTORE_MEMBER'
  | 'RESTORE_COMMUNITY';

export interface CommunityRule {
  id: string;
  title: string;
  description: string;
}

export interface Community {
  community_id: string;
  provider_user_id: string;
  name: string;
  slug: string;
  description?: string | null;
  category: string;
  language: string;
  timezone: string;
  access_mode: CommunityAccessMode;
  status: CommunityStatus;
  rules: CommunityRule[];
  avatar_key?: string | null;
  cover_key?: string | null;
  member_count: number;
  post_count: number;
  created_at: string;
  updated_at: string;
  provider_first_name?: string;
  provider_last_name?: string;
  provider_title?: string;
  my_membership?: {
    role: MembershipRole;
    status: MembershipStatus;
  } | null;
  is_following_provider?: boolean;
}

export interface CommunityMembership {
  membership_id: string;
  community_id: string;
  user_id: string;
  role: MembershipRole;
  status: MembershipStatus;
  join_source: string;
  invitation_id?: string | null;
  activated_at: string;
  exit_at?: string | null;
  created_at: string;
  updated_at: string;
  first_name?: string;
  last_name?: string;
  title?: string;
}

export interface CommunityPost {
  post_id: string;
  community_id: string;
  author_user_id: string;
  author_role: string;
  post_type: PostType;
  title?: string | null;
  body: string;
  status: PostStatus;
  is_pinned: boolean;
  is_comments_locked: boolean;
  comments_count: number;
  views_count: number;
  media_keys: string[];
  created_at: string;
  published_at: string;
  updated_at: string;
  community_name?: string;
  community_slug?: string;
  community_avatar_key?: string | null;
  first_name?: string;
  last_name?: string;
  title_prefix?: string;
}

export interface CommunityComment {
  comment_id: string;
  post_id: string;
  community_id: string;
  author_user_id: string;
  parent_comment_id?: string | null;
  depth: number;
  body: string;
  status: CommentStatus;
  is_locked: boolean;
  replies_count: number;
  created_at: string;
  updated_at: string;
  first_name?: string;
  last_name?: string;
  author_role?: string;
}

export interface ProviderFollow {
  follow_id: string;
  provider_user_id: string;
  follower_user_id: string;
  created_at: string;
  first_name?: string;
  last_name?: string;
  title?: string;
  specialty?: string;
  community_id?: string;
  community_name?: string;
  community_slug?: string;
}

export interface CommunityNotificationPreferences {
  announcements_enabled: boolean;
  educational_enabled: boolean;
  comments_enabled: boolean;
  mentions_enabled: boolean;
}

export interface CommunityReport {
  report_id: string;
  reporter_user_id: string;
  community_id: string;
  target_type: ReportTargetType;
  target_id: string;
  violation_category: ViolationCategory;
  description?: string | null;
  status: string;
  created_at: string;
}

export interface ModerationAction {
  action_id: string;
  community_id: string;
  actor_user_id: string;
  target_type: ReportTargetType;
  target_id: string;
  action_type: ModerationActionType;
  reason: string;
  report_id?: string | null;
  created_at: string;
}

export const communityApi = {
  // ── Discovery & Community CRUD ─────────────────────────────────────
  discoverCommunities: (params?: { category?: string; search?: string; limit?: number; offset?: number }) =>
    apiClient.get<{ items: Community[]; total: number }>('/community/discover', { params }),

  getHomeFeed: (params?: { limit?: number; offset?: number }) =>
    apiClient.get<{ items: CommunityPost[]; total: number }>('/community/feed/home', { params }),

  getMyOwnedCommunity: () =>
    apiClient.get<Community | null>('/community/my/owned'),

  getCommunity: (idOrSlug: string) =>
    apiClient.get<Community>(`/community/${idOrSlug}`),

  createCommunity: (data: {
    name: string;
    slug?: string;
    description?: string;
    category?: string;
    language?: string;
    timezone?: string;
    access_mode?: CommunityAccessMode;
    rules?: CommunityRule[];
    avatar_key?: string;
    cover_key?: string;
  }) => apiClient.post<Community>('/community', data),

  updateCommunity: (
    communityId: string,
    data: {
      name?: string;
      description?: string;
      category?: string;
      access_mode?: CommunityAccessMode;
      rules?: CommunityRule[];
      avatar_key?: string;
      cover_key?: string;
    },
  ) => apiClient.patch<Community>(`/community/${communityId}`, data),

  pauseCommunity: (communityId: string) =>
    apiClient.post<Community>(`/community/${communityId}/pause`),

  resumeCommunity: (communityId: string) =>
    apiClient.post<Community>(`/community/${communityId}/resume`),

  archiveCommunity: (communityId: string) =>
    apiClient.delete<Community>(`/community/${communityId}`),

  // ── Memberships ────────────────────────────────────────────────────
  getMyMemberships: () =>
    apiClient.get<Array<{
      membership_id: string;
      role: MembershipRole;
      membership_status: MembershipStatus;
      activated_at: string;
      community_id: string;
      name: string;
      slug: string;
      description?: string;
      category: string;
      community_status: string;
      avatar_key?: string;
      cover_key?: string;
      member_count: number;
      post_count: number;
      provider_first_name?: string;
      provider_last_name?: string;
      provider_title?: string;
    }>>('/community/my/memberships'),

  joinCommunity: (communityId: string, data?: { invite_code?: string }) =>
    apiClient.post<CommunityMembership>(`/community/${communityId}/join`, data ?? {}),

  leaveCommunity: (communityId: string) =>
    apiClient.post<CommunityMembership>(`/community/${communityId}/leave`),

  listMembers: (
    communityId: string,
    params?: { role?: string; status?: string; limit?: number; offset?: number },
  ) => apiClient.get<{ items: CommunityMembership[]; total: number }>(`/community/${communityId}/members`, { params }),

  reviewMembershipRequest: (
    communityId: string,
    targetUserId: string,
    data: { decision: 'APPROVE' | 'REJECT'; reason?: string },
  ) => apiClient.post<CommunityMembership>(`/community/${communityId}/members/${targetUserId}/review`, data),

  updateMemberRole: (
    communityId: string,
    targetUserId: string,
    data: { role: MembershipRole },
  ) => apiClient.patch<CommunityMembership>(`/community/${communityId}/members/${targetUserId}/role`, data),

  createInvitation: (
    communityId: string,
    data: { invitee_user_id?: string; expires_in_days?: number },
  ) => apiClient.post<{ invitation_id: string; invite_code: string; expires_at: string }>(`/community/${communityId}/invitations`, data),

  // ── Provider Follow ────────────────────────────────────────────────
  followProvider: (providerUserId: string) =>
    apiClient.post<{ success: boolean; follow_id: string }>(`/community/follow/${providerUserId}`),

  unfollowProvider: (providerUserId: string) =>
    apiClient.delete<{ success: boolean }>(`/community/follow/${providerUserId}`),

  getMyFollows: () =>
    apiClient.get<ProviderFollow[]>('/community/my/follows'),

  // ── Posts ──────────────────────────────────────────────────────────
  listCommunityPosts: (
    communityId: string,
    params?: { post_type?: string; limit?: number; offset?: number },
  ) => apiClient.get<{ items: CommunityPost[]; total: number }>(`/community/${communityId}/posts`, { params }),

  createPost: (
    communityId: string,
    data: {
      post_type?: PostType;
      title?: string;
      body: string;
      media_keys?: string[];
      status?: PostStatus;
    },
  ) => apiClient.post<CommunityPost>(`/community/${communityId}/posts`, data),

  getPost: (postId: string) =>
    apiClient.get<CommunityPost>(`/community/posts/${postId}`),

  updatePost: (
    postId: string,
    data: {
      title?: string;
      body?: string;
      media_keys?: string[];
      edit_summary?: string;
    },
  ) => apiClient.patch<CommunityPost>(`/community/posts/${postId}`, data),

  pinPost: (postId: string, data: { pinned: boolean }) =>
    apiClient.post<CommunityPost>(`/community/posts/${postId}/pin`, data),

  lockComments: (postId: string, data: { locked: boolean }) =>
    apiClient.post<CommunityPost>(`/community/posts/${postId}/lock-comments`, data),

  // ── Comments ───────────────────────────────────────────────────────
  listComments: (
    postId: string,
    params?: { limit?: number; offset?: number },
  ) => apiClient.get<{ items: CommunityComment[]; total: number }>(`/community/posts/${postId}/comments`, { params }),

  createComment: (
    postId: string,
    data: { parent_comment_id?: string; body: string },
  ) => apiClient.post<CommunityComment>(`/community/posts/${postId}/comments`, data),

  updateComment: (
    commentId: string,
    data: { body: string },
  ) => apiClient.patch<CommunityComment>(`/community/comments/${commentId}`, data),

  deleteComment: (commentId: string) =>
    apiClient.delete<CommunityComment>(`/community/comments/${commentId}`),

  // ── Reports & Moderation ───────────────────────────────────────────
  submitReport: (
    communityId: string,
    data: {
      target_type: ReportTargetType;
      target_id: string;
      violation_category: ViolationCategory;
      description?: string;
    },
  ) => apiClient.post<CommunityReport>(`/community/${communityId}/reports`, data),

  listCommunityReports: (
    communityId: string,
    params?: { status?: string; limit?: number; offset?: number },
  ) => apiClient.get<{ items: CommunityReport[]; total: number }>(`/community/${communityId}/reports`, { params }),

  resolveReport: (
    reportId: string,
    data: { status: 'ACTIONED' | 'REJECTED' | 'CLOSED'; resolution_reason?: string },
  ) => apiClient.post<CommunityReport>(`/community/reports/${reportId}/resolve`, data),

  executeModerationAction: (
    communityId: string,
    data: {
      target_type: ReportTargetType;
      target_id: string;
      action_type: ModerationActionType;
      reason: string;
      report_id?: string;
      expires_at?: string;
    },
  ) => apiClient.post<ModerationAction>(`/community/${communityId}/moderation/actions`, data),

  submitAppeal: (
    actionId: string,
    data: { reason: string },
  ) => apiClient.post<{ appeal_id: string; status: string }>(`/community/moderation/actions/${actionId}/appeal`, data),

  // ── Notification Preferences ───────────────────────────────────────
  getNotificationPreferences: (communityId: string) =>
    apiClient.get<CommunityNotificationPreferences>(`/community/${communityId}/notifications/preferences`),

  updateNotificationPreferences: (
    communityId: string,
    data: Partial<CommunityNotificationPreferences>,
  ) => apiClient.patch<CommunityNotificationPreferences>(`/community/${communityId}/notifications/preferences`, data),
};
