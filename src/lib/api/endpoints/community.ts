import { apiClient } from '../client';

export type CommunityAccessMode = 'PUBLIC' | 'APPROVAL_REQUIRED' | 'INVITE_ONLY';
export type CommunityStatus = 'DRAFT' | 'PENDING_REVIEW' | 'ACTIVE' | 'PAUSED' | 'SUSPENDED' | 'ARCHIVED';
export type MembershipRole = 'OWNER' | 'MODERATOR' | 'MEMBER';
export type MembershipStatus = 'INVITED' | 'PENDING_APPROVAL' | 'ACTIVE' | 'LEFT' | 'REMOVED' | 'BANNED' | 'EXPIRED';
export type PostType =
  | 'ARTICLE'
  | 'POST'
  | 'IMAGE'
  | 'POLL'
  | 'ANNOUNCEMENT'
  | 'EDUCATIONAL_POST'
  | 'COMMUNITY_QA'
  | 'MEMBER_DISCUSSION';
export type PostStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'HIDDEN' | 'REMOVED' | 'ARCHIVED';
export type CommentStatus = 'PUBLISHED' | 'HIDDEN' | 'REMOVED';
export type EmojiReactionType = 'CLAP' | 'INSIGHT' | 'HEART';
export type ScientificReviewStatus = 'NOT_REVIEWED' | 'IN_PROGRESS' | 'COMPLETED' | 'REVISED_PENDING_REVIEW';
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

export interface PollOptionItem {
  id: string;
  text: string;
  votes_count: number;
}

export interface PollData {
  question: string;
  options: PollOptionItem[];
  ends_at?: string;
  is_closed?: boolean;
  total_votes?: number;
  my_voted_option_id?: string | null;
}

export interface ScientificReviewInfo {
  reviewer_user_id?: string;
  reviewer_name?: string;
  reviewer_specialty?: string;
  reviewed_at?: string;
  revision?: number;
  status?: ScientificReviewStatus;
  scope?: string;
  is_public_attributed?: boolean;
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
  summary?: string | null;
  body: string;
  featured_image_url?: string | null;
  specialty?: string | null;
  topics?: string[];
  reading_time_minutes?: number;
  status: PostStatus;
  is_pinned: boolean;
  is_comments_locked: boolean;
  comments_count: number;
  views_count: number;
  likes_count: number;
  reaction_clap_count: number;
  reaction_insight_count: number;
  reaction_heart_count: number;
  bookmarks_count: number;
  shares_count: number;
  has_liked?: boolean;
  my_reaction?: EmojiReactionType | null;
  has_bookmarked?: boolean;
  poll_data?: PollData | null;
  scientific_review?: ScientificReviewInfo | null;
  blocks_data?: any[] | null;
  references_data?: any[] | null;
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
  author_avatar_url?: string | null;
  is_following_author?: boolean;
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
  // ── Discovery & Feed ───────────────────────────────────────────────
  discoverCommunities: (params?: { category?: string; search?: string; limit?: number; offset?: number }) =>
    apiClient.get<{ items: Community[]; total: number }>('/community/discover', { params }),

  getHomeFeed: (params?: { tab?: 'for_you' | 'following' | 'knowledge_hub'; limit?: number; offset?: number }) =>
    apiClient.get<{ items: CommunityPost[]; total: number }>('/community/feed/home', { params }),

  getKnowledgeHub: (params?: { specialty?: string; topic?: string; limit?: number; offset?: number }) =>
    apiClient.get<{ items: CommunityPost[]; total: number }>('/community/feed/knowledge-hub', { params }),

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
    params?: { role?: string; limit?: number; offset?: number },
  ) => apiClient.get<CommunityMembership[]>(`/community/${communityId}/members`, { params }),

  reviewMembershipRequest: (
    communityId: string,
    membershipId: string,
    data: { decision: 'APPROVE' | 'REJECT' },
  ) => apiClient.post<CommunityMembership>(`/community/${communityId}/members/${membershipId}/review`, data),

  createInvitation: (
    communityId: string,
    data?: { expires_in_days?: number },
  ) => apiClient.post<{ invitation_code: string; expires_at: string }>(`/community/${communityId}/invitations`, data ?? {}),

  // ── Provider Follow ────────────────────────────────────────────────
  followProvider: (providerUserId: string) =>
    apiClient.post<{ success: boolean; follow_id: string }>(`/community/follow/${providerUserId}`),

  unfollowProvider: (providerUserId: string) =>
    apiClient.delete<{ success: boolean }>(`/community/follow/${providerUserId}`),

  getMyFollows: () =>
    apiClient.get<ProviderFollow[]>('/community/my/follows'),

  // ── Posts & Publishing ─────────────────────────────────────────────
  listCommunityPosts: (
    communityId: string,
    params?: { post_type?: string; limit?: number; offset?: number },
  ) => apiClient.get<{ items: CommunityPost[]; total: number }>(`/community/${communityId}/posts`, { params }),

  createPost: (
    communityId: string,
    data: {
      post_type?: PostType;
      title?: string;
      summary?: string;
      body: string;
      featured_image_url?: string;
      specialty?: string;
      topics?: string[];
      poll_data?: PollData;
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
      summary?: string;
      body?: string;
      featured_image_url?: string;
      specialty?: string;
      topics?: string[];
      media_keys?: string[];
    },
  ) => apiClient.patch<CommunityPost>(`/community/posts/${postId}`, data),

  pinPost: (postId: string, data: { pinned: boolean }) =>
    apiClient.post<CommunityPost>(`/community/posts/${postId}/pin`, data),

  lockComments: (postId: string, data: { locked: boolean }) =>
    apiClient.post<any>(`/community/posts/${postId}/lock-comments`, data),

  createComment: (postId: string, data: { body: string; parent_comment_id?: string }) =>
    apiClient.post<any>(`/community/posts/${postId}/comments`, data),

  listComments: (postId: string, params?: { limit?: number; offset?: number }) =>
    apiClient.get<{ items: any[]; total: number }>(`/community/posts/${postId}/comments`, { params }),

  executeModerationAction: (
    communityId: string,
    data: {
      target_type: ReportTargetType;
      target_id: string;
      action_type: ModerationActionType;
      reason: string;
      duration_days?: number;
    },
  ) => apiClient.post<any>(`/community/${communityId}/moderation/actions`, data),

  submitAppeal: (actionId: string, data: { statement: string }) =>
    apiClient.post<any>(`/community/moderation/actions/${actionId}/appeal`, data),

  // ── Interactions (Like, Reactions, Bookmark, Poll Vote, Share) ──────
  likePost: (postId: string) =>
    apiClient.post<{ success: boolean; likes_count: number }>(`/community/posts/${postId}/like`),

  unlikePost: (postId: string) =>
    apiClient.delete<{ success: boolean; likes_count: number }>(`/community/posts/${postId}/like`),

  reactPost: (postId: string, data: { reaction: EmojiReactionType }) =>
    apiClient.post<{ success: boolean; reaction: EmojiReactionType }>(`/community/posts/${postId}/react`, data),

  removeReaction: (postId: string) =>
    apiClient.delete<{ success: boolean }>(`/community/posts/${postId}/react`),

  bookmarkPost: (postId: string) =>
    apiClient.post<{ success: boolean; has_bookmarked: boolean }>(`/community/posts/${postId}/bookmark`),

  unbookmarkPost: (postId: string) =>
    apiClient.delete<{ success: boolean; has_bookmarked: boolean }>(`/community/posts/${postId}/bookmark`),

  votePoll: (postId: string, data: { option_id: string }) =>
    apiClient.post<{ success: boolean; poll_data: PollData }>(`/community/posts/${postId}/poll/vote`, data),

  sharePost: (postId: string) =>
    apiClient.post<{ success: boolean; shares_count: number }>(`/community/posts/${postId}/share`),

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

  // ── Notification Preferences ───────────────────────────────────────
  getNotificationPreferences: (communityId: string) =>
    apiClient.get<CommunityNotificationPreferences>(`/community/${communityId}/notifications/preferences`),

  updateNotificationPreferences: (
    communityId: string,
    data: Partial<CommunityNotificationPreferences>,
  ) => apiClient.patch<CommunityNotificationPreferences>(`/community/${communityId}/notifications/preferences`, data),

  // ── Community Feed V1 (For You, Following, Latest, Hashtags, Onboarding) ───
  getForYouFeed: (params?: { limit?: number; cursor?: string }) =>
    apiClient.get<any>('/community/feed/for-you', { params }),

  getFollowingFeed: (params?: { limit?: number; cursor?: string }) =>
    apiClient.get<any>('/community/feed/following', { params }),

  getLatestFeed: (params?: { limit?: number; cursor?: string }) =>
    apiClient.get<any>('/community/feed/latest', { params }),

  getOnboardingData: () =>
    apiClient.get<any>('/community/feed/onboarding'),

  completeOnboarding: (data: {
    selected_hashtag_ids?: string[];
    followed_publisher_ids?: string[];
    preferred_content_types?: string[];
  }) => apiClient.post<any>('/community/feed/onboarding/complete', data),

  skipOnboarding: () =>
    apiClient.post<any>('/community/feed/onboarding/skip'),

  getFeedPreferences: () =>
    apiClient.get<any>('/community/feed/preferences'),

  updateFeedPreferences: (data: {
    personalization_enabled?: boolean;
    preferred_content_types?: string[];
  }) => apiClient.patch<any>('/community/feed/preferences', data),

  resetFeedPreferences: () =>
    apiClient.post<any>('/community/feed/preferences/reset'),

  listHashtags: (params?: { search?: string; featured_only?: boolean; limit?: number }) =>
    apiClient.get<any[]>('/community/hashtags', { params }),

  getHashtagDetail: (slug: string) =>
    apiClient.get<any>(`/community/hashtags/${slug}`),

  getHashtagFeed: (slug: string, params?: { limit?: number }) =>
    apiClient.get<any>(`/community/hashtags/${slug}/feed`, { params }),

  followHashtag: (hashtagId: string) =>
    apiClient.post<{ followed: boolean }>(`/community/hashtags/${hashtagId}/follow`),

  unfollowHashtag: (hashtagId: string) =>
    apiClient.delete<{ unfollowed: boolean }>(`/community/hashtags/${hashtagId}/follow`),

  followPublisher: (publisherUserId: string) =>
    apiClient.post<{ followed: boolean }>(`/community/publishers/${publisherUserId}/follow`),

  unfollowPublisher: (publisherUserId: string) =>
    apiClient.delete<{ unfollowed: boolean }>(`/community/publishers/${publisherUserId}/follow`),

  requestPublisherPermission: (notes?: string) =>
    apiClient.post<any>('/community/publishers/request', { notes }),

  getMyPublisherStatus: () =>
    apiClient.get<any>('/community/publishers/status'),

  hideContent: (postId: string, reason?: string) =>
    apiClient.post<{ recorded: boolean }>(`/community/content/${postId}/hide`, { reason }),

  notInterested: (postId: string, reason?: string) =>
    apiClient.post<{ recorded: boolean }>(`/community/content/${postId}/not-interested`, { reason }),
};
