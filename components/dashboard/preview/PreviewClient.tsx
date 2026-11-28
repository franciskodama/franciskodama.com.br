'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft,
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
  FlaskConical,
  Flame,
  Languages,
  Link2,
  Receipt,
  RefreshCw,
  Shield,
  StickyNote,
  Sun,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
  Wallet,
  Wind,
} from 'lucide-react';
import {
  calendar,
  cheatSheets,
  deadlines,
  english,
  habit,
  linkGroups,
  mori,
  netWorth,
  practices as initialPractices,
  spending,
  todayIndex,
  todayLabel,
  weather,
  weatherLocation,
  weekLabel,
  weeklyFocus,
} from './mockData';
import type { LinkGroup } from './mockData';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// ---------- Shared pieces ----------

function Card({
  title,
  icon,
  source,
  action,
  className = '',
  children,
}: {
  title: string;
  icon: React.ReactNode;
  source: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`border border-gray-200 rounded-sm bg-white p-5 sm:p-6 shadow-xs flex flex-col ${className}`}>
      <header className='flex items-center justify-between gap-3 mb-4'>
        <h2 className='font-mono text-sm font-bold text-zinc-900 flex items-center gap-2'>
          {icon}
          {title}
        </h2>
        <div className='flex items-center gap-3'>
          {action}
          <span className='text-[10px] font-mono uppercase tracking-wider text-zinc-400 whitespace-nowrap'>
            {source}
          </span>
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

function MoriCard() {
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
    <Card title='Monkey Mori' icon={<Shield className='w-4 h-4 text-brand' />} source='monkey-mori'>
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

function HabitCard() {
  const pct = Math.min(100, Math.round((habit.days / habit.best) * 100));
  return (
    <Card title='Consistency' icon={<Flame className='w-4 h-4 text-yellow' />} source='handyfor.me'>
      <p className='font-mono text-xs text-zinc-500'>{habit.label}</p>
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

function NetWorthCard() {
  const up = netWorth.changeMonth >= 0;
  return (
    <Card title='Net worth' icon={<Wallet className='w-4 h-4 text-emerald-700' />} source='trezo'>
      <p className='font-mono text-3xl font-bold text-zinc-950 tracking-tight'>
        ${netWorth.value.toLocaleString('en-CA')}
        <span className='text-sm text-zinc-400 font-medium ml-1'>{netWorth.currency}</span>
      </p>
      <p className={`font-mono text-xs mt-1 flex items-center gap-1 ${up ? 'text-emerald-700' : 'text-brand'}`}>
        {up ? <TrendingUp className='w-3.5 h-3.5' /> : <TrendingDown className='w-3.5 h-3.5' />}
        {up ? '+' : ''}${netWorth.changeMonth.toLocaleString('en-CA')} ({netWorth.changeMonthPct}%) this month
      </p>
      <Sparkline values={netWorth.history} className='mt-auto pt-3 w-full h-12 text-emerald-600' />
      <p className='font-mono text-[10px] text-zinc-400 mt-1'>Last 12 months</p>
    </Card>
  );
}

function CalendarCard() {
  return (
    <Card
      title={`This week · ${weekLabel}`}
      icon={<CalendarDays className='w-4 h-4 text-blue' />}
      source='google calendar'
      className='lg:col-span-2'
    >
      <div className='grid grid-cols-1 sm:grid-cols-7 gap-2'>
        {DAYS.map((d, i) => {
          const events = calendar.filter((e) => e.day === i);
          const isToday = i === todayIndex;
          return (
            <div
              key={d}
              className={`rounded-sm border p-2 min-h-24 ${isToday ? 'border-black bg-gray-50' : 'border-gray-100'}`}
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
                      e.kind === 'tomato' ? 'border-brand bg-red-50' : 'border-blue bg-blue-50'
                    }`}
                  >
                    <p className='font-mono text-[10px] text-zinc-500'>{e.time}</p>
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
          <span className='w-2.5 h-2.5 rounded-sm bg-brand' /> Tomato events
        </span>
        <span className='flex items-center gap-1.5'>
          <span className='w-2.5 h-2.5 rounded-sm bg-blue' /> InFluency (Silvia, Pnina, Monico)
        </span>
      </div>
    </Card>
  );
}

function PracticeCard() {
  const [items, setItems] = useState(initialPractices);

  const toggleToday = (id: string) =>
    setItems((prev) =>
      prev.map((p) => {
        if (p.id !== id || p.auto) return p;
        const last7 = [...p.last7];
        const done = !last7[6];
        last7[6] = done;
        return { ...p, last7, streak: done ? p.streak + 1 : Math.max(0, p.streak - 1) };
      })
    );

  return (
    <Card title='Daily practice' icon={<Target className='w-4 h-4 text-brand' />} source='check-ins'>
      <ul className='space-y-3'>
        {items.map((p) => {
          const doneToday = p.last7[6];
          return (
            <li key={p.id} className='flex items-center gap-3'>
              <button
                onClick={() => toggleToday(p.id)}
                disabled={p.auto}
                title={p.auto ? 'Filled automatically from the English games' : 'Mark today'}
                className={`w-7 h-7 shrink-0 rounded-full border flex items-center justify-center transition-colors ${
                  doneToday ? 'bg-black border-black text-white' : 'border-gray-300 text-transparent hover:border-black'
                } ${p.auto ? 'cursor-default' : 'cursor-pointer'}`}
              >
                <Check className='w-3.5 h-3.5' />
              </button>
              <div className='flex-1 min-w-0'>
                <p className='font-mono text-xs text-zinc-900 font-semibold truncate'>
                  {p.label}
                  {p.auto && <span className='ml-1.5 text-[10px] text-zinc-400 font-normal'>auto</span>}
                </p>
                <div className='flex gap-1 mt-1'>
                  {p.last7.map((v, i) => (
                    <span key={i} className={`w-3 h-1.5 rounded-full ${v ? 'bg-emerald-500' : 'bg-gray-200'}`} />
                  ))}
                </div>
              </div>
              <div className='text-right shrink-0'>
                <p className='font-mono text-sm font-bold text-zinc-950 flex items-center gap-1 justify-end'>
                  <Flame className={`w-3.5 h-3.5 ${p.streak > 0 ? 'text-yellow' : 'text-zinc-300'}`} />
                  {p.streak}
                </p>
                <p className='font-mono text-[10px] text-zinc-400'>best {p.best}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

// Reusable link menu: grouped links, closes on outside click or Esc.
// Internal links (starting with "/") open in the same tab; others open a new tab.
function LinkMenu({
  label,
  icon,
  groups,
  showCount = false,
}: {
  label: string;
  icon: React.ReactNode;
  groups: LinkGroup[];
  showCount?: boolean;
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
        className='flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-gray-200 hover:border-black bg-white text-[11px] font-mono text-zinc-700 hover:text-black transition-colors cursor-pointer'
      >
        {icon}
        {label}
        {showCount && <span className='text-zinc-400'>{groups.reduce((n, g) => n + g.links.length, 0)}</span>}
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
                  <p className='px-3 pt-1.5 pb-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400'>{g.label}</p>
                )}
                {g.links.map((l) => {
                  const internal = l.url.startsWith('/');
                  return (
                    <a
                      key={l.url}
                      role='menuitem'
                      href={l.url}
                      {...(internal ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                      onClick={() => setOpen(false)}
                      className='flex items-center justify-between gap-2 px-3 py-2 font-mono text-xs text-zinc-800 hover:bg-gray-50 hover:text-black'
                    >
                      {l.title}
                      {!internal && <ExternalLink className='w-3 h-3 text-zinc-400 shrink-0' />}
                    </a>
                  );
                })}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

function EnglishCard() {
  const best = [...english.games].sort((a, b) => b.now - b.before - (a.now - a.before))[0];
  return (
    <Card
      title='English progress'
      icon={<Languages className='w-4 h-4 text-blue' />}
      source='english-coach'
      action={
        <LinkMenu
          label='Cheat sheets'
          icon={<BookOpen className='w-3.5 h-3.5' />}
          groups={[{ label: 'English', links: cheatSheets }]}
          showCount
        />
      }
      className='lg:col-span-2'
    >
      <div className='rounded-sm bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 mb-4 flex items-center gap-2'>
        <Trophy className='w-4 h-4 text-emerald-700 shrink-0' />
        <p className='font-mono text-xs text-emerald-900'>
          <span className='font-semibold'>{best.label}</span> went from {best.before}% to {best.now}% correct.
          Biggest jump so far.
        </p>
      </div>

      <div className='grid grid-cols-3 gap-3 mb-5'>
        {[
          { n: english.totalAnswers, l: 'answers' },
          { n: english.daysPracticed, l: 'days practiced' },
          { n: `${english.mistakesRetired}/${english.mistakesActive + english.mistakesRetired}`, l: 'real mistakes retired' },
        ].map((s) => (
          <div key={s.l} className='rounded-sm bg-gray-50 border border-gray-100 p-3'>
            <p className='font-mono text-xl font-bold text-zinc-950'>{s.n}</p>
            <p className='font-mono text-[10px] text-zinc-500'>{s.l}</p>
          </div>
        ))}
      </div>

      <ul className='space-y-3'>
        {english.games.map((g) => {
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
                      className='text-zinc-400 hover:text-blue transition-colors'
                    >
                      <BookOpen className='w-3.5 h-3.5' />
                    </a>
                  )}
                </span>
                <span className='text-zinc-500'>
                  {g.now}%{' '}
                  <span className={delta > 0 ? 'text-emerald-700' : delta < 0 ? 'text-zinc-400' : 'text-zinc-400'}>
                    ({delta > 0 ? '+' : ''}
                    {delta})
                  </span>
                </span>
              </div>
              <div className='relative h-2 rounded-full bg-gray-100 overflow-hidden'>
                <div className='absolute inset-y-0 left-0 bg-gray-300' style={{ width: `${g.before}%` }} />
                <div className='absolute inset-y-0 left-0 bg-blue/80' style={{ width: `${g.now}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className='font-mono text-[10px] text-zinc-400 mt-3'>Grey: first half of your answers · Blue: recent half</p>
    </Card>
  );
}

function FocusCard() {
  const [items, setItems] = useState(weeklyFocus.priorities);
  return (
    <Card title={`Weekly focus · ${weeklyFocus.week}`} icon={<Target className='w-4 h-4 text-zinc-500' />} source='private db'>
      <ol className='space-y-2.5'>
        {items.map((p, i) => (
          <li key={p.text}>
            <label className='flex items-start gap-2.5 cursor-pointer'>
              <input
                type='checkbox'
                checked={p.done}
                onChange={() => setItems((prev) => prev.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))}
                className='mt-0.5 accent-black'
              />
              <span className={`font-mono text-xs ${p.done ? 'line-through text-zinc-400' : 'text-zinc-900'}`}>
                {i + 1}. {p.text}
              </span>
            </label>
          </li>
        ))}
      </ol>
      <div className='mt-auto pt-4 border-t border-gray-100'>
        <p className='font-mono text-[11px] font-semibold text-zinc-700 mb-1.5'>
          Friday review <span className='text-zinc-400 font-normal'>· due {weeklyFocus.fridayReview.due}</span>
        </p>
        <ul className='space-y-1'>
          {weeklyFocus.fridayReview.questions.map((q) => (
            <li key={q} className='font-mono text-[11px] text-zinc-500'>
              · {q}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

function DeadlinesCard() {
  return (
    <Card
      title='Life admin'
      icon={<CalendarDays className='w-4 h-4 text-zinc-500' />}
      source='private db'
      className='md:col-span-2 lg:col-span-3'
    >
      <ul className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2'>
        {deadlines.map((d) => (
          <li
            key={d.label}
            className='flex items-center justify-between gap-3 p-3 rounded-sm bg-gray-50 border border-gray-100'
          >
            <div className='min-w-0'>
              <p className='font-mono text-xs font-semibold text-zinc-900 truncate'>{d.label}</p>
              <p className='font-mono text-[11px] text-zinc-500 truncate'>
                {d.detail} · {d.date}
              </p>
            </div>
            <span
              className={`shrink-0 font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${daysLeftStyle(
                d.daysLeft
              )}`}
            >
              {d.daysLeft}d left
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function SpendingCard() {
  const pct = Math.round((spending.spent / spending.budget) * 100);
  const left = spending.budget - spending.spent;
  const over = left < 0;
  return (
    <Card title='Spending' icon={<Receipt className='w-4 h-4 text-blue' />} source='monkey business'>
      <p className='font-mono text-xs text-zinc-500'>{spending.month}</p>
      <p className='font-mono text-3xl font-bold text-zinc-950 tracking-tight mt-1'>
        ${spending.spent.toLocaleString('en-CA')}
        <span className='text-sm text-zinc-400 font-medium ml-1'>/ ${spending.budget.toLocaleString('en-CA')}</span>
      </p>
      <div className='h-1.5 rounded-full bg-gray-100 overflow-hidden mt-3'>
        <div className={`h-full ${over ? 'bg-brand' : 'bg-blue'}`} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <p className={`font-mono text-[11px] mt-1.5 ${over ? 'text-brand' : 'text-zinc-500'}`}>
        {over
          ? `$${Math.abs(left).toLocaleString('en-CA')} over budget`
          : `$${left.toLocaleString('en-CA')} left · ${spending.daysLeft} days to go`}
      </p>
      <ul className='mt-auto pt-3 space-y-1'>
        {spending.top.map((t) => (
          <li key={t.category} className='flex justify-between font-mono text-[11px]'>
            <span className='text-zinc-600'>{t.category}</span>
            <span className='text-zinc-900 font-semibold'>${t.amount}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ScratchpadCard() {
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  return (
    <Card title='Scratchpad' icon={<StickyNote className='w-4 h-4 text-zinc-500' />} source='synced (later)' className='lg:col-span-3'>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder='Synced between phone and laptop once connected to the server...'
        rows={5}
        className='w-full p-3 rounded-sm bg-gray-50 border border-gray-200 text-xs font-mono text-zinc-900 focus:bg-white focus:outline-none focus:border-black resize-y placeholder:text-zinc-400'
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

function WeatherStrip() {
  const Icon = WEATHER_ICONS[weather.condition];
  return (
    <div className='flex items-center gap-4 font-mono text-zinc-600' aria-label={`Current weather in ${weatherLocation.city}`}>
      <span className='flex items-center gap-2' title={`${weatherLocation.city} · ${weather.summary}`}>
        <Icon className='w-6 h-6 text-zinc-800' strokeWidth={1.5} />
        <span className='text-2xl font-bold text-zinc-950 tracking-tight'>{weather.tempC}°</span>
      </span>
      <span className='h-6 w-px bg-gray-200' />
      <span className='text-[11px] leading-tight'>
        <span className='block text-zinc-400 uppercase tracking-wider text-[10px]'>Feels like</span>
        <span className='text-zinc-900 font-semibold'>{weather.feelsLikeC}°</span>
      </span>
      <span className='text-[11px] leading-tight'>
        <span className='block text-zinc-400 uppercase tracking-wider text-[10px]'>Wind</span>
        <span className='text-zinc-900 font-semibold flex items-center gap-1'>
          <Wind className='w-3 h-3' />
          {weather.windKmh} km/h {weather.windDir}
        </span>
      </span>
    </div>
  );
}

// ---------- Page ----------

export function PreviewClient({ userName }: { userName?: string | null }) {
  const firstName = userName?.split(' ')[0] ?? 'Francis';

  return (
    <div className='min-h-screen bg-gray-50/50 text-zinc-900 flex flex-col font-sans'>
      <header className='sticky top-0 z-40 border-b border-gray-100 bg-white/90 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between gap-3'>
        <div className='flex items-center gap-4'>
          <Link href='/' className='flex items-center'>
            <Image src='/images/logo-fkodama.png' alt='fkodama' width={120} height={44} priority className='h-7 w-auto' />
          </Link>
          <Link
            href='/dashboard'
            className='inline-flex items-center gap-1.5 text-xs font-mono text-zinc-500 hover:text-brand transition-colors'
          >
            <ArrowLeft className='w-3.5 h-3.5' />
            <span>Current dashboard</span>
          </Link>
        </div>
        <div className='flex items-center gap-2 sm:gap-3'>
          <LinkMenu label='Links' icon={<Link2 className='w-3.5 h-3.5' />} groups={linkGroups} />
          <div
            title='Prototype · mock data'
            className='flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-yellow/15 border border-yellow/40 text-[11px] font-mono text-zinc-800'
          >
            <FlaskConical className='w-3.5 h-3.5' />
            <span className='font-semibold hidden sm:inline'>Prototype · mock data</span>
          </div>
        </div>
      </header>

      <main className='flex-1 py-8 sm:py-12'>
        <div className='container mx-auto px-4 sm:px-6 max-w-6xl'>
          <div className='mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3'>
            <div>
              <p className='font-mono text-xs text-zinc-500 uppercase tracking-wider'>{todayLabel}</p>
              <h1 className='text-3xl sm:text-4xl font-bold tracking-tight text-black mt-1'>Good morning, {firstName}.</h1>
            </div>
            <WeatherStrip />
          </div>

          {/* Row 1: at a glance (own grid, 4 across on wide screens) */}
          <div className='grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 mb-4 sm:mb-5'>
            <MoriCard />
            <HabitCard />
            <NetWorthCard />
            <SpendingCard />
          </div>

          <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5'>

            {/* Row 2: this week + daily practice */}
            <CalendarCard />
            <PracticeCard />

            {/* Row 3: English + focus */}
            <EnglishCard />
            <FocusCard />

            {/* Row 4: admin */}
            <DeadlinesCard />

            {/* Row 5 */}
            <ScratchpadCard />
          </div>
        </div>
      </main>

      <footer className='border-t border-gray-100 py-6 text-center text-xs font-mono text-zinc-400 bg-white'>
        Mission Control · Prototype · franciskodama.com.br
      </footer>
    </div>
  );
}
