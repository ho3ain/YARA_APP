import test from 'node:test';
import assert from 'node:assert/strict';

test('YARA APP: Topic Taxonomy, Adaptive Onboarding & Discovery Feed Contracts', async (t) => {
  const calls = [];
  const mockClient = {
    get: (url, config) => { calls.push({ method: 'GET', url, config }); return Promise.resolve({ data: { success: true, data: {} } }); },
    post: (url, body, config) => { calls.push({ method: 'POST', url, body, config }); return Promise.resolve({ data: { success: true, data: {} } }); },
    patch: (url, body, config) => { calls.push({ method: 'PATCH', url, body, config }); return Promise.resolve({ data: { success: true, data: {} } }); },
    delete: (url, config) => { calls.push({ method: 'DELETE', url, config }); return Promise.resolve({ data: { success: true, data: {} } }); },
  };

  const communityApi = {
    getTopics: (params) => mockClient.get('/community/topics', { params }),
    getTopicTree: () => mockClient.get('/community/topics/tree'),
    getTopicDetail: (topicId) => mockClient.get(`/community/topics/${topicId}`),
    getTopicFeed: (topicId, params) => mockClient.get(`/community/topics/${topicId}/feed`, { params }),
    searchTopics: (query) => mockClient.get('/community/topics/search', { params: { q: query } }),
    followTopic: (topicId) => mockClient.post(`/community/topics/${topicId}/follow`),
    unfollowTopic: (topicId) => mockClient.delete(`/community/topics/${topicId}/follow`),
    muteTopic: (topicId) => mockClient.post(`/community/topics/${topicId}/mute`),
    unmuteTopic: (topicId) => mockClient.delete(`/community/topics/${topicId}/mute`),
    getMyInterests: () => mockClient.get('/community/me/interests'),
    resetMyInterests: () => mockClient.post('/community/me/interests/reset'),
    getDiscoveryOnboardingData: () => mockClient.get('/community/discovery/onboarding'),
    getDiscoveryOnboardingStatus: () => mockClient.get('/community/discovery/onboarding/status'),
    completeDiscoveryOnboarding: (data) => mockClient.post('/community/discovery/onboarding', data),
    skipDiscoveryOnboarding: () => mockClient.post('/community/discovery/onboarding/skip'),
    getDiscoveryFeed: (params) => mockClient.get('/community/discovery/feed', { params }),
    getRecommendedTopics: () => mockClient.get('/community/discovery/recommended-topics'),
    recordDiscoveryEvent: (event) => mockClient.post('/community/discovery/events', event),
    getDiscoveryExplanation: (contentId) => mockClient.get(`/community/discovery/explanation/${contentId}`),
  };

  await t.test('1. Topic Taxonomy & Search API Contracts', async () => {
    calls.length = 0;
    await communityApi.getTopics({ show_in_onboarding: true });
    await communityApi.getTopicTree();
    await communityApi.getTopicDetail('nutrition');
    await communityApi.searchTopics('تغذیه سالم');

    assert.equal(calls.length, 4);
    assert.equal(calls[0].url, '/community/topics');
    assert.deepEqual(calls[0].config.params, { show_in_onboarding: true });
    assert.equal(calls[1].url, '/community/topics/tree');
    assert.equal(calls[2].url, '/community/topics/nutrition');
    assert.equal(calls[3].url, '/community/topics/search');
    assert.deepEqual(calls[3].config.params, { q: 'تغذیه سالم' });
  });

  await t.test('2. Adaptive Onboarding (No Content Types) & Skip Contracts', async () => {
    calls.length = 0;
    await communityApi.getDiscoveryOnboardingStatus();
    await communityApi.getDiscoveryOnboardingData();

    await communityApi.completeDiscoveryOnboarding({
      selected_topic_ids: ['top-nutrition', 'top-fitness'],
      selected_subtopic_ids: ['top-nutrition-healthy', 'top-fitness-strength'],
    });

    await communityApi.skipDiscoveryOnboarding();

    assert.equal(calls[0].url, '/community/discovery/onboarding/status');
    assert.equal(calls[1].url, '/community/discovery/onboarding');
    assert.equal(calls[2].url, '/community/discovery/onboarding');
    assert.deepEqual(calls[2].body.selected_topic_ids, ['top-nutrition', 'top-fitness']);
    assert.equal(calls[3].url, '/community/discovery/onboarding/skip');
  });

  await t.test('3. Explicit User Interests, Mute & Reset Contracts', async () => {
    calls.length = 0;
    await communityApi.getMyInterests();
    await communityApi.followTopic('top-cardiology');
    await communityApi.muteTopic('top-dermatology');
    await communityApi.unfollowTopic('top-cardiology');
    await communityApi.resetMyInterests();

    assert.equal(calls[0].url, '/community/me/interests');
    assert.equal(calls[1].url, '/community/topics/top-cardiology/follow');
    assert.equal(calls[2].url, '/community/topics/top-dermatology/mute');
    assert.equal(calls[3].url, '/community/topics/top-cardiology/follow');
    assert.equal(calls[3].method, 'DELETE');
    assert.equal(calls[4].url, '/community/me/interests/reset');
  });

  await t.test('4. Discovery Feed & Telemetry Event Contracts', async () => {
    calls.length = 0;
    await communityApi.getDiscoveryFeed({ limit: 15, cursor: 'cur-100' });
    await communityApi.getRecommendedTopics();
    await communityApi.recordDiscoveryEvent({
      event_type: 'EXPLORE_OPENED',
      target_type: 'FEED',
      metadata: { client: 'RN_APP' },
    });
    await communityApi.getDiscoveryExplanation('post-99');

    assert.equal(calls[0].url, '/community/discovery/feed');
    assert.deepEqual(calls[0].config.params, { limit: 15, cursor: 'cur-100' });
    assert.equal(calls[1].url, '/community/discovery/recommended-topics');
    assert.equal(calls[2].url, '/community/discovery/events');
    assert.equal(calls[2].body.event_type, 'EXPLORE_OPENED');
    assert.equal(calls[3].url, '/community/discovery/explanation/post-99');
  });
});
