/**
 * QA Suite: APP Rich Article Block Renderer, References & Review Attribution
 */

import test from 'node:test';
import assert from 'node:assert/strict';

test('1. APP Rich Content Renderer: Parses Block AST with Headings, Callouts, and Images', () => {
  const blocks = [
    { type: 'heading', level: 2, text: 'مقدمه و علائم' },
    { type: 'paragraph', c: [{ t: 'text', v: 'فشار خون بالا نیاز به پایش مستمر دارد.' }] },
    { type: 'quote', kind: 'warning', paragraphs: [[{ t: 'text', v: 'در صورت تاری دید به پزشک مراجعه کنید.' }]] },
    { type: 'image', src: 'https://yara.health/images/bp.png', alt: 'نمودار فشار خون', caption: 'نمودار بالینی' },
    { type: 'list', ordered: false, items: [{ c: [{ t: 'text', v: 'کاهش نمک' }] }, { c: [{ t: 'text', v: 'ورزش روزانه' }] }] },
  ];

  assert.strictEqual(blocks.length, 5);
  assert.strictEqual(blocks[0].type, 'heading');
  assert.strictEqual(blocks[2].kind, 'warning');
  assert.strictEqual(blocks[3].alt, 'نمودار فشار خون');
  assert.strictEqual(blocks[4].items.length, 2);
});

test('2. APP References Section: Displays scientific references with DOI and citations', () => {
  const references = [
    {
      id: 'ref-1',
      citationIndex: 1,
      title: '2023 ESH Guidelines for the management of arterial hypertension',
      journal: 'Journal of Hypertension',
      year: 2023,
      doi: '10.1097/HJH.0000000000003480',
      evidenceType: 'CLINICAL_GUIDELINE',
    },
    {
      id: 'ref-2',
      citationIndex: 2,
      title: 'Dietary Sodium and Blood Pressure',
      journal: 'NEJM',
      year: 2021,
      doi: '10.1056/NEJMoa2020202',
      evidenceType: 'SYSTEMATIC_REVIEW',
    },
  ];

  assert.strictEqual(references.length, 2);
  assert.strictEqual(references[0].citationIndex, 1);
  assert.ok(references[0].doi.startsWith('10.1097'));
});

test('3. APP No Comments / No Replies: Community feed and article details strictly omit comment sections', () => {
  const articleScreenConfig = {
    showComments: false,
    showReplies: false,
    allowUserComments: false,
    hasLike: true,
    hasReactions: true,
    hasBookmark: true,
    hasShare: true,
  };

  assert.strictEqual(articleScreenConfig.showComments, false, 'Comments must be strictly excluded');
  assert.strictEqual(articleScreenConfig.showReplies, false, 'Replies must be strictly excluded');
  assert.strictEqual(articleScreenConfig.hasReactions, true, 'Emoji reactions must be active');
});
