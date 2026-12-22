import { apiClient } from '../client';

export type CommunityAccessMode = 'PUBLIC' | 'APPROVAL_REQUIRED' | 'INVITE_ONLY';
export type CommunityStatus = 'DRAFT' | 'PENDING_REVIEW' | 'ACTIVE' | 'PAUSED' | 'SUSPENDED' | 'ARCHIVED';
export type MembershipRole = 'OWNER' | 'MODERATOR' | 'MEMBER';
export type MembershipStatus = 'INVITED' | 'PENDING_APPROVAL' | 'ACTIVE' | 'LEFT' | 'REMOVED' | 'BANNED' | 'EXPIRED';

export type PostType =
  | 'ARTICLE'
  | 'EDUCATIONAL_POST'
  | 'COMMUNITY_QA'
  | 'MEMBER_DISCUSSION'
  | 'PERSONAL_EXPERIENCE'
  | 'OFFICIAL_ANNOUNCEMENT'
  | 'POLL'
  | 'PROFESSIONAL_RESPONSE'
  | 'POST'
  | 'IMAGE'
  | 'ANNOUNCEMENT';

export type PostStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'HIDDEN' | 'REMOVED' | 'ARCHIVED';
export type CommentStatus = 'PUBLISHED' | 'HIDDEN' | 'REMOVED';
export type EmojiReactionType = 'CLAP' | 'INSIGHT' | 'HEART';
export type ScientificReviewStatus = 'NOT_REVIEWED' | 'IN_PROGRESS' | 'COMPLETED' | 'REVISED_PENDING_REVIEW' | 'REJECTED';
export type ScientificReviewDecision = 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED';

export type EvidenceType =
  | 'SYSTEMATIC_REVIEW'
  | 'META_ANALYSIS'
  | 'RCT'
  | 'COHORT_STUDY'
  | 'CASE_CONTROL'
  | 'CASE_SERIES'
  | 'EXPERT_OPINION'
  | 'CLINICAL_GUIDELINE'
  | 'TEXTBOOK'
  | 'GENERAL_REFERENCE'
  | 'OBSERVATIONAL_STUDY'
  | 'REVIEW_ARTICLE'
  | 'OFFICIAL_HEALTH_ORG'
  | 'OTHER';

export type ReferenceValidationStatus =
  | 'UNVERIFIED'
  | 'FORMAT_VALID'
  | 'RESOLVED'
  | 'METADATA_MISMATCH'
  | 'RETRACTED'
  | 'UNAVAILABLE'
  | 'MANUAL_REVIEW_REQUIRED';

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

export type AppealStatus = 'SUBMITTED' | 'UNDER_REVIEW' | 'ACCEPTED' | 'REJECTED';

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
  review_id?: string;
  reviewer_user_id?: string;
  reviewer_name?: string;
  reviewer_specialty?: string;
  reviewer_credentials?: string;
  reviewed_at?: string;
  revision_number?: number;
  decision?: ScientificReviewDecision;
  status?: ScientificReviewStatus;
  review_scope?: string;
  review_notes?: string;
  is_public_attributed?: boolean;
  conflict_of_interest_declared?: boolean;
}

export type TopicStatus = 'DRAFT' | 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
export type TopicSafetyLevel = 'GENERAL' | 'SENSITIVE' | 'RESTRICTED';
export type UserTopicPreferenceType = 'FOLLOW' | 'INTERESTED' | 'NOT_INTERESTED' | 'MUTED';

export interface TopicItem {
  topic_id: string;
  code?: string;
  level?: string;
  ui_group_key?: string;
  dimension_type?: string;
  parent_id?: string | null;
  name: string;
  name_en?: string;
  english_name?: string;
  slug: string;
  description?: string;
  short_description?: string;
  icon?: string;
  image?: string;
  cover_image?: string;
  aliases?: string[];
  status: TopicStatus;
  is_featured: boolean;
  show_in_onboarding: boolean;
  show_in_explore: boolean;
  is_service_linkable?: boolean;
  is_content_taggable?: boolean;
  is_commercial_prohibited?: boolean;
  display_order: number;
  safety_level: TopicSafetyLevel;
  subtopics_count: number;
  posts_count: number;
  followers_count: number;
  children?: TopicItem[];
}

export interface UserInterestsSummary {
  user_id: string;
  onboarding_completed: boolean;
  onboarding_skipped: boolean;
  followed_topics: TopicItem[];
  interested_topics: TopicItem[];
  not_interested_topics: TopicItem[];
  muted_topics: TopicItem[];
  total_explicit_interests: number;
  updated_at: string;
}

export interface DiscoveryFeedResponse {
  items: Array<{
    post_id: string;
    title: string;
    post_type: PostType;
    author_user_id: string;
    author_name?: string;
    author_is_verified?: boolean;
    primary_topic?: TopicItem;
    topics: TopicItem[];
    hashtags: string[];
    published_at: string;
    score: number;
    explanation: {
      reason_code: string;
      description: string;
    };
    is_sponsored: boolean;
    scientific_review_approved: boolean;
  }>;
  total: number;
  recommended_topics: TopicItem[];
  next_cursor?: string;
}

export interface SponsoredCreative {
  campaign_id: string;
  creative_id: string;
  campaign_name: string;
  sponsor_name: string;
  sponsor_logo_url?: string;
  creative_title: string;
  creative_body: string;
  media_url?: string;
  media_type: 'IMAGE' | 'VIDEO' | 'CAROUSEL' | 'BANNER';
  cta_label: string;
  cta_destination_url: string;
  disclosure_label: string;
  matched_topics: string[];
}

export interface ScientificReferenceItem {
  id: string;
  citationIndex: number;
  title: string;
  authors?: string[];
  journal?: string;
  year?: number;
  doi?: string;
  pmid?: string;
  url?: string;
  evidenceType: EvidenceType;
  validationStatus: ReferenceValidationStatus;
  isRetracted?: boolean;
  isValid: boolean;
  validationWarnings?: string[];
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
  references_data?: ScientificReferenceItem[] | null;
  media_keys: string[];
  is_sponsored?: boolean;
  sponsor_name?: string | null;
  conflict_of_interest_declaration?: string | null;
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
  author_is_verified?: boolean;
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

export type PollOption = PollOptionItem;

export interface CommunityMembership {
  membership_id: string;
  community_id: string;
  user_id: string;
  role: MembershipRole;
  status: MembershipStatus;
  joined_at: string;
  first_name?: string;
  last_name?: string;
  title?: string;
  user?: {
    first_name?: string;
    last_name?: string;
    avatar_url?: string;
  };
}

export interface CommunityNotificationPreferences {
  community_id?: string;
  posts_enabled?: boolean;
  comments_enabled?: boolean;
  announcements_enabled?: boolean;
  educational_enabled?: boolean;
  digest_frequency?: 'NONE' | 'DAILY' | 'WEEKLY';
}

export interface CommunityReport {
  report_id: string;
  community_id: string;
  reporter_user_id: string;
  target_type: ReportTargetType;
  target_id: string;
  category?: ViolationCategory;
  violation_category?: ViolationCategory;
  details?: string;
  description?: string;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';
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
  created_at: string;
}

export interface ProviderFollow {
  follow_id: string;
  provider_user_id: string;
  follower_user_id: string;
  created_at: string;
  community_id?: string;
  title?: string;
  first_name?: string;
  last_name?: string;
  specialty?: string;
  provider?: {
    first_name?: string;
    last_name?: string;
    title_prefix?: string;
    specialty?: string;
  };
}

export interface UniversalSearchFacets {
  total: number;
  posts: number;
  articles?: number;
  questions?: number;
  experiences?: number;
  expert_answers?: number;
  polls?: number;
  doctors: number;
  allied_health?: number;
  communities: number;
  topics: number;
  hashtags: number;
  services?: number;
  medication_guides?: number;
}

export interface UnifiedEntityItem {
  id: string;
  entityType:
    | 'article'
    | 'post'
    | 'question'
    | 'expert_answer'
    | 'patient_experience'
    | 'poll'
    | 'doctor'
    | 'allied_health'
    | 'community'
    | 'topic'
    | 'hashtag'
    | 'service'
    | 'medication_guide';
  title: string;
  snippet?: string;
  body?: string;
  author?: {
    name: string;
    avatar_url?: string | null;
    role?: string;
    is_verified_doctor?: boolean;
    medical_license_number?: string;
    specialty_title?: string;
    headline?: string;
  };
  metrics?: {
    views?: number;
    likes_count?: number;
    comments_count?: number;
    votes_count?: number;
    scientific_score?: number;
    rating?: number;
    member_count?: number;
    post_count?: number;
  };
  specialties?: string[];
  topics?: string[];
  matched_fields?: string[];
  scientific_review_attributed?: boolean;
  is_current_version_peer_reviewed?: boolean;
  published_at?: string;
  score?: number;
}

export interface UniversalSearchResponse {
  query: string;
  normalized_query: string;
  intent?: {
    intent: string;
    intent_label_fa: string;
    confidence: number;
    suggested_tab?:
      | 'all'
      | 'posts'
      | 'articles'
      | 'questions'
      | 'experiences'
      | 'doctors'
      | 'allied_health'
      | 'communities'
      | 'topics'
      | 'services';
    is_disambiguation_required?: boolean;
    alternative_intents?: Array<{ intent: string; label_fa: string; confidence: number }>;
    clinical_safety_notice?: string;
  };
  facets: UniversalSearchFacets;
  results?: UnifiedEntityItem[];
  posts: Array<{
    post_id: string;
    title: string;
    summary: string;
    body: string;
    author_user_id: string;
    author_name: string;
    author_specialty?: string;
    author_is_verified?: boolean;
    author_avatar_url?: string | null;
    published_at: string;
    topics: string[];
    likes_count: number;
    comments_count: number;
    scientific_review_attributed: boolean;
    is_current_version_peer_reviewed: boolean;
    post_type: string;
    matched_fields?: string[];
    score?: number;
  }>;
  articles?: UnifiedEntityItem[];
  questions?: UnifiedEntityItem[];
  experiences?: UnifiedEntityItem[];
  expert_answers?: UnifiedEntityItem[];
  polls?: UnifiedEntityItem[];
  doctors: Array<{
    id: string;
    display_name: string;
    headline?: string;
    specialties: string[];
    license_number?: string;
    avatar_url?: string | null;
    rating?: number;
    about?: string;
    followers_count: number;
    consultation_available: boolean;
    score?: number;
  }>;
  allied_health?: UnifiedEntityItem[];
  communities: Array<{
    community_id: string;
    name: string;
    slug: string;
    description: string;
    category_name: string;
    avatar_url?: string | null;
    member_count: number;
    post_count: number;
    score?: number;
  }>;
  topics: Array<{
    topic_id: string;
    code: string;
    slug: string;
    name_fa: string;
    name_en?: string;
    domain_code?: string;
    post_count: number;
    score?: number;
  }>;
  hashtags: Array<{
    hashtag_id: string;
    slug: string;
    display_name: string;
    posts_count: number;
  }>;
  services?: UnifiedEntityItem[];
  medication_guides?: UnifiedEntityItem[];
  related_clinical_topics?: Array<{
    concept: string;
    relation_type: string;
    label_fa: string;
    domain_code?: string;
  }>;
  semantic_clusters?: Array<{
    cluster_id: string;
    title_fa: string;
    description_fa: string;
    differential_topics: string[];
    suggested_specialties?: string[];
    suggested_labs?: string[];
    semantic_similarity_score: number;
  }>;
  is_fallback_discovery?: boolean;
  discovery_recommendations?: UnifiedEntityItem[];
  suggested_queries?: string[];
  did_you_mean?: string | null;
  latency_ms?: number;
  safety_disclaimer?: string;
}

export const communityApi = {
  // ── Discovery & Feed ───────────────────────────────────────────────
  discoverCommunities: (params?: { category?: string; search?: string; limit?: number; offset?: number }) =>
    apiClient.get<{ items: Community[]; total: number }>('/community/discover', { params }),

  getHomeFeed: (params?: { tab?: 'for_you' | 'following' | 'knowledge_hub'; limit?: number; offset?: number }) =>
    apiClient.get<{ items: CommunityPost[]; total: number }>('/community/feed/home', { params }),

  getForYouFeed: (params?: { limit?: number; cursor?: string }) =>
    apiClient.get<{ items: CommunityPost[]; next_cursor: string | null; has_more: boolean }>('/community/feed/for-you', { params }),

  getFollowingFeed: (params?: { limit?: number; cursor?: string }) =>
    apiClient.get<{ items: CommunityPost[]; next_cursor: string | null; has_more: boolean }>('/community/feed/following', { params }),

  getLatestFeed: (params?: { limit?: number; cursor?: string }) =>
    apiClient.get<{ items: CommunityPost[]; next_cursor: string | null; has_more: boolean }>('/community/feed/latest', { params }),

  getKnowledgeHub: (params?: { specialty?: string; topic?: string; limit?: number; offset?: number }) =>
    apiClient.get<{ items: CommunityPost[]; total: number }>('/community/feed/knowledge-hub', { params }),

  getCommunity: (slugOrId: string) =>
    apiClient.get<Community>(`/community/${slugOrId}`),

  createCommunity: (data: { name: string; category: string; description?: string; access_mode?: CommunityAccessMode }) =>
    apiClient.post<Community>('/community', data),

  updateCommunity: (communityId: string, data: Partial<Community>) =>
    apiClient.patch<Community>(`/community/${communityId}`, data),

  pauseCommunity: (communityId: string) =>
    apiClient.post(`/community/${communityId}/pause`),

  resumeCommunity: (communityId: string) =>
    apiClient.post(`/community/${communityId}/resume`),

  archiveCommunity: (communityId: string) =>
    apiClient.delete(`/community/${communityId}`),

  // ── Onboarding & Feed Preferences ──────────────────────────────────
  getOnboardingData: () =>
    apiClient.get('/community/feed/onboarding'),

  completeOnboarding: (data: { selected_hashtag_ids: string[]; followed_publisher_ids: string[] }) =>
    apiClient.post('/community/feed/onboarding/complete', data),

  skipOnboarding: () =>
    apiClient.post('/community/feed/onboarding/skip'),

  getFeedPreferences: () =>
    apiClient.get('/community/feed/preferences'),

  updateFeedPreferences: (data: { personalization_enabled?: boolean; preferred_content_types?: string[] }) =>
    apiClient.patch('/community/feed/preferences', data),

  resetFeedPreferences: () =>
    apiClient.post('/community/feed/preferences/reset'),

  // ── Hashtags & Publishers ──────────────────────────────────────────
  listHashtags: (params?: { featured_only?: boolean; search?: string; limit?: number }) =>
    apiClient.get('/community/hashtags', { params }),

  getHashtagDetail: (slug: string) =>
    apiClient.get(`/community/hashtags/${slug}`),

  getHashtagFeed: (slug: string, params?: { limit?: number; cursor?: string }) =>
    apiClient.get(`/community/hashtags/${slug}/feed`, { params }),

  followHashtag: (hashtagId: string) =>
    apiClient.post(`/community/hashtags/${hashtagId}/follow`),

  unfollowHashtag: (hashtagId: string) =>
    apiClient.delete(`/community/hashtags/${hashtagId}/follow`),

  followPublisher: (publisherId: string) =>
    apiClient.post(`/community/publishers/${publisherId}/follow`),

  unfollowPublisher: (publisherId: string) =>
    apiClient.delete(`/community/publishers/${publisherId}/follow`),

  getFollowedPublishers: () =>
    apiClient.get<{ followed_publisher_ids: string[] }>(`/community/publishers/following`),

  // ── Memberships & Follows ──────────────────────────────────────────
  getMyMemberships: () =>
    apiClient.get<any[]>('/community/my/memberships'),

  joinCommunity: (communityId: string, data?: { invite_code?: string }) =>
    apiClient.post(`/community/${communityId}/join`, data),

  leaveCommunity: (communityId: string) =>
    apiClient.post(`/community/${communityId}/leave`),

  followProvider: (providerUserId: string) =>
    apiClient.post(`/community/follow/${providerUserId}`),

  unfollowProvider: (providerUserId: string) =>
    apiClient.delete(`/community/follow/${providerUserId}`),

  getMyFollows: () =>
    apiClient.get<{ items: ProviderFollow[] }>('/community/my/follows'),

  // ── Posts & Interactions ───────────────────────────────────────────
  createPost: (communityId: string, data: {
    title?: string;
    summary?: string;
    body: string;
    post_type?: PostType;
    specialty?: string;
    topics?: string[];
    featured_image_url?: string;
    poll_data?: any;
    references?: any[];
    is_sponsored?: boolean;
    sponsor_name?: string;
    conflict_of_interest_declaration?: string;
  }) => apiClient.post<CommunityPost>(`/community/${communityId}/posts`, data),

  getPost: (postId: string) =>
    apiClient.get<CommunityPost>(`/community/posts/${postId}`),

  updatePost: (postId: string, data: any) =>
    apiClient.patch<CommunityPost>(`/community/posts/${postId}`, data),

  deletePost: (postId: string) =>
    apiClient.delete(`/community/posts/${postId}`),

  sharePost: (postId: string) =>
    apiClient.post(`/community/posts/${postId}/share`),

  likePost: (postId: string) =>
    apiClient.post<{ success: boolean; likes_count: number }>(`/community/posts/${postId}/like`),

  unlikePost: (postId: string) =>
    apiClient.delete<{ success: boolean; likes_count: number }>(`/community/posts/${postId}/like`),

  reactPost: (postId: string, reactionOrData: EmojiReactionType | { reaction: EmojiReactionType }) => {
    const reaction = typeof reactionOrData === 'object' ? reactionOrData.reaction : reactionOrData;
    return apiClient.post<{ success: boolean; reaction: EmojiReactionType; count: number }>(`/community/posts/${postId}/react`, { reaction });
  },

  removeReaction: (postId: string) =>
    apiClient.delete<{ success: boolean }>(`/community/posts/${postId}/react`),

  bookmarkPost: (postId: string) =>
    apiClient.post<{ success: boolean; bookmarks_count: number }>(`/community/posts/${postId}/bookmark`),

  unbookmarkPost: (postId: string) =>
    apiClient.delete<{ success: boolean; bookmarks_count: number }>(`/community/posts/${postId}/bookmark`),

  listCommunityPosts: (communityId: string, params?: { limit?: number; offset?: number; post_type?: string; [key: string]: any }) =>
    apiClient.get<{ items: CommunityPost[]; total: number }>(`/community/${communityId}/posts`, { params }),

  listMembers: (communityId: string, params?: { limit?: number; offset?: number; role?: string; [key: string]: any }) =>
    apiClient.get<{ items: CommunityMembership[]; total: number }>(`/community/${communityId}/members`, { params }),

  reviewMembershipRequest: (communityId: string, memberUserId: string, decisionOrData: 'APPROVE' | 'REJECT' | { decision: string }) => {
    const decision = typeof decisionOrData === 'object' ? decisionOrData.decision : decisionOrData;
    return apiClient.post(`/community/${communityId}/members/${memberUserId}/review`, { decision });
  },

  createInvitation: (communityId: string, data: { invitee_user_id?: string; expires_in_days?: number; [key: string]: any }) =>
    apiClient.post(`/community/${communityId}/invitations`, data),

  getMyFollows: () =>
    apiClient.get<{ items: ProviderFollow[] }>('/community/my/follows'),

  createComment: (postId: string, data: { body: string; parent_comment_id?: string }) =>
    apiClient.post<CommunityComment>(`/community/posts/${postId}/comments`, data),

  listComments: (postId: string, params?: { limit?: number; offset?: number }) =>
    apiClient.get<{ items: CommunityComment[]; total: number }>(`/community/posts/${postId}/comments`, { params }),

  pinPost: (postId: string, isPinnedOrData: boolean | { pinned: boolean }) => {
    const payload = typeof isPinnedOrData === 'object' ? isPinnedOrData : { is_pinned: isPinnedOrData };
    return apiClient.post(`/community/posts/${postId}/pin`, payload);
  },

  lockComments: (postId: string, areLockedOrData: boolean | { locked: boolean }) => {
    const payload = typeof areLockedOrData === 'object' ? areLockedOrData : { are_comments_locked: areLockedOrData };
    return apiClient.post(`/community/posts/${postId}/lock-comments`, payload);
  },

  // ── Reports & User Controls ────────────────────────────────────────
  submitReport: (communityId: string, data: {
    target_type: ReportTargetType;
    target_id: string;
    violation_category?: ViolationCategory;
    category?: ViolationCategory;
    description?: string;
    details?: string;
  }) => apiClient.post(`/community/${communityId}/reports`, data),

  executeModerationAction: (communityId: string, data: { target_type: ReportTargetType; target_id: string; action_type: ModerationActionType; reason: string }) =>
    apiClient.post(`/community/${communityId}/moderation/actions`, data),

  submitAppeal: (actionId: string, data: { reason: string }) =>
    apiClient.post(`/community/moderation/actions/${actionId}/appeal`, data),

  hideAuthor: (authorUserId: string, reason?: string) =>
    apiClient.post('/community/user/hide-author', { author_user_id: authorUserId, reason }),

  markNotInterested: (postId: string, reason?: string) =>
    apiClient.post('/community/user/not-interested', { post_id: postId, reason }),

  getNotificationPreferences: (communityId?: string) =>
    apiClient.get<CommunityNotificationPreferences>(communityId ? `/community/${communityId}/notifications/preferences` : '/community/notifications/preferences'),

  updateNotificationPreferences: (
    dataOrCommunityId: Partial<CommunityNotificationPreferences> | string,
    maybeData?: Partial<CommunityNotificationPreferences>
  ) => {
    const url = typeof dataOrCommunityId === 'string' ? `/community/${dataOrCommunityId}/notifications/preferences` : '/community/notifications/preferences';
    const data = typeof dataOrCommunityId === 'string' ? maybeData : dataOrCommunityId;
    return apiClient.patch<CommunityNotificationPreferences>(url, data);
  },

  requestPublisherPermission: (notes: string | { notes: string }) =>
    apiClient.post('/community/publishers/request', typeof notes === 'string' ? { notes } : notes),

  getMyPublisherStatus: () =>
    apiClient.get('/community/publishers/status'),

  hideContent: (contentId: string, reason?: string) =>
    apiClient.post(`/community/content/${contentId}/hide`, { reason }),

  notInterested: (contentId: string, reason?: string) =>
    apiClient.post(`/community/content/${contentId}/not-interested`, { reason }),

  votePoll: (postId: string, data: { option_id: string }) =>
    apiClient.post<{ success: boolean; poll_data: PollData }>(`/community/posts/${postId}/poll/vote`, data),

  hideAuthor: (authorUserId: string, reason?: string) =>
    apiClient.post('/community/user/hide-author', { author_user_id: authorUserId, reason }),

  markNotInterested: (postId: string, reason?: string) =>
    apiClient.post('/community/user/not-interested', { post_id: postId, reason }),

  // ── Topic Taxonomy Endpoints ───────────────────────────────────────
  getTopics: (params?: { parent_id?: string; featured_only?: boolean; show_in_onboarding?: boolean; search?: string }) =>
    apiClient.get<TopicItem[]>('/community/topics', { params }),

  getTopicTree: () =>
    apiClient.get<TopicItem[]>('/community/topics/tree'),

  getGroupedTopics: () =>
    apiClient.get<{
      groups: Array<{
        key: string;
        title_fa: string;
        title_en: string;
        subtitle_fa: string;
        domains_count: number;
        domains: TopicItem[];
      }>;
    }>('/community/topics/grouped'),

  getTopicDetail: (topicId: string) =>
    apiClient.get<TopicItem>(`/community/topics/${topicId}`),

  getTopicFeed: (topicId: string, params?: { limit?: number; cursor?: string }) =>
    apiClient.get<DiscoveryFeedResponse>(`/community/topics/${topicId}/feed`, { params }),

  // ── Universal Health Search Endpoints ──────────────────────────────
  searchUniversal: (params: {
    q: string;
    type?: 'all' | 'posts' | 'doctors' | 'communities' | 'topics';
    domain?: string;
    limit?: number;
    offset?: number;
  }) => apiClient.get<UniversalSearchResponse>('/community/search', { params }),

  getPopularSearches: () =>
    apiClient.get<{
      trending: Array<{ query: string; domain_code: string; tag: string }>;
      popular_tags: string[];
    }>('/community/search/popular'),

  getSearchSuggestions: (query: string) =>
    apiClient.get<string[]>('/community/search/suggestions', { params: { q: query } }),

  searchTopics: (query: string) =>
    apiClient.get<TopicItem[]>('/community/topics/search', { params: { q: query } }),

  followTopic: (topicId: string) =>
    apiClient.post(`/community/topics/${topicId}/follow`),

  unfollowTopic: (topicId: string) =>
    apiClient.delete(`/community/topics/${topicId}/follow`),

  muteTopic: (topicId: string) =>
    apiClient.post(`/community/topics/${topicId}/mute`),

  unmuteTopic: (topicId: string) =>
    apiClient.delete(`/community/topics/${topicId}/mute`),

  // ── User Interests Endpoints ───────────────────────────────────────
  getMyInterests: () =>
    apiClient.get<UserInterestsSummary>('/community/me/interests'),

  resetMyInterests: () =>
    apiClient.post<{ success: boolean; cleared_count: number }>('/community/me/interests/reset'),

  // ── Discovery & Adaptive Onboarding Endpoints ──────────────────────
  getDiscoveryOnboardingData: () =>
    apiClient.get<{ main_topics: TopicItem[]; tree: TopicItem[]; recommended_count: number }>('/community/discovery/onboarding'),

  getDiscoveryOnboardingStatus: () =>
    apiClient.get<{ completed: boolean; skipped: boolean }>('/community/discovery/onboarding/status'),

  completeDiscoveryOnboarding: (data: { selected_topic_ids: string[]; selected_subtopic_ids?: string[]; skipped?: boolean }) =>
    apiClient.post<UserInterestsSummary>('/community/discovery/onboarding', data),

  skipDiscoveryOnboarding: () =>
    apiClient.post<{ success: boolean }>('/community/discovery/onboarding/skip'),

  getDiscoveryFeed: (params?: { limit?: number; cursor?: string; topic_id?: string }) =>
    apiClient.get<DiscoveryFeedResponse>('/community/discovery/feed', { params }),

  getRecommendedTopics: () =>
    apiClient.get<TopicItem[]>('/community/discovery/recommended-topics'),

  recordDiscoveryEvent: (event: {
    event_type: string;
    target_type: 'TOPIC' | 'POST' | 'FEED' | 'SEARCH';
    target_id?: string;
    metadata?: Record<string, any>;
  }) => apiClient.post('/community/discovery/events', event),

  getDiscoveryExplanation: (contentId: string) =>
    apiClient.get<{ content_id: string; reason_code: string; description: string }>(`/community/discovery/explanation/${contentId}`),

  // ── Sponsored Content & Telemetry ──────────────────────────────────
  getSponsoredCreative: (params?: { topic_id?: string; placement?: string }) =>
    apiClient.get<{ sponsored: SponsoredCreative | null }>('/community/discovery/sponsored', { params }),

  recordSponsoredImpression: (campaignId: string, metadata?: Record<string, any>) =>
    apiClient.post<{ success: boolean }>(`/community/discovery/sponsored/${campaignId}/impression`, { metadata }),

  recordSponsoredClick: (campaignId: string, metadata?: Record<string, any>) =>
    apiClient.post<{ success: boolean; redirect_url?: string }>(`/community/discovery/sponsored/${campaignId}/click`, { metadata }),
};

export default communityApi;
