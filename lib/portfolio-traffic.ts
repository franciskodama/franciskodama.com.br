import 'server-only';
import { cacheLife } from 'next/cache';
import { getAccessToken, readServiceAccount } from '@/lib/google-service-account';

// Portfolio (fkodama.com) traffic from Google Analytics 4, read with a
// read-only service account. The key lives in GA_SERVICE_ACCOUNT_B64
// (the service account JSON, base64 encoded) and never reaches the browser.

const PROPERTY_ID = process.env.GA4_PROPERTY_ID || '566168496';
const SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';

export type PortfolioTraffic = {
  visitors7d: number;
  visitorsPrev7d: number;
  daily: number[]; // active users per day, last 30 days, oldest first
  topPages: { path: string; views: number }[];
  topSources: { source: string; sessions: number }[];
  linkedinSessions7d: number;
  topCountries: { country: string; users: number }[];
};

type ReportRow = { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] };
type Report = { rows?: ReportRow[] };

const dim = (r: ReportRow, i = 0) => r.dimensionValues?.[i]?.value ?? '';
const met = (r: ReportRow, i = 0) => Number(r.metricValues?.[i]?.value ?? 0);

async function fetchTraffic(): Promise<PortfolioTraffic | null> {
  const sa = readServiceAccount();
  if (!sa) return null;

  const token = await getAccessToken(sa, SCOPE);
  const last7 = [{ startDate: '7daysAgo', endDate: 'yesterday' }];

  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${PROPERTY_ID}:batchRunReports`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requests: [
        {
          dateRanges: [{ startDate: '30daysAgo', endDate: 'yesterday' }],
          dimensions: [{ name: 'date' }],
          metrics: [{ name: 'activeUsers' }],
          orderBys: [{ dimension: { dimensionName: 'date' } }],
          keepEmptyRows: true,
        },
        {
          dateRanges: [...last7, { startDate: '14daysAgo', endDate: '8daysAgo' }],
          metrics: [{ name: 'activeUsers' }],
        },
        {
          dateRanges: last7,
          dimensions: [{ name: 'pagePath' }],
          metrics: [{ name: 'screenPageViews' }],
          orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
          limit: 5,
        },
        {
          dateRanges: last7,
          dimensions: [{ name: 'sessionSource' }],
          metrics: [{ name: 'sessions' }],
          orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
          limit: 25,
        },
        {
          dateRanges: last7,
          dimensions: [{ name: 'country' }],
          metrics: [{ name: 'activeUsers' }],
          orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
          limit: 5,
        },
      ],
    }),
  });
  if (!res.ok) throw new Error(`GA report request failed: ${res.status}`);
  const { reports } = (await res.json()) as { reports: Report[] };
  const [daily, totals, pages, sources, countries] = reports.map((r) => r.rows ?? []);

  // With two date ranges and no dimensions, GA returns one row per range,
  // tagged with a dateRange dimension (date_range_0 = last 7 days).
  const byRange = (name: string) => met(totals.find((r) => dim(r) === name) ?? {});
  const sourceRows = sources.map((r) => ({ source: dim(r), sessions: met(r) }));

  // GA skips days with no data at all, so fill the 30 days (ending yesterday) with zeros.
  const perDay = new Map(daily.map((r) => [dim(r), met(r)]));
  const days: number[] = [];
  for (let i = 30; i >= 1; i--) {
    const d = new Date(Date.now() - i * 86_400_000);
    const key = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
    days.push(perDay.get(key) ?? 0);
  }

  return {
    visitors7d: byRange('date_range_0'),
    visitorsPrev7d: byRange('date_range_1'),
    daily: days,
    topPages: pages.map((r) => ({ path: dim(r), views: met(r) })),
    topSources: sourceRows.slice(0, 5),
    linkedinSessions7d: sourceRows
      .filter((s) => /linkedin|lnkd\.in/i.test(s.source))
      .reduce((n, s) => n + s.sessions, 0),
    topCountries: countries.map((r) => ({ country: dim(r), users: met(r) })),
  };
}

export async function getPortfolioTraffic(): Promise<PortfolioTraffic | null> {
  'use cache';
  try {
    const data = await fetchTraffic();
    // Not connected yet: check again soon instead of caching the gap for hours.
    if (data) cacheLife('hours');
    else cacheLife('minutes');
    return data;
  } catch (err) {
    console.error('[portfolio-traffic]', err instanceof Error ? err.message : err);
    cacheLife('minutes');
    return null;
  }
}
