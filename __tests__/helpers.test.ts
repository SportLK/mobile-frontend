import { resolveApiBaseUrl } from '../src/config';
import { teamStandings } from '../src/screens/StatisticsScreen';
import { isDateInput, isToday, parseDateTimeInput, timeAgo, toDateInput, toDateTimeInput } from '../src/utils/dates';
import { tournamentFormError } from '../src/utils/tournamentForm';

describe('server address', () => {
  const base = { platform: 'android', isDev: true };
  test('a release uses only the configured address', () => {
    expect(resolveApiBaseUrl({ ...base, isDev: false, configured: 'https://x.lk/api/v1/', hostUri: '10.0.0.2:8081' })).toBe('https://x.lk/api/v1');
    expect(() => resolveApiBaseUrl({ ...base, isDev: false, hostUri: '10.0.0.2:8081' })).toThrow('EXPO_PUBLIC_API_URL');
  });
  test('development follows Metro unless a public backend is configured', () => {
    expect(resolveApiBaseUrl({ ...base, hostUri: '10.0.0.2:8081', configured: 'http://10.9.9.9:3000/api/v1' })).toBe('http://10.0.0.2:3000/api/v1');
    expect(resolveApiBaseUrl({ ...base, hostUri: '10.0.0.2:8081', configured: 'http://10.9.9.9:3003/api/v1' })).toBe('http://10.0.0.2:3003/api/v1');
    expect(resolveApiBaseUrl({ ...base, hostUri: '10.0.0.2:8081', configured: 'https://x.lk/api/v1' })).toBe('https://x.lk/api/v1');
    expect(resolveApiBaseUrl({ ...base, hostUri: '10.0.0.2:8081', configured: 'http://203.0.113.7/api/v1' })).toBe('http://203.0.113.7/api/v1');
    expect(resolveApiBaseUrl({ ...base, configured: 'http://192.168.1.9:3000/api/v1' })).toBe('http://192.168.1.9:3000/api/v1');
    expect(resolveApiBaseUrl(base)).toBe('http://10.0.2.2:3000/api/v1');
  });
  test('a browser uses the computer that serves the page, not an old network address', () => {
    const web = { platform: 'web', isDev: true, webHostname: 'localhost' };
    expect(resolveApiBaseUrl({ ...web, configured: 'http://10.9.9.9:3003/api/v1' })).toBe('http://localhost:3003/api/v1');
    expect(resolveApiBaseUrl(web)).toBe('http://localhost:3000/api/v1');
    expect(resolveApiBaseUrl({ ...web, configured: 'https://x.lk/api/v1' })).toBe('https://x.lk/api/v1');
  });
});

describe('dates', () => {
  test('are read and written in local time', () => {
    const date = new Date(2027, 0, 5, 0, 30);
    expect(toDateInput(date)).toBe('2027-01-05');
    expect(parseDateTimeInput(toDateTimeInput(date))).toEqual(date);
    expect(isToday(date.toISOString(), new Date(2027, 0, 5, 23, 59))).toBe(true);
    expect(isToday(date.toISOString(), new Date(2027, 0, 4, 23, 59))).toBe(false);
  });
  test.each(['', 'tomorrow', '2027-02-30 10:00', '2027-01-05 25:00', '2027-01-05'])('rejects %j as a start time', (text) => {
    expect(parseDateTimeInput(text)).toBeNull();
  });
  test('relative times', () => {
    const now = Date.UTC(2027, 0, 10);
    expect(isDateInput('2027-1-5')).toBe(false);
    expect(timeAgo(new Date(now - 20_000).toISOString(), now)).toBe('Just now');
    expect(timeAgo(new Date(now - 3 * 3600_000).toISOString(), now)).toBe('3h ago');
    expect(timeAgo(undefined, now)).toBe('');
  });
});

describe('tournament form', () => {
  const form = { tournamentFormat: 'KNOCKOUT', minTeams: 4, maxTeams: 8, startDate: '2027-01-05', endDate: '2027-01-06' };
  test('accepts a valid tournament', () => expect(tournamentFormError(form)).toBeNull());
  test.each([
    [{ startDate: '05/01/2027' }, 'start date'],
    [{ endDate: '2027-01-04' }, 'before the start date'],
    [{ minTeams: NaN }, 'at least 2'],
    [{ maxTeams: 3 }, 'below the minimum'],
    [{ tournamentFormat: 'GROUP_AND_KNOCKOUT', maxTeams: 4 }, 'at least 6'],
  ])('refuses %j', (change, message) => {
    expect(tournamentFormError({ ...form, ...change })).toContain(message);
  });
});

test('team standings come from finished matches', () => {
  const team = (id: string) => ({ id, teamName: `Team ${id}`, sportType: 'CRICKET' }) as any;
  const match = (winnerTeamId: string | undefined, day: number) =>
    ({ homeTeamId: 'A', awayTeamId: 'B', winnerTeamId, scheduledStartTime: `2027-01-0${day}T10:00:00Z` }) as any;
  const table = teamStandings([team('A'), team('B'), team('C')], [match('B', 3), match('B', 1), match('A', 2), match(undefined, 4)]);
  expect(table.map((t) => [t.id, t.matchesPlayed, t.wins, t.losses, t.winRate, t.form.join('')])).toEqual([
    ['B', 4, 2, 1, 50, 'WLW'],
    ['A', 4, 1, 2, 25, 'LWL'],
    ['C', 0, 0, 0, 0, ''],
  ]);
});
