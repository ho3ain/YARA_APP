import { buildProfileCompletion } from './profileCompletion';

describe('account completion', () => {
  it('does not assert incompleteness when data is unknown', () => {
    expect(buildProfileCompletion(null)).toEqual({ status: 'unknown' });
  });
  it('requires both names, trimming whitespace', () => {
    expect(buildProfileCompletion({ first_name: '  ', last_name: 'محمدی' })).toEqual({ status: 'incomplete', missing: ['نام'] });
    expect(buildProfileCompletion({})).toEqual({ status: 'incomplete', missing: ['نام', 'نام خانوادگی'] });
  });
  it('does not require optional avatar or health data', () => {
    expect(buildProfileCompletion({ first_name: 'سارا', last_name: 'محمدی' })).toEqual({ status: 'complete' });
  });
});
