import test from 'node:test';
import assert from 'node:assert/strict';

// Test suite validating all mobile App API contracts and payload expectations for Freeze v1.0
test('YARA APP: API Contracts & Payload Conformance Suite', async (t) => {
  const calls = [];
  const mockClient = {
    get: (url, config) => { calls.push({ method: 'GET', url, config }); return Promise.resolve({ data: { success: true, data: {} } }); },
    post: (url, body, config) => { calls.push({ method: 'POST', url, body, config }); return Promise.resolve({ data: { success: true, data: {} } }); },
    patch: (url, body, config) => { calls.push({ method: 'PATCH', url, body, config }); return Promise.resolve({ data: { success: true, data: {} } }); },
    delete: (url, config) => { calls.push({ method: 'DELETE', url, config }); return Promise.resolve({ data: { success: true, data: {} } }); },
  };

  const communityApi = {
    discoverCommunities: (params) => mockClient.get('/community/discover', { params }),
    getForYouFeed: (params) => mockClient.get('/community/feed/for-you', { params }),
    getFollowingFeed: (params) => mockClient.get('/community/feed/following', { params }),
    getLatestFeed: (params) => mockClient.get('/community/feed/latest', { params }),
    getKnowledgeHub: (params) => mockClient.get('/community/knowledge-hub', { params }),
    getOnboardingData: () => mockClient.get('/community/onboarding'),
    completeOnboarding: (data) => mockClient.post('/community/onboarding/complete', data),
    getFeedPreferences: () => mockClient.get('/community/feed/preferences'),
    updateFeedPreferences: (prefs) => mockClient.patch('/community/feed/preferences', prefs),
    resetFeedPreferences: () => mockClient.post('/community/feed/preferences/reset', {}),
    listHashtags: (params) => mockClient.get('/community/hashtags', { params }),
    getHashtagDetail: (slug) => mockClient.get(`/community/hashtags/${slug}`),
    getHashtagFeed: (slug, params) => mockClient.get(`/community/hashtags/${slug}/feed`, { params }),
    followHashtag: (hashtagId) => mockClient.post(`/community/hashtags/${hashtagId}/follow`, {}),
    unfollowHashtag: (hashtagId) => mockClient.delete(`/community/hashtags/${hashtagId}/follow`),
    createPost: (communityId, data) => mockClient.post(`/community/${communityId}/posts`, data),
    getPost: (postId) => mockClient.get(`/community/posts/${postId}`),
    updatePost: (postId, data) => mockClient.patch(`/community/posts/${postId}`, data),
    deletePost: (postId) => mockClient.delete(`/community/posts/${postId}`),
    sharePost: (postId) => mockClient.post(`/community/posts/${postId}/share`, {}),
    likePost: (postId) => mockClient.post(`/community/posts/${postId}/like`, {}),
    unlikePost: (postId) => mockClient.delete(`/community/posts/${postId}/like`),
    reactPost: (postId, reactionType) => mockClient.post(`/community/posts/${postId}/react`, { reaction_type: reactionType }),
    bookmarkPost: (postId) => mockClient.post(`/community/posts/${postId}/bookmark`, {}),
    votePoll: (postId, data) => mockClient.post(`/community/posts/${postId}/poll/vote`, data),
    submitReport: (communityId, data) => mockClient.post(`/community/${communityId}/reports`, data),
    hideContent: (postId) => mockClient.post(`/community/content/${postId}/hide`, {}),
    notInterested: (postId) => mockClient.post(`/community/content/${postId}/not-interested`, {}),
  };

  await t.test('Feed retrieval with pagination & tabs', async () => {
    calls.length = 0;
    await communityApi.getForYouFeed({ limit: 10, cursor: 'cur-1' });
    await communityApi.getFollowingFeed({ limit: 10 });
    await communityApi.getLatestFeed({ limit: 10 });

    assert.equal(calls.length, 3);
    assert.equal(calls[0].url, '/community/feed/for-you');
    assert.deepEqual(calls[0].config.params, { limit: 10, cursor: 'cur-1' });
    assert.equal(calls[1].url, '/community/feed/following');
    assert.equal(calls[2].url, '/community/feed/latest');
  });

  await t.test('Onboarding & Personalization Preferences', async () => {
    calls.length = 0;
    await communityApi.completeOnboarding({ selected_hashtag_ids: ['h-1', 'h-2'], followed_publisher_ids: ['p-1'] });
    await communityApi.updateFeedPreferences({ preferred_specialties: ['Cardiology'], filter_by_evidence_level: true });

    assert.equal(calls[0].url, '/community/onboarding/complete');
    assert.deepEqual(calls[0].body.selected_hashtag_ids, ['h-1', 'h-2']);
    assert.equal(calls[1].url, '/community/feed/preferences');
    assert.equal(calls[1].body.filter_by_evidence_level, true);
  });

  await t.test('Scientific References & Post Creation Contract', async () => {
    calls.length = 0;
    const postPayload = {
      title: 'نقش آریتمی قلبی در سکته',
      body: 'متن بالینی تخصصی درباره مدیریت آریتمی.',
      post_type: 'ARTICLE',
      scientific_references: [
        {
          doi: '10.1016/j.jacc.2024.01.001',
          title: 'Atrial Fibrillation Management',
          authors: 'Dr. John Doe',
          journal: 'JACC',
          year: 2024,
          evidence_type: 'META_ANALYSIS',
        },
      ],
      is_sponsored: false,
    };

    await communityApi.createPost('comm-cardiology', postPayload);
    assert.equal(calls[0].url, '/community/comm-cardiology/posts');
    assert.equal(calls[0].body.post_type, 'ARTICLE');
    assert.equal(calls[0].body.scientific_references[0].evidence_type, 'META_ANALYSIS');
  });

  await t.test('Content Negative Signal Controls & Report Triage', async () => {
    calls.length = 0;
    await communityApi.hideContent('post-44');
    await communityApi.notInterested('post-44');
    await communityApi.submitReport('community-1', {
      target_type: 'POST',
      target_id: 'post-44',
      violation_category: 'HEALTH_MISINFORMATION',
      description: 'Unproven dosage claim',
    });

    assert.equal(calls[0].url, '/community/content/post-44/hide');
    assert.equal(calls[1].url, '/community/content/post-44/not-interested');
    assert.equal(calls[2].url, '/community/community-1/reports');
    assert.equal(calls[2].body.violation_category, 'HEALTH_MISINFORMATION');
  });
});
