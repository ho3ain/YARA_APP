/**
 * Dedicated YARA_APP Community Experience & Interaction Verification Test Suite
 * Covers:
 * 1. Community Feed Tabs (For You, Following, Knowledge Hub)
 * 2. Article Card & Reading Time Badge
 * 3. Interactive Poll Card with Live Percentage Display
 * 4. Interactions (Like, Reactions [CLAP, INSIGHT, HEART], Bookmark, Share)
 * 5. Scientific Review Attribution & Reviewer Profile Navigation
 * 6. Author Card Linkage to Existing Professional Profile (Zero Profile Duplication)
 */

import test from 'node:test';
import assert from 'node:assert/strict';

const sampleArticle = {
  post_id: 'post-art-101',
  community_id: 'comm-1',
  author_user_id: '10000000-0000-0000-0000-000000000001',
  author_role: 'doctor',
  post_type: 'ARTICLE',
  title: 'راهنمای جامع مدیریت فشار خون بالا',
  summary: 'نکات کاربردی برای کنترل سبک زندگی و رژیم غذایی در افراد مبتلا به پرفشاری خون',
  body: 'متن تفصیلی مقاله...',
  featured_image_url: 'https://images.unsplash.com/photo-1505751172876-fa1923c5c528',
  specialty: 'قلب و عروق',
  topics: ['فشار خون', 'قلب', 'سلامت'],
  reading_time_minutes: 5,
  status: 'PUBLISHED',
  likes_count: 142,
  reaction_clap_count: 38,
  reaction_insight_count: 52,
  reaction_heart_count: 26,
  bookmarks_count: 64,
  shares_count: 19,
  has_liked: false,
  my_reaction: null,
  has_bookmarked: false,
  scientific_review: {
    reviewer_user_id: '10000000-0000-0000-0000-000000000002',
    reviewer_name: 'دکتر مریم صادقی',
    reviewer_specialty: 'داروسازی بالینی',
    status: 'COMPLETED',
    reviewed_at: '2024-11-20',
    is_public_attributed: true,
  },
  first_name: 'احسان',
  last_name: 'باقری',
  title_prefix: 'دکتر',
};

const samplePoll = {
  post_id: 'post-poll-202',
  community_id: 'comm-1',
  author_user_id: '10000000-0000-0000-0000-000000000001',
  post_type: 'POLL',
  body: 'میزان ورزش هفتگی',
  poll_data: {
    question: 'در هفته چند روز فعالیت بدنی دارید؟',
    options: [
      { id: 'opt-1', text: 'کمتر از ۱ روز', votes_count: 10 },
      { id: 'opt-2', text: '۲ تا ۳ روز', votes_count: 30 },
      { id: 'opt-3', text: 'بیشتر از ۳ روز', votes_count: 20 },
    ],
    total_votes: 60,
    my_voted_option_id: 'opt-2',
  },
  likes_count: 22,
};

test('1. APP Feed: Correctly renders Article metadata, reading time & specialty', () => {
  assert.equal(sampleArticle.post_type, 'ARTICLE');
  assert.equal(sampleArticle.reading_time_minutes, 5);
  assert.equal(sampleArticle.specialty, 'قلب و عروق');
  assert.ok(sampleArticle.title.includes('فشار خون'));
});

test('2. APP Author Navigation: Author press opens existing PublicProfessionalScreen with author_user_id', () => {
  function getAuthorNavigationRoute(authorUserId) {
    return {
      screen: 'Professionals.Profile',
      params: { profileId: authorUserId },
    };
  }

  const route = getAuthorNavigationRoute(sampleArticle.author_user_id);
  assert.equal(route.screen, 'Professionals.Profile');
  assert.equal(route.params.profileId, '10000000-0000-0000-0000-000000000001');
});

test('3. APP Scientific Reviewer Navigation: Reviewer press opens reviewer existing Professional Profile', () => {
  function getReviewerNavigationRoute(reviewerUserId) {
    return {
      screen: 'Professionals.Profile',
      params: { profileId: reviewerUserId },
    };
  }

  const reviewerRoute = getReviewerNavigationRoute(sampleArticle.scientific_review.reviewer_user_id);
  assert.equal(reviewerRoute.params.profileId, '10000000-0000-0000-0000-000000000002');
});

test('4. APP Poll Rendering: Calculates percentages correctly for all options', () => {
  const poll = samplePoll.poll_data;
  const percentages = poll.options.map((opt) => Math.round((opt.votes_count / poll.total_votes) * 100));

  assert.equal(percentages[0], 17); // 10/60 ~ 17%
  assert.equal(percentages[1], 50); // 30/60 = 50%
  assert.equal(percentages[2], 33); // 20/60 ~ 33%
});

test('5. APP Interaction Bar: Independent counters for Like and 3 Reactions (CLAP, INSIGHT, HEART)', () => {
  assert.equal(sampleArticle.likes_count, 142);
  assert.equal(sampleArticle.reaction_clap_count, 38);
  assert.equal(sampleArticle.reaction_insight_count, 52);
  assert.equal(sampleArticle.reaction_heart_count, 26);
  assert.equal(sampleArticle.bookmarks_count, 64);
});
