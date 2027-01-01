'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { signOut } from 'next-auth/react';
import {
  ArrowRightLeft,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  Flame,
  Globe,
  Languages,
  Link2,
  LogOut,
  Maximize2,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Shield,
  StickyNote,
  Sun,
  Target,
  Terminal,
  TrendingDown,
  TrendingUp,
  Trash2,
  Trophy,
  Wallet,
  Wind,
  X,
} from 'lucide-react';
import {
  calendar,
  cheatSheets,
  englishCommandsUrl,
  english,
  habit,
  linkGroups,
  mori,
  netWorth,
  spending,
  weekLabel,
} from './mockData';
import type { LinkGroup } from './mockData';
import { PracticeMonth } from './PracticeMonth';
import { useAutoReload } from './useAutoReload';
import type { Site, SiteTraffic } from '@/lib/site-traffic';
import type { SpendingSummary } from '@/lib/monkey-business';
import type { NetWorthSummary } from '@/lib/trezo';
import type { HabitSummary } from '@/lib/handyforme';
import type { MoriSummary } from '@/lib/monkey-mori';
import type { CalendarWeek } from '@/lib/calendar';
import type { EnglishSummary } from '@/lib/english';
import type { EmailHealth } from '@/lib/email-jobs';

// "today, 14:32" or "Dec 15", Ottawa time.
function syncedLabel(iso: string): string {
  const tz = 'America/Toronto';
  const d = new Date(iso);
  const day = d.toLocaleDateString('en-CA', { timeZone: tz });
  if (day === new Date().toLocaleDateString('en-CA', { timeZone: tz }))
    return `today, ${d.toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' })}`;
  return d.toLocaleDateString('en-CA', { timeZone: tz, month: 'short', day: 'numeric' });
}
import {
  LANES,
  PRACTICES,
  PRIORITIES,
  TASK_MAX,
  TODAY_LIMIT,
  addDays,
  addYears,
  daysBetween,
  formatDate,
  practiceStats,
  shortDay,
  type BoardTask,
  type DashboardData,
  type DeadlineItem,
  type Lane,
  type Priority,
  type TodayInfo,
  type WeatherNow,
} from '@/lib/dashboard-shared';
import {
  addTask as addTaskAction,
  checkInMonkeyMori,
  deleteDeadline as deleteDeadlineAction,
  deleteTask as deleteTaskAction,
  editTask as editTaskAction,
  moveTask as moveTaskAction,
  renewDeadline as renewDeadlineAction,
  saveDeadline as saveDeadlineAction,
  saveScratchpad,
  setCheckIn,
  setTaskDone as setTaskDoneAction,
  setTaskPriority as setTaskPriorityAction,
} from '@/app/dashboard/actions';

// Runs a Server Action when the database is connected; a no-op on mock data.
type Persist = <T>(fn: () => Promise<T>, onDone?: (result: T) => void) => void;
const PersistContext = createContext<Persist>(() => {});
const SaveErrorContext = createContext(false); // dialogs cover the page's own error bar
const SAVE_ERROR = 'A change was not saved. Reload the page to see what is stored.';

// "Hide values" toggle in the top bar: masks private numbers (habit names,
// net worth, spending amounts). Remembered in a cookie so the server renders
// the page already hidden, with no flash of real values on reload.
const HIDE_VALUES_COOKIE = 'dash-hide-values';
const HideContext = createContext(false);
const useHidden = () => useContext(HideContext);
const MASK = '••••••';
const usePersist = () => useContext(PersistContext);

const newId = () => crypto.randomUUID();

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// ---------- Shared pieces ----------

function Card({
  title,
  icon,
  source,
  sourceOnPhone = true,
  action,
  className = '',
  mock = false,
  slot,
  logo,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  source?: string; // left out when the action already names it
  sourceOnPhone?: boolean; // false when the header has no room for it on phones
  slot?: string; // placement name for the wall layout (globals.css)
  action?: React.ReactNode;
  logo?: string; // small project logo shown before the source name
  className?: string;
  mock?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      data-slot={slot}
      className={`border border-gray-200 rounded-sm bg-white p-5 sm:p-6 shadow-xs flex flex-col ${className}`}
    >
      <header className='flex items-center justify-between gap-3 mb-4'>
        <h2 className='font-mono text-sm font-bold text-zinc-900 flex items-center gap-2'>
          {icon}
          {title}
        </h2>
        <div className='flex items-center gap-3'>
          {action}
          {source && (
            <span
              className={`text-[10px] font-mono uppercase tracking-wider text-zinc-500 whitespace-nowrap items-center gap-1.5 ${sourceOnPhone ? 'flex' : 'hidden sm:flex'}`}
            >
              {logo && <Image src={logo} alt='' width={16} height={16} className='w-4 h-4 rounded-sm object-contain' />}
              {source}
            </span>
          )}
          {mock && (
            <span
              title='Placeholder numbers: this card is not connected to its source yet'
              className='text-[10px] font-mono uppercase tracking-wider px-1.5 py-px rounded-sm bg-yellow/20 text-zinc-700 whitespace-nowrap'
            >
              mock
            </span>
          )}
        </div>
      </header>
      {children}
    </section>
  );
}

function Sparkline({ values, className = '' }: { values: number[]; className?: string }) {
  const w = 160;
  const h = 40;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / (max - min || 1)) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={className} preserveAspectRatio='none' aria-hidden>
      <polyline points={pts} fill='none' stroke='currentColor' strokeWidth='2' strokeLinejoin='round' />
    </svg>
  );
}

function daysLeftStyle(days: number) {
  if (days <= 60) return 'bg-red-50 text-brand border-red-200';
  if (days <= 180) return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-gray-50 text-zinc-600 border-gray-200';
}

// ---------- Panels ----------

function MoriCard({ live }: { live: MoriSummary | null }) {
  if (live) return <LiveMoriCard initial={live} />;
  return <MockMoriCard />;
}

const MORI_LOOK: Record<MoriSummary['status'], { label: string; dot: string; text: string }> = {
  ACTIVE: { label: 'ACTIVE', dot: 'bg-emerald-500', text: 'text-emerald-700' },
  REMINDER_1: { label: 'REMINDER SENT', dot: 'bg-amber-500', text: 'text-amber-700' },
  REMINDER_2: { label: 'OVERDUE', dot: 'bg-orange-500', text: 'text-orange-700' },
  REMINDER_3: { label: 'FINAL WARNING', dot: 'bg-red-500', text: 'text-red-600' },
  TRIGGERED: { label: 'TRIGGERED', dot: 'bg-red-600', text: 'text-red-700' },
};

function LiveMoriCard({ initial }: { initial: MoriSummary }) {
  const [state, setState] = useState(initial);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const last = state.lastCheckInAt ? new Date(state.lastCheckInAt) : null;
  const days = last ? Math.floor(Math.max(0, now - last.getTime()) / DAY_MS) : null;
  const look = MORI_LOOK[state.status] ?? MORI_LOOK.REMINDER_2;

  // Mori's daily job runs at 00:00 UTC; more than 26 hours without a run means it stopped.
  const run = state.lastCronRun ?? null;
  const runAt = run ? new Date(run.at) : null;
  const runAgoMs = runAt ? Math.max(0, now - runAt.getTime()) : 0;
  const runAgo =
    runAgoMs < 60 * 60 * 1000
      ? `${Math.max(1, Math.round(runAgoMs / 60000))}m ago`
      : runAgoMs < DAY_MS
        ? `${Math.round(runAgoMs / 3600000)}h ago`
        : `${Math.floor(runAgoMs / DAY_MS)}d ago`;
  const runStale = runAt !== null && runAgoMs > 26 * 60 * 60 * 1000;
  const runFailed = run !== null && !run.ok;

  const lastLabel = !last
    ? 'never'
    : days === 0
      ? `Today, ${last.toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Toronto' })}`
      : `${days} day${days === 1 ? '' : 's'} ago (${last.toLocaleDateString('en-CA', { month: 'short', day: 'numeric', timeZone: 'America/Toronto' })})`;

  let nextLabel = '';
  if (state.status === 'TRIGGERED') nextLabel = 'Switch triggered: your partner can read your private notes';
  else if (days !== null && days < state.reminderAtDay) nextLabel = `Next reminder in ${state.reminderAtDay - days} days`;
  else if (days !== null) nextLabel = `Triggers in ${Math.max(0, state.triggerAtDay - days)} days`;

  const checkIn = async () => {
    setChecking(true);
    setError(false);
    try {
      setState(await checkInMonkeyMori());
      setNow(Date.now());
    } catch {
      setError(true);
    } finally {
      setChecking(false);
    }
  };

  return (
    <Card slot='mori' title='Monkey Mori' icon={<Shield className='w-4 h-4 text-brand' />} source='monkey-mori' logo='/logos/projects/monkey-mori.png'>
      <div className='flex items-center gap-2 mb-1'>
        <span className={`w-2 h-2 rounded-full ${look.dot}`} />
        <span className={`font-mono text-lg font-bold ${look.text}`}>{look.label}</span>
      </div>
      <p className='font-mono text-xs text-zinc-600'>
        Last check-in: <span className='text-zinc-900 font-semibold'>{lastLabel}</span>
      </p>
      <p className={`font-mono text-xs mt-0.5 ${state.status === 'TRIGGERED' ? 'text-red-700' : 'text-zinc-500'}`}>{nextLabel}</p>
      {(runStale || runFailed) && runAt && (
        <p className='font-mono text-xs mt-1 text-red-700 font-semibold'>
          {runFailed
            ? 'The daily check failed on its last run: check Mori\'s logs'
            : `The daily check hasn't run since ${runAt.toLocaleDateString('en-CA', { month: 'short', day: 'numeric', timeZone: 'America/Toronto' })}`}
        </p>
      )}
      {state.remindersFailing && (
        <p className='font-mono text-xs mt-1 text-red-700 font-semibold'>
          Reminder emails are failing: check Mori&apos;s Resend key and sender domain
        </p>
      )}
      <div className='mt-auto pt-4 flex flex-wrap items-center justify-between gap-2'>
        <span className='font-mono text-[11px] text-zinc-500 whitespace-nowrap'>
          {error ? (
            <span className='text-brand'>Check-in failed, try again</span>
          ) : runAt ? (
            <span className='flex items-center gap-1' title={`Reminder day ${state.reminderAtDay} · trigger day ${state.triggerAtDay}`}>
              {runStale || runFailed ? <X className='w-3 h-3 text-red-600' /> : <Check className='w-3 h-3 text-emerald-600' />}
              Job ran {runAgo}
            </span>
          ) : (
            `Reminder day ${state.reminderAtDay} · trigger day ${state.triggerAtDay}`
          )}
        </span>
        <button
          onClick={checkIn}
          disabled={checking}
          className='rounded-full flex gap-1.5 items-center whitespace-nowrap bg-black hover:bg-brand py-2 px-4 text-white text-xs font-mono font-semibold transition-colors cursor-pointer disabled:opacity-50'
        >
          {checking ? <RefreshCw className='w-3.5 h-3.5 animate-spin' /> : <Shield className='w-3.5 h-3.5' />}
          Check in
        </button>
      </div>
    </Card>
  );
}

function MockMoriCard() {
  const [checking, setChecking] = useState(false);
  const [last, setLast] = useState(mori.lastCheckIn);

  const checkIn = () => {
    setChecking(true);
    setTimeout(() => {
      setChecking(false);
      setLast(`Today, ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
    }, 600);
  };

  return (
    <Card slot='mori' title='Monkey Mori' icon={<Shield className='w-4 h-4 text-brand' />} source='monkey-mori' logo='/logos/projects/monkey-mori.png' mock>
      <div className='flex items-center gap-2 mb-1'>
        <span className='w-2 h-2 rounded-full bg-emerald-500' />
        <span className='font-mono text-lg font-bold text-emerald-700'>{mori.status}</span>
      </div>
      <p className='font-mono text-xs text-zinc-600'>
        Last check-in: <span className='text-zinc-900 font-semibold'>{last}</span>
      </p>
      <p className='font-mono text-xs text-zinc-500 mt-0.5'>Next reminder in {mori.nextReminderInDays} days</p>
      <div className='mt-auto pt-4 flex flex-wrap items-center justify-between gap-2'>
        <span className='font-mono text-[11px] text-zinc-500 flex items-center gap-1 whitespace-nowrap'>
          <Check className='w-3 h-3 text-emerald-600' /> Job ran {mori.jobLastRun}
        </span>
        <button
          onClick={checkIn}
          disabled={checking}
          className='rounded-full flex gap-1.5 items-center whitespace-nowrap bg-black hover:bg-brand py-2 px-4 text-white text-xs font-mono font-semibold transition-colors cursor-pointer disabled:opacity-50'
        >
          {checking ? <RefreshCw className='w-3.5 h-3.5 animate-spin' /> : <Shield className='w-3.5 h-3.5' />}
          Check in
        </button>
      </div>
    </Card>
  );
}

const DAY_MS = 1000 * 60 * 60 * 24;

function HabitCard({ live }: { live: HabitSummary[] | null }) {
  const hidden = useHidden();
  if (live) return <LiveHabitCard habits={live} />;
  const pct = Math.min(100, Math.round((habit.days / habit.best) * 100));
  return (
    <Card slot='habits' title='Consistency' icon={<Flame className='w-4 h-4 text-yellow' />} source='handyfor.me' logo='/logos/projects/handyforme.png' mock>
      <p className='font-mono text-xs text-zinc-500'>{hidden ? MASK : habit.label}</p>
      <p className='font-mono text-5xl font-bold text-zinc-950 tracking-tight mt-1'>{habit.days}</p>
      <div className='mt-auto pt-4'>
        <div className='h-1.5 rounded-full bg-gray-100 overflow-hidden'>
          <div className='h-full bg-yellow' style={{ width: `${pct}%` }} />
        </div>
        <p className='font-mono text-[11px] text-zinc-500 mt-1.5'>
          Since {habit.since} · Best: {habit.best} days ({habit.best - habit.days} to beat it)
        </p>
      </div>
    </Card>
  );
}

// Up to 3 habits from HandyFor.me, one row each: current streak vs best.
function LiveHabitCard({ habits }: { habits: HabitSummary[] }) {
  const hidden = useHidden();
  const [now] = useState(() => Date.now()); // fixed at mount, so render stays pure
  return (
    <Card slot='habits' title='Consistency' icon={<Flame className='w-4 h-4 text-yellow' />} source='handyfor.me' logo='/logos/projects/handyforme.png'>
      {habits.length === 0 ? (
        <p className='font-mono text-xs text-zinc-500'>No habits tracked in HandyFor.me yet.</p>
      ) : (
        <ul className='space-y-3'>
          {habits.map((h) => {
            const started = new Date(h.streakStartedAt);
            const days = Math.floor(Math.max(0, now - started.getTime()) / DAY_MS);
            const best = Math.max(days, h.bestPastDays);
            const isBest = days >= h.bestPastDays && h.resets > 0;
            const pct = best ? Math.min(100, Math.round((days / best) * 100)) : 100;
            return (
              <li key={h.id}>
                <div className='flex items-baseline justify-between gap-2'>
                  <span className='font-mono text-xs text-zinc-700 truncate' title={hidden ? undefined : h.name}>
                    {hidden ? MASK : h.name}
                  </span>
                  <span className='font-mono text-xl font-bold text-zinc-950 tabular-nums shrink-0'>
                    {days}
                    <span className='text-[10px] text-zinc-500 font-medium ml-0.5'>d</span>
                  </span>
                </div>
                <div className='h-1.5 rounded-full bg-gray-100 overflow-hidden mt-1'>
                  <div className='h-full' style={{ width: `${pct}%`, backgroundColor: h.color ?? undefined }} />
                </div>
                <p className='font-mono text-[10px] text-zinc-500 mt-1'>
                  Since {started.toLocaleDateString('en-CA', { month: 'short', day: 'numeric', timeZone: 'America/Toronto', ...(started.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) })}
                  {h.resets === 0
                    ? ' · no resets yet'
                    : isBest
                      ? ' · personal best'
                      : ` · best ${best}d (${best - days} to beat it)`}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function NetWorthCard({ live }: { live: NetWorthSummary | null }) {
  const isMock = !live;
  const value = live ? live.value : netWorth.value;
  const currency = live ? live.currency : netWorth.currency;
  const change = live ? live.changeMonth : netWorth.changeMonth;
  const changePct = live ? live.changeMonthPct : netWorth.changeMonthPct;
  const history = live ? live.history.map((h) => h.value) : netWorth.history;
  const up = change >= 0;
  const whole = (n: number) => Math.round(Math.abs(n)).toLocaleString('en-CA');
  const hidden = useHidden();
  if (hidden) {
    return (
      <Card slot='networth' title='Net worth' icon={<Wallet className='w-4 h-4 text-emerald-700' />} source='trezo' logo='/logos/projects/trezo.png' mock={isMock}>
        <p className='font-mono text-3xl font-bold text-zinc-300 tracking-tight'>
          {'$' + MASK}
          <span className='text-sm font-medium ml-1'>{currency}</span>
        </p>
        <p className='font-mono text-xs mt-1 text-zinc-400'>{MASK} this month</p>
        <div className='mt-auto pt-3 h-12 flex items-center justify-center font-mono text-[10px] text-zinc-400'>
          <EyeOff className='w-3.5 h-3.5 mr-1' /> Hidden
        </div>
        <p className='font-mono text-[10px] text-zinc-500 mt-1'>Last 12 months</p>
      </Card>
    );
  }
  return (
    <Card slot='networth' title='Net worth' icon={<Wallet className='w-4 h-4 text-emerald-700' />} source='trezo' logo='/logos/projects/trezo.png' mock={isMock}>
      <p className='font-mono text-3xl font-bold text-zinc-950 tracking-tight'>
        ${whole(value)}
        <span className='text-sm text-zinc-500 font-medium ml-1'>{currency}</span>
      </p>
      <p className={`font-mono text-xs mt-1 flex items-center gap-1 ${up ? 'text-emerald-700' : 'text-brand'}`}>
        {up ? <TrendingUp className='w-3.5 h-3.5' /> : <TrendingDown className='w-3.5 h-3.5' />}
        {up ? '+' : '−'}${whole(change)} ({up ? '+' : '−'}{Math.abs(changePct)}%) this month
      </p>
      {history.length > 1 && <Sparkline values={history} className='mt-auto pt-3 w-full h-12 text-emerald-600' />}
      <p className='font-mono text-[10px] text-zinc-500 mt-1'>
        Last 12 months{live ? ` · as of ${formatDate(live.asOf).replace(/, \d{4}$/, '')}` : ''}
      </p>
    </Card>
  );
}

const monthDay = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function CalendarCard({ todayIndex, live }: { todayIndex: number; live: CalendarWeek | null }) {
  const label = live ? `${monthDay(live.weekStart)} – ${monthDay(addDays(live.weekStart, 6))}` : weekLabel;
  const items = live
    ? live.events.map((e) => ({ ...e, day: daysBetween(live.weekStart, e.date) }))
    : calendar;
  return (
    <Card slot='calendar'
      title={`This week · ${label}`}
      icon={<CalendarDays className='w-4 h-4 text-blue' />}
      action={
        <a
          href='https://calendar.google.com/calendar/r/week'
          target='_blank'
          rel='noopener noreferrer'
          title='Open Google Calendar in a new tab'
          aria-label='Open Google Calendar in a new tab'
          className='shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-gray-200 hover:border-black bg-white text-[11px] font-mono text-zinc-700 hover:text-black transition-colors'
        >
          <span className='sm:hidden'>Open</span>
          <span className='hidden sm:inline'>Google Calendar</span>
          <ExternalLink className='w-3 h-3' />
        </a>
      }
      mock={!live}
      className='lg:col-span-2'
    >
      <div className='grid grid-cols-1 sm:grid-cols-7 gap-2 wall:flex-1 wall:min-h-0 wall:auto-rows-[minmax(0,1fr)]'>
        {DAYS.map((d, i) => {
          const events = items.filter((e) => e.day === i);
          const isToday = i === todayIndex;
          return (
            <div
              key={d}
              className={`rounded-sm border p-2 min-h-24 wall:min-h-0 wall:overflow-y-auto ${isToday ? 'border-black bg-gray-50' : 'border-gray-100'}`}
            >
              <p className={`font-mono text-[11px] font-semibold mb-2 ${isToday ? 'text-black' : 'text-zinc-500'}`}>
                {d}
                {isToday && <span className='ml-1 text-brand'>·</span>}
              </p>
              <div className='space-y-1.5'>
                {events.map((e) => (
                  <div
                    key={e.time + e.title}
                    className={`rounded-sm px-1.5 py-1 border-l-2 ${
                      e.kind === 'influency' ? 'border-green-600 bg-green-50' : e.kind === 'tomato' ? 'border-blue bg-blue-50' : 'border-brand bg-red-50'
                    }`}
                  >
                    <p className='font-mono text-[10px] text-zinc-500'>{e.time || 'All day'}</p>
                    <p className='font-mono text-[11px] text-zinc-900 leading-tight'>
                      {e.kind === 'influency' ? e.host : e.title}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className='flex flex-wrap gap-4 mt-3 font-mono text-[11px] text-zinc-500'>
        <span className='flex items-center gap-1.5'>
          <span className='w-2.5 h-2.5 rounded-sm bg-blue' /> Events (Main Calendar)
        </span>
        <span className='flex items-center gap-1.5'>
          <span className='w-2.5 h-2.5 rounded-sm bg-brand' /> To do
        </span>
        <span className='flex items-center gap-1.5'>
          <span className='w-2.5 h-2.5 rounded-sm bg-green-600' /> InFluency (Silvia, Pnina, Monico, Hanna)
        </span>
      </div>
    </Card>
  );
}

function PracticeCard({ initial, today }: { initial: Record<string, string[]>; today: string }) {
  const persist = usePersist();
  const [checkIns, setCheckIns] = useState(initial);
  const [monthOpen, setMonthOpen] = useState(false);

  const toggle = (practiceId: string, day: string) => {
    const days = checkIns[practiceId] ?? [];
    const done = !days.includes(day);
    setCheckIns((prev) => ({
      ...prev,
      [practiceId]: done ? [...(prev[practiceId] ?? []), day] : (prev[practiceId] ?? []).filter((d) => d !== day),
    }));
    persist(() => setCheckIn(practiceId, day, done));
  };

  return (
    <Card
      slot='practice'
      title='Daily practice'
      icon={<Target className='w-4 h-4 text-brand' />}
      source='check-ins'
      action={
        <button
          onClick={() => setMonthOpen(true)}
          aria-haspopup='dialog'
          className='flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-gray-200 hover:border-black bg-white text-[11px] font-mono text-zinc-700 hover:text-black transition-colors cursor-pointer'
        >
          <CalendarDays className='w-3.5 h-3.5' /> Month
        </button>
      }
    >
      {monthOpen && <PracticeMonth checkIns={checkIns} today={today} onToggle={toggle} onClose={() => setMonthOpen(false)} />}
      {/* Two columns when the card is wide enough, filled top to bottom; there, 'best' moves to the tooltip. */}
      <div className='@container'>
      <ul
        style={{ '--rows': Math.ceil(PRACTICES.length / 2) } as React.CSSProperties}
        className='grid grid-cols-1 @sm:grid-cols-2 @sm:grid-flow-col @sm:grid-rows-[repeat(var(--rows),auto)] gap-x-5 gap-y-3 @sm:gap-y-2'
      >
        {PRACTICES.map((p) => {
          const { last7, streak, best, unit, thisWeek } = practiceStats(checkIns[p.id] ?? [], today, p.perWeek);
          const doneToday = last7[6];
          return (
            <li key={p.id} className='flex items-center gap-3 min-w-0 @sm:gap-2.5'>
              <button
                onClick={() => toggle(p.id, today)}
                title={doneToday ? 'Undo today' : 'Mark today'}
                aria-pressed={doneToday}
                className={`w-7 h-7 shrink-0 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                  doneToday ? 'bg-black border-black text-white' : 'border-gray-300 text-transparent hover:border-black'
                }`}
              >
                <Check className='w-3.5 h-3.5' />
              </button>
              <div className='flex-1 min-w-0'>
                <p className='font-mono text-xs text-zinc-900 font-semibold truncate' title={p.label}>{p.label}</p>
                <div className='flex items-center justify-between gap-2 mt-0.5'>
                  <div className='flex gap-1'>
                    {last7.map((v, i) => {
                      const day = addDays(today, i - 6);
                      return (
                        <button
                          key={day}
                          onClick={() => toggle(p.id, day)}
                          title={`${shortDay(day)}: ${v ? 'done (click to undo)' : 'missed (click to fill in)'}`}
                          aria-label={`${p.label}, ${shortDay(day)}`}
                          className={`w-3 h-1.5 rounded-full cursor-pointer hover:ring-1 hover:ring-zinc-400 ${v ? 'bg-emerald-500' : 'bg-gray-200'}`}
                        />
                      );
                    })}
                  </div>
                  <p title={`Streak: ${streak} ${unit}${streak === 1 ? '' : 's'} in a row${unit === 'week' ? ' on target' : ''}, best ${best}. This week: ${thisWeek} of ${p.perWeek}`} className='font-mono text-xs font-bold text-zinc-950 flex items-center gap-1 shrink-0'>
                    <span className='text-[10px] font-normal text-zinc-500 @sm:hidden'>best {best}{unit === 'week' ? 'w' : ''}</span>
                    <Flame className={`w-3.5 h-3.5 ${streak > 0 ? 'text-yellow' : 'text-zinc-300'}`} />
                    {streak}{unit === 'week' ? 'w' : ''}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      </div>
    </Card>
  );
}

// Reusable link menu: grouped links, closes on outside click or Esc.
// Every link opens a new tab, so the dashboard stays open in its own.
function LinkMenu({
  label,
  icon,
  groups,
  showCount = false,
  compact = false,
}: {
  label: string;
  icon: React.ReactNode;
  groups: LinkGroup[];
  showCount?: boolean;
  compact?: boolean; // icon and count only on phones
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className='relative'>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup='menu'
        aria-label={compact ? label : undefined}
        className='shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-gray-200 hover:border-black bg-white text-[11px] font-mono text-zinc-700 hover:text-black transition-colors cursor-pointer'
      >
        {icon}
        <span className={compact ? 'hidden sm:inline whitespace-nowrap' : undefined}>{label}</span>
        {showCount && <span className='text-zinc-500'>{groups.reduce((n, g) => n + g.links.length, 0)}</span>}
        <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          role='menu'
          className='absolute right-0 top-full mt-1.5 z-50 w-60 max-h-[70vh] overflow-y-auto rounded-sm border border-gray-200 bg-white shadow-md py-1'
        >
          {groups
            .filter((g) => g.links.length > 0)
            .map((g, gi) => (
              <div key={g.label} role='group' aria-label={g.label} className={gi > 0 ? 'border-t border-gray-100 mt-1 pt-1' : ''}>
                {groups.length > 1 && (
                  <p className='px-3 pt-1.5 pb-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500'>{g.label}</p>
                )}
                {g.links.map((l) => (
                  <a
                    key={l.url}
                    role='menuitem'
                    href={l.url}
                    target='_blank'
                    rel='noopener noreferrer'
                    onClick={() => setOpen(false)}
                    className='flex items-center justify-between gap-2 px-3 py-2 font-mono text-xs text-zinc-800 hover:bg-gray-50 hover:text-black'
                  >
                    {l.title}
                    <ExternalLink className='w-3 h-3 text-zinc-500 shrink-0' />
                  </a>
                ))}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

function EnglishCard({ live }: { live: EnglishSummary | null }) {
  const data = live ?? english;
  const best = [...data.games].sort((a, b) => b.now - b.before - (a.now - a.before))[0];
  return (
    <Card slot='english'
      title='English progress'
      icon={<Languages className='w-4 h-4 text-blue' />}
      source='english-coach'
      sourceOnPhone={false}
      mock={!live}
      action={
        <div className='flex items-center gap-2'>
          <a
            href={englishCommandsUrl}
            target='_blank'
            rel='noopener noreferrer'
            title='Open the game commands in a new tab'
            aria-label='Open the game commands in a new tab'
            className='shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-gray-200 hover:border-black bg-white text-[11px] font-mono text-zinc-700 hover:text-black transition-colors'
          >
            <Terminal className='w-3.5 h-3.5' />
            Commands
            <ExternalLink className='hidden sm:block w-3 h-3' />
          </a>
          <LinkMenu
            label='Cheat sheets'
            icon={<BookOpen className='w-3.5 h-3.5' />}
            groups={[{ label: 'English', links: cheatSheets }]}
            showCount
            compact
          />
        </div>
      }
      className='lg:col-span-2'
    >
      {best && best.now > best.before && (
        <div className='rounded-sm bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 mb-4 flex items-center gap-2'>
          <Trophy className='w-4 h-4 text-emerald-700 shrink-0' />
          <p className='font-mono text-xs text-emerald-900'>
            <span className='font-semibold'>{best.label}</span> went from {best.before}% to {best.now}% correct.
            Biggest jump so far.
          </p>
        </div>
      )}

      <div className='grid grid-cols-3 gap-3 mb-5'>
        {[
          { n: data.totalAnswers.toLocaleString('en-CA'), l: 'answers' },
          { n: data.daysPracticed, l: 'days practiced' },
          { n: `${data.mistakesRetired}/${data.mistakesActive + data.mistakesRetired}`, l: 'real mistakes retired' },
        ].map((s) => (
          <div key={s.l} className='rounded-sm bg-gray-50 border border-gray-100 p-3'>
            <p className='font-mono text-xl font-bold text-zinc-950'>{s.n}</p>
            <p className='font-mono text-[10px] text-zinc-500'>{s.l}</p>
          </div>
        ))}
      </div>

      <ul className='space-y-3'>
        {data.games.map((g) => {
          const delta = g.now - g.before;
          const sheet = cheatSheets.find((s) => s.gameId === g.id);
          return (
            <li key={g.id}>
              <div className='flex items-center justify-between font-mono text-xs mb-1'>
                <span className='text-zinc-900 font-semibold flex items-center gap-1.5'>
                  {g.label}
                  {sheet && (
                    <a
                      href={sheet.url}
                      target='_blank'
                      rel='noopener noreferrer'
                      title={`Open cheat sheet: ${sheet.title}`}
                      aria-label={`Open cheat sheet: ${sheet.title}`}
                      className='text-zinc-500 hover:text-blue transition-colors'
                    >
                      <BookOpen className='w-3.5 h-3.5' />
                    </a>
                  )}
                </span>
                <span className='text-zinc-500'>
                  {g.now}%{' '}
                  <span className={delta > 0 ? 'text-emerald-700' : delta < 0 ? 'text-zinc-500' : 'text-zinc-500'}>
                    ({delta > 0 ? '+' : ''}
                    {delta})
                  </span>
                </span>
              </div>
              <div className='relative h-2'>
                <div className='absolute inset-0 rounded-full bg-gray-100 overflow-hidden'>
                  <div className='h-full bg-blue/80' style={{ width: `${g.now}%` }} />
                </div>
                {/* Older score: taller than the bar, so it shows on blue and on grey */}
                <div
                  className='absolute -inset-y-0.5 w-0.5 -translate-x-1/2 bg-zinc-950'
                  style={{ left: `${g.before}%` }}
                  title={`Older half: ${g.before}%`}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <p className='font-mono text-[10px] text-zinc-500 mt-3'>
        Line: older half of your answers · Bar: recent half
        {live && <> · Synced {syncedLabel(live.syncedAt)}</>}
      </p>
    </Card>
  );
}

function AddTask({ onAdd }: { onAdd: (text: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  if (!editing) {
    return (
      <button
        onClick={() => setEditing(true)}
        className='w-full text-left px-2 py-1.5 rounded-sm font-mono text-[11px] text-zinc-500 hover:text-black hover:bg-white transition-colors cursor-pointer flex items-center gap-1'
      >
        <Plus className='w-3 h-3' /> Add
      </button>
    );
  }
  const submit = () => {
    if (text.trim()) onAdd(text.trim());
    setText('');
    setEditing(false);
  };
  return (
    <input
      autoFocus
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={submit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') submit();
        if (e.key === 'Escape') {
          e.preventDefault(); // only leaves this field, not the expanded board
          setText('');
          setEditing(false);
        }
      }}
      placeholder='New task...'
      className='w-full px-2 py-1.5 rounded-sm bg-white border border-black font-mono text-[11px] text-zinc-900 focus:outline-none'
    />
  );
}

// Ticket colors: red = urgent, yellow = important.
const PRIORITY_LOOK: Record<Priority, string> = {
  urgent: 'bg-red-100 border-red-300 hover:border-red-500',
  important: 'bg-yellow-100 border-yellow-400 hover:border-yellow-600',
};

type TaskField = 'text' | 'nextStep';

const editFieldClass =
  'w-full field-sizing-content resize-none rounded-sm bg-white font-mono leading-snug outline outline-1 outline-offset-2 outline-black';

// Inline ticket editor: the task and its next step. Enter or clicking away saves both, Escape cancels.
function EditTask({
  task,
  focus,
  onSave,
  onClose,
}: {
  task: BoardTask;
  focus: TaskField;
  onSave: (text: string, nextStep: string) => void;
  onClose: () => void;
}) {
  const finished = useRef(false); // closing also blurs the field: finish only once
  const textRef = useRef<HTMLTextAreaElement>(null);
  const nextRef = useRef<HTMLTextAreaElement>(null);
  const savedNext = task.nextStep ?? '';

  const finish = (save: boolean) => {
    if (finished.current) return;
    finished.current = true;
    const clean = (el: HTMLTextAreaElement | null) => (el?.value ?? '').replace(/\s+/g, ' ').trim();
    const text = clean(textRef.current) || task.text; // a ticket can't be empty
    const nextStep = clean(nextRef.current);
    if (save && (text !== task.text || nextStep !== savedNext)) onSave(text, nextStep);
    onClose();
  };
  const cursorToEnd = (e: React.FocusEvent<HTMLTextAreaElement>) => {
    const end = e.currentTarget.value.length;
    e.currentTarget.setSelectionRange(end, end);
  };

  return (
    <div
      className='flex-1 min-w-0 flex flex-col gap-2.5'
      onBlur={(e) => {
        // Moving between the two fields keeps the editor open.
        if (!e.currentTarget.contains(e.relatedTarget)) finish(true);
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key !== 'Enter' && e.key !== 'Escape') return;
        e.preventDefault();
        finish(e.key === 'Enter');
      }}
    >
      <textarea
        ref={textRef}
        autoFocus={focus === 'text'}
        defaultValue={task.text}
        maxLength={TASK_MAX}
        aria-label='Edit task'
        onFocus={cursorToEnd}
        className={`${editFieldClass} text-[11px] text-zinc-900`}
      />
      <textarea
        ref={nextRef}
        autoFocus={focus === 'nextStep'}
        defaultValue={savedNext}
        maxLength={TASK_MAX}
        aria-label='Next step'
        placeholder='Next step...'
        onFocus={cursorToEnd}
        className={`${editFieldClass} text-[10px] text-zinc-700 placeholder:text-zinc-500`}
      />
    </div>
  );
}

// The whole board in a large window, so every column can be read at once.
function ExpandedBoard({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const saveError = useContext(SaveErrorContext);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className='m-auto w-[calc(100%-2rem)] max-w-[2400px] max-h-[calc(100dvh-2rem)] open:flex flex-col rounded-sm border border-gray-200 bg-white shadow-lg backdrop:bg-black/40'
    >
      <div className='p-5 sm:p-6 flex flex-col flex-1 min-h-0'>
        <header className='flex items-center justify-between gap-3 mb-4'>
          <h2 className='font-mono text-sm font-bold text-zinc-900 flex items-center gap-2'>
            <Target className='w-4 h-4 text-brand' />
            {title}
          </h2>
          <button
            onClick={() => ref.current?.close()}
            aria-label='Close'
            className='p-1.5 rounded-sm border border-gray-200 text-zinc-800 cursor-pointer hover:border-black'
          >
            <X className='w-3.5 h-3.5' />
          </button>
        </header>
        {saveError && (
          <p role='alert' className='mb-3 rounded-sm border border-red-200 bg-red-50 px-3 py-2 font-mono text-xs text-brand'>
            {SAVE_ERROR}
          </p>
        )}
        {children}
      </div>
    </dialog>
  );
}

function FocusSection({ initial, today }: { initial: BoardTask[]; today: TodayInfo }) {
  const persist = usePersist();
  const [tasks, setTasks] = useState<BoardTask[]>(initial);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overLane, setOverLane] = useState<Lane | null>(null);
  const lists = useRef<Partial<Record<Lane, HTMLDivElement | null>>>({});
  const addedTo = useRef<Lane | null>(null);

  // New tickets go last: bring them into view when the list scrolls.
  useEffect(() => {
    const list = addedTo.current && lists.current[addedTo.current];
    addedTo.current = null;
    if (list) list.scrollTop = list.scrollHeight;
  }, [tasks]);
  const [editId, setEditId] = useState<string | null>(null);
  const [editField, setEditField] = useState<TaskField>('text');
  const startEdit = (id: string, field: TaskField = 'text') => {
    setEditField(field);
    setEditId(id);
  };

  // Expanded view: null when closed. `card` keeps the card's height while its columns are away.
  const [expanded, setExpanded] = useState<{ card: number; width: number; height: number } | null>(null);
  const lanesRef = useRef<HTMLDivElement>(null);
  const expand = () => {
    setEditId(null);
    setExpanded({ card: lanesRef.current?.offsetHeight ?? 0, width: window.innerWidth, height: window.innerHeight });
  };

  const move = (id: string, lane: Lane) => {
    const task = tasks.find((t) => t.id === id);
    if (!task || task.lane === lane) return;
    // Moved tasks go to the bottom of their new lane, same as the saved order.
    setTasks((prev) => [...prev.filter((t) => t.id !== id), { ...task, lane }]);
    persist(() => moveTaskAction(id, lane));
  };
  const setDone = (id: string, done: boolean) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, doneOn: done ? shortDay(today.date) : undefined, lane: done ? t.lane : 'today' } : t
      )
    );
    persist(() => setTaskDoneAction(id, done));
  };
  const add = (lane: Lane, text: string) => {
    const id = newId();
    addedTo.current = lane;
    setTasks((prev) => [...prev, { id, text, lane }]);
    persist(() => addTaskAction(id, text, lane));
  };
  const edit = (id: string, text: string, nextStep: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, text, nextStep: nextStep || undefined } : t)));
    persist(() => editTaskAction(id, text, nextStep));
  };
  const setPriority = (id: string, priority: Priority | null) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, priority: priority ?? undefined } : t)));
    persist(() => setTaskPriorityAction(id, priority));
  };
  const remove = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    persist(() => deleteTaskAction(id));
  };

  const open = tasks.filter((t) => !t.doneOn);
  const done = tasks.filter((t) => t.doneOn);

  const title = `Focus board · Week ${today.isoWeek}`;
  // A column that would not fit in the window shows its tickets in two columns (about 44px each).
  const splits = (count: number) =>
    !!expanded && expanded.width >= 1200 && count * 44 > expanded.height - 210;

  const lanes = (
    <div
      ref={lanesRef}
      className={`grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 ${
        expanded ? 'min-h-0 grid-rows-[minmax(0,1fr)]' : 'wall:min-h-0 wall:auto-rows-[minmax(0,1fr)]'
      }`}
    >
      {LANES.map((lane) => {
        const items = open.filter((t) => t.lane === lane.id);
        const over = lane.id === 'today' && items.length > TODAY_LIMIT;
        return (
          <div
            key={lane.id}
            onDragOver={(e) => {
              e.preventDefault();
              setOverLane(lane.id);
            }}
            onDragLeave={() => setOverLane((l) => (l === lane.id ? null : l))}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData('text/plain') || dragId;
              if (id) move(id, lane.id);
              setDragId(null);
              setOverLane(null);
            }}
            className={`rounded-sm border p-2 flex flex-col gap-1.5 transition-colors ${expanded ? 'min-h-0' : 'min-h-40 wall:min-h-0'} ${
              overLane === lane.id ? 'border-black bg-gray-100' : 'border-gray-100 bg-gray-50'
            }`}
          >
            <div className='flex items-center justify-between px-1 pt-0.5 pb-1'>
              <span className='font-mono text-[11px] font-semibold text-zinc-700 uppercase tracking-wider'>
                {lane.label}
              </span>
              <span className={`font-mono text-[10px] ${over ? 'text-amber-600 font-semibold' : 'text-zinc-500'}`}>
                {lane.id === 'today' ? `${items.length}/${TODAY_LIMIT}` : items.length}
              </span>
            </div>
            {/* Scrolls on the wall layout and when expanded; Add stays visible below it */}
            <div
              ref={(el) => {
                lists.current[lane.id] = el;
              }}
              className={
                expanded
                  ? 'min-h-0 overflow-y-auto [scrollbar-width:thin]'
                  : 'wall:min-h-0 wall:overflow-y-auto wall:[scrollbar-width:thin]'
              }
            >
              {/* Own wrapper: text columns inside a scroller would overflow sideways */}
              <div
                className={
                  splits(items.length)
                    ? 'columns-2 gap-1.5 *:mb-1.5 *:break-inside-avoid'
                    : 'flex flex-col gap-1.5'
                }
              >
              {items.map((t) => (
                <div
                  key={t.id}
                  draggable={editId !== t.id}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', t.id);
                    e.dataTransfer.effectAllowed = 'move';
                    setDragId(t.id);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setOverLane(null);
                  }}
                  className={`group relative border rounded-sm px-2 py-2 flex items-start gap-2 cursor-grab active:cursor-grabbing shadow-2xs ${
                    t.priority ? PRIORITY_LOOK[t.priority] : 'bg-white border-gray-200 hover:border-zinc-400'
                  } ${
                    dragId === t.id ? 'opacity-40' : ''
                  }`}
                >
                  <input
                    type='checkbox'
                    checked={false}
                    onChange={() => setDone(t.id, true)}
                    aria-label={`Mark "${t.text}" done`}
                    className='mt-0.5 accent-black cursor-pointer shrink-0'
                  />
                  {editId === t.id ? (
                    <EditTask
                      task={t}
                      focus={editField}
                      onSave={(text, nextStep) => edit(t.id, text, nextStep)}
                      onClose={() => setEditId(null)}
                    />
                  ) : (
                    <span
                      onDoubleClick={() => startEdit(t.id)}
                      title='Double-click to edit'
                      className={`font-mono text-[11px] text-zinc-900 leading-snug flex-1 min-w-0 wrap-anywhere ${expanded ? 'wall:text-sm' : ''}`}
                    >
                      {t.priority && <span className='sr-only'>{t.priority}: </span>}
                      {t.text}
                      {t.nextStep && (
                        <span
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            startEdit(t.id, 'nextStep');
                          }}
                          className={`block mt-1 text-[10px] text-zinc-600 ${expanded ? 'wall:text-xs' : ''}`}
                        >
                          → Next: {t.nextStep}
                        </span>
                      )}
                    </span>
                  )}
                  {/* On wider screens the buttons float over the ticket on hover, so the text keeps the full width. */}
                  <span
                    className={`flex items-center gap-1.5 shrink-0 text-zinc-500 sm:absolute sm:right-1 sm:top-1 sm:rounded-sm sm:border sm:border-gray-200 sm:bg-white sm:px-1.5 sm:py-1 sm:opacity-0 sm:pointer-events-none sm:group-hover:opacity-100 sm:group-hover:pointer-events-auto sm:group-focus-within:opacity-100 sm:group-focus-within:pointer-events-auto transition-opacity ${
                      editId === t.id ? 'hidden' : ''
                    }`}
                  >
                    <button
                      onClick={() => startEdit(t.id)}
                      aria-label={`Edit "${t.text}"`}
                      title='Edit the ticket or its next step'
                      className='hover:text-black cursor-pointer'
                    >
                      <Pencil className='w-3 h-3' />
                    </button>
                    <label className='relative hover:text-black' title='Urgent or important'>
                      <Flag className='w-3 h-3' />
                      <select
                        value={t.priority ?? ''}
                        onChange={(e) => setPriority(t.id, (e.target.value || null) as Priority | null)}
                        aria-label={`Priority of "${t.text}"`}
                        className='absolute inset-0 opacity-0 cursor-pointer'
                      >
                        <option value=''>Normal</option>
                        {PRIORITIES.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    {/* Touch fallback: drag and drop does not work on phones */}
                    <label className='relative hover:text-black' title='Move'>
                      <ArrowRightLeft className='w-3 h-3' />
                      <select
                        value={t.lane}
                        onChange={(e) => move(t.id, e.target.value as Lane)}
                        aria-label={`Move "${t.text}"`}
                        className='absolute inset-0 opacity-0 cursor-pointer'
                      >
                        {LANES.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      onClick={() => remove(t.id)}
                      aria-label={`Delete "${t.text}"`}
                      title='Delete'
                      className='hover:text-brand cursor-pointer'
                    >
                      <X className='w-3 h-3' />
                    </button>
                  </span>
                </div>
              ))}
              </div>
            </div>
            <AddTask onAdd={(text) => add(lane.id, text)} />
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <Card slot='focus'
        title={title}
        icon={<Target className='w-4 h-4 text-brand' />}
        source='private db'
        className='lg:col-span-2'
        action={
          <button
            onClick={expand}
            aria-haspopup='dialog'
            title='See every ticket at once'
            className='hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-gray-200 hover:border-black bg-white text-[11px] font-mono text-zinc-700 hover:text-black transition-colors cursor-pointer'
          >
            <Maximize2 className='w-3.5 h-3.5' /> Expand
          </button>
        }
      >
        {expanded ? <div style={{ minHeight: expanded.card }} className='wall:min-h-0!' /> : lanes}
      </Card>
      {expanded && (
        <ExpandedBoard title={title} onClose={() => setExpanded(null)}>
          {lanes}
        </ExpandedBoard>
      )}
      <DoneCard done={done} onUndo={(id) => setDone(id, false)} />
    </>
  );
}

function DoneCard({ done, onUndo }: { done: BoardTask[]; onUndo: (id: string) => void }) {
  return (
    <Card slot='done' title='Done this week' icon={<Trophy className='w-4 h-4 text-emerald-700' />} source={`${done.length} wins`}>
      {done.length === 0 ? (
        <p className='font-mono text-[11px] text-zinc-500'>Check a task on the board and it lands here.</p>
      ) : (
        <ul className='space-y-1.5'>
          {done.map((t) => (
            <li key={t.id} className='flex items-start gap-2'>
              <button
                onClick={() => onUndo(t.id)}
                title='Undo: back to Today'
                className='mt-0.5 w-4 h-4 shrink-0 rounded-sm bg-emerald-600 text-white flex items-center justify-center hover:bg-zinc-400 cursor-pointer'
              >
                <Check className='w-3 h-3' />
              </button>
              <span className='font-mono text-[11px] text-zinc-800 leading-snug flex-1'>{t.text}</span>
              <span className='font-mono text-[10px] text-zinc-500 shrink-0'>{t.doneOn}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const inputClass =
  'w-full px-2 py-1.5 rounded-sm bg-white border border-gray-300 font-mono text-xs text-zinc-900 focus:outline-none focus:border-black';

function DeadlineForm({
  item,
  onSave,
  onCancel,
  onDelete,
}: {
  item: DeadlineItem;
  onSave: (item: DeadlineItem) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const [draft, setDraft] = useState(item);
  const valid = draft.label.trim() && /^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSave({ ...draft, label: draft.label.trim(), detail: draft.detail.trim() });
      }}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      className='p-3 rounded-sm bg-gray-50 border border-black space-y-2'
    >
      <input
        autoFocus
        value={draft.label}
        onChange={(e) => setDraft({ ...draft, label: e.target.value })}
        placeholder='What (e.g. Passport)'
        maxLength={80}
        aria-label='Deadline name'
        className={inputClass}
      />
      <input
        value={draft.detail}
        onChange={(e) => setDraft({ ...draft, detail: e.target.value })}
        placeholder='Detail (optional)'
        maxLength={120}
        aria-label='Detail'
        className={inputClass}
      />
      <div className='flex gap-2'>
        <input
          type='date'
          value={draft.dueDate}
          onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
          aria-label='Due date'
          className={inputClass}
        />
        <select
          value={draft.repeatYears ?? ''}
          onChange={(e) => setDraft({ ...draft, repeatYears: e.target.value ? Number(e.target.value) : null })}
          aria-label='Repeats'
          className={inputClass}
        >
          <option value=''>One time</option>
          {[1, 2, 3, 4, 5, 10].map((n) => (
            <option key={n} value={n}>
              Every {n === 1 ? 'year' : `${n} years`}
            </option>
          ))}
        </select>
      </div>
      <div className='flex items-center gap-2 pt-1'>
        <button
          type='submit'
          disabled={!valid}
          className='rounded-full bg-black hover:bg-brand disabled:opacity-40 px-3 py-1 text-white text-[11px] font-mono font-semibold cursor-pointer'
        >
          Save
        </button>
        <button type='button' onClick={onCancel} className='px-2 py-1 text-[11px] font-mono text-zinc-600 hover:text-black cursor-pointer'>
          Cancel
        </button>
        {onDelete && (
          <button
            type='button'
            onClick={onDelete}
            className='ml-auto flex items-center gap-1 px-2 py-1 text-[11px] font-mono text-zinc-500 hover:text-brand cursor-pointer'
          >
            <Trash2 className='w-3 h-3' /> Delete
          </button>
        )}
      </div>
    </form>
  );
}

function DeadlinesCard({ initial, today }: { initial: DeadlineItem[]; today: string }) {
  const persist = usePersist();
  const [items, setItems] = useState(initial);
  const [editing, setEditing] = useState<string | null>(null); // id, or 'new'

  const sorted = [...items].sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const save = (item: DeadlineItem) => {
    setItems((prev) => (prev.some((d) => d.id === item.id) ? prev.map((d) => (d.id === item.id ? item : d)) : [...prev, item]));
    setEditing(null);
    persist(() => saveDeadlineAction(item));
  };
  const remove = (id: string) => {
    if (!window.confirm('Delete this deadline?')) return;
    setItems((prev) => prev.filter((d) => d.id !== id));
    setEditing(null);
    persist(() => deleteDeadlineAction(id));
  };
  const renew = (id: string) =>
    persist(
      () => renewDeadlineAction(id),
      (next) => setItems((prev) => prev.map((d) => (d.id === id ? { ...d, dueDate: next } : d)))
    );

  return (
    <Card slot='admin'
      title='Life admin'
      icon={<CalendarDays className='w-4 h-4 text-zinc-500' />}
      source='private db'
      action={
        editing !== 'new' && (
          <button
            onClick={() => setEditing('new')}
            className='flex items-center gap-1 px-2.5 py-1 rounded-full border border-gray-200 hover:border-black bg-white text-[11px] font-mono text-zinc-700 hover:text-black cursor-pointer'
          >
            <Plus className='w-3 h-3' /> Add
          </button>
        )
      }
    >
      <ul className='space-y-2'>
        {editing === 'new' && (
          <li>
            <DeadlineForm
              item={{ id: newId(), label: '', detail: '', dueDate: '', repeatYears: null }}
              onSave={save}
              onCancel={() => setEditing(null)}
            />
          </li>
        )}
        {sorted.length === 0 && editing !== 'new' && (
          <li className='font-mono text-[11px] text-zinc-500'>Nothing yet. Add renewals, filings and appointments here.</li>
        )}
        {sorted.map((d) => {
          if (editing === d.id) {
            return (
              <li key={d.id}>
                <DeadlineForm item={d} onSave={save} onCancel={() => setEditing(null)} onDelete={() => remove(d.id)} />
              </li>
            );
          }
          const left = daysBetween(today, d.dueDate);
          return (
            <li key={d.id} className='group flex items-center justify-between gap-3 p-3 rounded-sm bg-gray-50 border border-gray-100'>
              <button
                onClick={() => setEditing(d.id)}
                title='Edit'
                className='min-w-0 text-left cursor-pointer flex-1'
              >
                <p className='font-mono text-xs font-semibold text-zinc-900 truncate group-hover:underline'>{d.label}</p>
                <p className='font-mono text-[11px] text-zinc-500 truncate'>
                  {d.detail ? `${d.detail} · ` : ''}
                  {formatDate(d.dueDate)}
                  {d.repeatYears ? ` · every ${d.repeatYears === 1 ? 'year' : `${d.repeatYears} years`}` : ''}
                </p>
              </button>
              {d.repeatYears && left <= 180 && (
                <button
                  onClick={() => renew(d.id)}
                  title={`Renewed: move to ${formatDate(addYears(d.dueDate, d.repeatYears))}`}
                  aria-label={`Mark ${d.label} renewed`}
                  className='shrink-0 text-zinc-400 hover:text-emerald-700 cursor-pointer'
                >
                  <RefreshCw className='w-3.5 h-3.5' />
                </button>
              )}
              <span className={`shrink-0 font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${daysLeftStyle(left)}`}>
                {left < 0 ? `${-left}d overdue` : left === 0 ? 'today' : `${left}d left`}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

const money = (n: number) => `$${Math.round(n).toLocaleString('en-CA')}`;

function SpendingCard({ live, today }: { live: SpendingSummary | null; today: string }) {
  // Not connected (no key set or Monkey Business unreachable): show the sample, tagged mock.
  const isMock = !live;
  const monthName = live
    ? new Date(Date.UTC(live.year, live.month - 1, 1)).toLocaleDateString('en-CA', { month: 'long', timeZone: 'UTC' })
    : spending.month;
  const spent = live ? live.spent : spending.spent;
  const budget = live ? live.budget : spending.budget;
  const top = live ? live.top : spending.top;
  const [y, m, d] = today.split('-').map(Number);
  const daysLeft = live ? new Date(Date.UTC(y, m, 0)).getUTCDate() - d : spending.daysLeft;

  const pct = budget > 0 ? Math.round((spent / budget) * 100) : 0;
  const left = budget - spent;
  const over = budget > 0 && left < 0;
  const hidden = useHidden();
  const amount = (n: number) => (hidden ? '$' + MASK : money(n));
  return (
    <Card slot='spending' title='Spending' icon={<Receipt className='w-4 h-4 text-blue' />} source='monkey business' logo='/logos/projects/monkey-business-face.png' mock={isMock}>
      <p className='font-mono text-xs text-zinc-500'>{monthName}</p>
      <p className='font-mono text-3xl font-bold text-zinc-950 tracking-tight mt-1'>
        {amount(spent)}
        {budget > 0 && <span className='text-sm text-zinc-500 font-medium ml-1'>/ {amount(budget)}</span>}
      </p>
      {budget > 0 && (
        <div className='h-1.5 rounded-full bg-gray-100 overflow-hidden mt-3'>
          <div className={`h-full ${over ? 'bg-brand' : 'bg-blue'}`} style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
      )}
      <p className={`font-mono text-[11px] mt-1.5 ${over ? 'text-brand' : 'text-zinc-500'}`}>
        {budget <= 0
          ? 'No budget planned for this month'
          : over
            ? `${amount(-left)} over budget · ${daysLeft} days to go`
            : `${amount(left)} left · ${daysLeft} days to go`}
      </p>
      {live?.lastTransactionDate && (
        <p className='font-mono text-[10px] text-zinc-500 mt-0.5'>
          Last import: {formatDate(live.lastTransactionDate).replace(/, \d{4}$/, '')}
        </p>
      )}
      {top.length > 0 && (
        <ul className='mt-auto pt-3 space-y-1'>
          {top.map((t) => (
            <li key={t.category} className='flex justify-between gap-2 font-mono text-[11px]'>
              <span className='text-zinc-600 truncate'>{t.category}</span>
              <span className='text-zinc-900 font-semibold shrink-0'>{amount(t.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function ScratchpadCard({ initial, live }: { initial: string; live: boolean }) {
  const persist = usePersist();
  const [text, setText] = useState(initial);
  const [status, setStatus] = useState<'saved' | 'typing' | 'saving'>('saved');
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(initial);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const value = latest.current;
    setStatus('saving');
    persist(() => saveScratchpad(value), () => latest.current === value && setStatus('saved'));
    if (!live) setStatus('saved');
  }, [persist, live]);

  // Save after a short pause in typing, and when leaving the page.
  const onChange = (value: string) => {
    setText(value);
    latest.current = value;
    setStatus('typing');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
  };
  useEffect(() => {
    const onHide = () => timer.current && flush();
    window.addEventListener('pagehide', onHide);
    return () => window.removeEventListener('pagehide', onHide);
  }, [flush]);

  return (
    <Card slot='scratchpad'
      title='Scratchpad'
      icon={<StickyNote className='w-4 h-4 text-zinc-500' />}
      source={!live ? 'not saved (mock)' : status === 'saved' ? 'saved' : 'saving...'}
    >
      <textarea
        data-autosaves
        value={text}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => timer.current && flush()}
        placeholder='Quick notes, synced between phone and laptop...'
        rows={5}
        maxLength={20000}
        className='w-full flex-1 p-3 rounded-sm bg-gray-50 border border-gray-200 text-xs font-mono text-zinc-900 focus:bg-white focus:outline-none focus:border-black resize-y placeholder:text-zinc-400'
      />
      <div className='flex justify-end mt-2'>
        <button
          onClick={() => {
            navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className='flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-gray-200 hover:border-black text-xs font-mono text-zinc-700 cursor-pointer'
        >
          {copied ? <Check className='w-3.5 h-3.5 text-emerald-600' /> : <Copy className='w-3.5 h-3.5' />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </Card>
  );
}

const WEATHER_ICONS = {
  clear: Sun,
  partly: CloudSun,
  cloudy: Cloud,
  rain: CloudRain,
  snow: CloudSnow,
  storm: CloudLightning,
  fog: CloudFog,
};

function WeatherStrip({ weather }: { weather: WeatherNow | null }) {
  if (!weather) return null;
  const Icon = WEATHER_ICONS[weather.condition];
  return (
    <div className='flex items-center gap-4 font-mono text-zinc-600' aria-label='Current weather in Ottawa'>
      <span className='flex items-center gap-2' title={`Ottawa · ${weather.summary}`}>
        <Icon className='w-6 h-6 text-zinc-800' strokeWidth={1.5} />
        <span className='text-2xl font-bold text-zinc-950 tracking-tight'>{weather.tempC}°</span>
      </span>
      <span className='h-6 w-px bg-gray-200' />
      <span className='text-[11px] leading-tight'>
        <span className='block text-zinc-500 uppercase tracking-wider text-[10px]'>Feels like</span>
        <span className='text-zinc-900 font-semibold'>{weather.feelsLikeC}°</span>
      </span>
      <span className='text-[11px] leading-tight'>
        <span className='block text-zinc-500 uppercase tracking-wider text-[10px]'>Wind</span>
        <span className='text-zinc-900 font-semibold flex items-center gap-1'>
          <Wind className='w-3 h-3' />
          {weather.windKmh} km/h {weather.windDir}
        </span>
      </span>
    </div>
  );
}

// "/crypto-goals" → "Crypto goals"
const featureName = (path: string) => {
  const name = path.split('/').filter(Boolean).join(' · ').replace(/-/g, ' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
};

const TRAFFIC_SITES: {
  id: Site;
  name: string;
  logo?: string;
  pagesTitle: string;
  pageName: (path: string) => string;
  highlight: string;
}[] = [
  { id: 'portfolio', name: 'fkodama.com', pagesTitle: 'Top pages', pageName: (p) => p, highlight: 'visits from LinkedIn' },
  { id: 'trezo', name: 'trezo.app', logo: '/logos/projects/trezo.png', pagesTitle: 'Top features', pageName: featureName, highlight: 'sign-in page views' },
];

function TrafficCard({ data }: { data: Record<Site, SiteTraffic | null> }) {
  return (
    <Card slot='traffic' title='Traffic' icon={<Globe className='w-4 h-4 text-blue' />} source='google analytics · 7 days' className='lg:col-span-2'>
      <div className='grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-0 sm:divide-x divide-gray-100 flex-1'>
        {TRAFFIC_SITES.map((site) => (
          <TrafficHalf key={site.id} site={site} data={data[site.id]} />
        ))}
      </div>
    </Card>
  );
}

function TrafficHalf({ site, data }: { site: (typeof TRAFFIC_SITES)[number]; data: SiteTraffic | null }) {
  const heading = (
    <h3 className='font-mono text-xs font-bold text-zinc-900 flex items-center gap-1.5 mb-3'>
      {site.logo ? (
        <Image src={site.logo} alt='' width={16} height={16} className='w-4 h-4 rounded-sm object-contain' />
      ) : (
        <Globe className='w-3.5 h-3.5 text-zinc-500' />
      )}
      {site.name}
    </h3>
  );
  const half = 'min-w-0 flex flex-col sm:first:pr-5 sm:last:pl-5';

  if (!data) {
    return (
      <div className={half}>
        {heading}
        <p className='flex-1 rounded-sm border border-dashed border-gray-200 bg-gray-50 p-4 flex items-center justify-center text-center font-mono text-[11px] text-zinc-500'>
          Google Analytics isn&apos;t answering. Trying again soon.
        </p>
      </div>
    );
  }

  const delta = data.visitorsPrev7d ? Math.round(((data.visitors7d - data.visitorsPrev7d) / data.visitorsPrev7d) * 100) : null;
  const up = delta === null || delta >= 0;
  const maxViews = Math.max(1, ...data.topPages.map((p) => p.views));

  return (
    <div className={half}>
      {heading}
      <div className='flex items-end gap-4'>
        <div className='shrink-0'>
          <p className='font-mono text-[10px] uppercase tracking-wider text-zinc-500'>Visitors</p>
          <p className='font-mono text-3xl font-bold text-zinc-950 tracking-tight'>{data.visitors7d.toLocaleString('en-CA')}</p>
        </div>
        <div className='flex-1 min-w-0'>
          <Sparkline values={data.daily} className='w-full h-10 text-blue' />
          <p className='font-mono text-[10px] text-zinc-500 text-right'>Last 30 days</p>
        </div>
      </div>
      {delta !== null ? (
        <p className={`font-mono text-[11px] flex items-center gap-1 ${up ? 'text-emerald-700' : 'text-brand'}`}>
          {up ? <TrendingUp className='w-3.5 h-3.5' /> : <TrendingDown className='w-3.5 h-3.5' />}
          {up ? '+' : ''}
          {delta}% vs previous 7 days
        </p>
      ) : (
        <p className='font-mono text-[11px] text-zinc-500'>No data for the previous 7 days</p>
      )}
      <p className='mt-3 rounded-sm bg-blue-50 border border-blue-100 px-2.5 py-1.5 font-mono text-[11px] text-zinc-800'>
        <span className='font-bold'>{data.highlight}</span> {site.highlight}
      </p>

      <div className='mt-4 grid grid-cols-2 gap-4'>
        <div className='min-w-0'>
          <p className='font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-2'>{site.pagesTitle}</p>
          {data.topPages.length === 0 && <p className='font-mono text-[11px] text-zinc-500'>No views yet</p>}
          <ul className='space-y-2'>
            {data.topPages.map((p) => (
              <li key={p.path}>
                <div className='flex justify-between gap-2 font-mono text-[11px]'>
                  <span className='text-zinc-800 truncate' title={p.path}>{site.pageName(p.path)}</span>
                  <span className='text-zinc-500 shrink-0'>{p.views}</span>
                </div>
                <div className='h-1 rounded-full bg-gray-100 mt-1 overflow-hidden'>
                  <div className='h-full bg-blue/70' style={{ width: `${(p.views / maxViews) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className='min-w-0'>
          <p className='font-mono text-[10px] uppercase tracking-wider text-zinc-500 mb-2'>Sources</p>
          {data.topSources.length === 0 && <p className='font-mono text-[11px] text-zinc-500'>No visits yet</p>}
          <ul className='space-y-1.5'>
            {data.topSources.map((s) => (
              <li key={s.source} className='flex justify-between gap-2 font-mono text-[11px]'>
                <span title={s.source} className={`truncate ${/linkedin|lnkd/i.test(s.source) ? 'text-blue font-semibold' : 'text-zinc-800'}`}>
                  {s.source}
                </span>
                <span className='text-zinc-500 shrink-0'>{s.sessions}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// ---------- Page ----------

export function DashboardClient({
  userName,
  userEmail,
  traffic,
  spendingLive,
  netWorthLive,
  habitsLive,
  moriLive,
  calendarLive,
  englishLive,
  emails = null,
  hideValues = false,
  data,
}: {
  userName?: string | null;
  userEmail: string;
  spendingLive: SpendingSummary | null;
  netWorthLive: NetWorthSummary | null;
  habitsLive: HabitSummary[] | null;
  moriLive: MoriSummary | null;
  calendarLive: CalendarWeek | null;
  englishLive: EnglishSummary | null;
  emails?: EmailHealth | null; // null: could not be read
  hideValues?: boolean;
  traffic: Record<Site, SiteTraffic | null>;
  data: DashboardData;
}) {
  const firstName = userName?.split(' ')[0] ?? 'Francis';
  const [saveError, setSaveError] = useState(false);
  // Saves run in the background; the database can take a moment to wake up.
  // Track them so the header shows "Saving..." and leaving the page warns first.
  const [pending, setPending] = useState(0);

  const persist = useCallback<Persist>(
    (fn, onDone) => {
      if (!data.live) return;
      setPending((n) => n + 1);
      fn()
        .then((result) => onDone?.(result))
        .catch((err) => {
          console.error('[dashboard] save failed', err);
          setSaveError(true);
        })
        .finally(() => setPending((n) => n - 1));
    },
    [data.live]
  );

  useEffect(() => {
    if (pending === 0) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pending]);

  useAutoReload(pending > 0 || saveError);

  const [hidden, setHidden] = useState(hideValues);
  const toggleHidden = () => {
    const next = !hidden;
    setHidden(next);
    document.cookie = next
      ? `${HIDE_VALUES_COOKIE}=1; path=/; max-age=31536000; samesite=lax`
      : `${HIDE_VALUES_COOKIE}=; path=/; max-age=0; samesite=lax`;
  };

  return (
    <PersistContext.Provider value={persist}>
      <SaveErrorContext.Provider value={saveError}>
      <HideContext.Provider value={hidden}>
      <div className='min-h-screen bg-gray-50 text-zinc-900 flex flex-col font-sans'>
        <header className='sticky top-0 z-40 border-b border-gray-100 bg-white/90 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between gap-3'>
          <div className='flex items-center gap-4'>
            <Link href='/' className='flex items-center'>
              <Image src='/images/logo-fkodama.png' alt='fkodama' width={120} height={44} priority className='h-7 w-auto' />
            </Link>
          </div>
          <div className='flex items-center gap-2 sm:gap-3'>
            {data.live && (
              <span
                role='status'
                aria-live='polite'
                className={`flex items-center gap-1 font-mono text-[11px] transition-opacity ${
                  pending > 0 ? 'text-zinc-500 opacity-100' : 'opacity-0'
                }`}
              >
                <RefreshCw className='w-3 h-3 animate-spin' />
                {pending > 0 ? 'Saving...' : ''}
              </span>
            )}
            <button
              onClick={toggleHidden}
              aria-pressed={hidden}
              aria-label={hidden ? 'Show values' : 'Hide values'}
              title={hidden ? 'Show values' : 'Hide values'}
              className={`flex items-center justify-center w-7 h-7 rounded-full border bg-white transition-colors cursor-pointer ${
                hidden ? 'border-black text-black' : 'border-gray-200 text-zinc-700 hover:border-black hover:text-black'
              }`}
            >
              {hidden ? <EyeOff className='w-3.5 h-3.5' /> : <Eye className='w-3.5 h-3.5' />}
            </button>
            <LinkMenu label='Links' icon={<Link2 className='w-3.5 h-3.5' />} groups={linkGroups} />
            <button
              onClick={() => signOut({ callbackUrl: '/' })}
              title={`Signed in as ${userEmail}`}
              className='flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-gray-200 hover:border-black bg-white text-[11px] font-mono text-zinc-700 hover:text-black transition-colors cursor-pointer'
            >
              <LogOut className='w-3.5 h-3.5' />
              <span className='hidden sm:inline'>Sign out</span>
            </button>
          </div>
        </header>

        {!data.live && (
          <div className='bg-yellow/15 border-b border-yellow/40 px-4 py-2 text-center font-mono text-xs text-zinc-800'>
            No database connected (DATABASE_URL). Showing sample data; changes are not saved.
          </div>
        )}
        {saveError && (
          <div role='alert' className='bg-red-50 border-b border-red-200 px-4 py-2 text-center font-mono text-xs text-brand'>
            {SAVE_ERROR}
          </div>
        )}

        {emails && emails.problems.length > 0 && (
          <div role='alert' className='bg-red-50 border-b border-red-200 px-4 py-2 text-center font-mono text-xs text-brand'>
            {emails.problems
              .map((p) => `${p.label} ${p.kind === 'failed' ? 'failed to send' : 'did not run'} (${formatDate(p.day)})`)
              .join(' · ')}
          </div>
        )}

        <main className='flex-1 py-8 sm:py-12 wall:py-6 wall:flex wall:flex-col'>
          <div className='mx-auto px-4 sm:px-6 max-w-6xl 2xl:max-w-[100rem] wall:w-full wall:max-w-none wall:px-10 wall:[zoom:1.125] wall:flex-1 wall:flex wall:flex-col'>
            <div className='mb-8 wall:mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3'>
              <div>
                <p className='font-mono text-xs text-zinc-600 uppercase tracking-wider'>{data.today.label}</p>
                <h1 className='text-3xl sm:text-4xl font-bold tracking-tight text-black mt-1'>
                  {data.today.greeting}, {firstName}.
                </h1>
              </div>
              <WeatherStrip weather={data.weather} />
            </div>

            {/* Row 1: at a glance (own grid, 4 across on wide screens) */}
            <div className='dash-wall'>
            <div className='dash-group grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 mb-4 sm:mb-5'>
              <MoriCard live={moriLive} />
              <HabitCard live={habitsLive} />
              <NetWorthCard live={netWorthLive} />
              <SpendingCard live={spendingLive} today={data.today.date} />
            </div>

            <div className='dash-group grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5'>
              {/* Row 2: this week + daily practice */}
              <CalendarCard todayIndex={data.today.dayIndex} live={calendarLive} />
              <PracticeCard initial={data.checkIns} today={data.today.date} />

              {/* Row 3: focus board + done this week */}
              <FocusSection initial={data.tasks} today={data.today} />

              {/* Row 4: English + admin */}
              <EnglishCard live={englishLive} />
              <DeadlinesCard initial={data.deadlines} today={data.today.date} />

              {/* Row 5: portfolio traffic + scratchpad */}
              <TrafficCard data={traffic} />
              <ScratchpadCard initial={data.scratchpad} live={data.live} />
            </div>
            </div>
          </div>
        </main>

        <footer className='border-t border-gray-100 py-6 wall:py-3 text-center text-xs font-mono text-zinc-500 bg-white'>
          Mission Control · franciskodama.com.br
          {emails && <> · Last email sent: {emails.lastSentAt ? syncedLabel(emails.lastSentAt) : 'none recorded yet'}</>}
        </footer>
      </div>
      </HideContext.Provider>
      </SaveErrorContext.Provider>
    </PersistContext.Provider>
  );
}
