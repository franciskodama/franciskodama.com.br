'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { PRACTICES, formatDate, monthRating, practiceStats } from '@/lib/dashboard-shared';

const monthOf = (day: string) => day.slice(0, 7);

function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

function daysIn(month: string): string[] {
  const [y, m] = month.split('-').map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
}

const isWeekend = (day: string) => [0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay());

const intl = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-CA', { ...options, timeZone: 'UTC' });

// One month of check-ins, a row per practice, each rated against its own weekly
// target. An empty day is only empty, never "missed": it may be a rest day. One row per practice on wide screens;
// on narrow ones the days wrap and carry their own number.
export function PracticeMonth({
  checkIns,
  today,
  onToggle,
  onClose,
}: {
  checkIns: Record<string, string[]>;
  today: string;
  onToggle: (practiceId: string, day: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [month, setMonth] = useState(monthOf(today));
  const [gapsFirst, setGapsFirst] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const thisMonth = monthOf(today);
  const firstMonth = monthOf(Object.values(checkIns).flat().reduce((a, b) => (b < a ? b : a), today));
  const days = daysIn(month);
  const title = intl(`${month}-01`, { month: 'long', year: 'numeric' });
  const rows = PRACTICES.map((p) => {
    const done = checkIns[p.id] ?? [];
    return {
      ...p,
      done: new Set(done),
      started: [...done].sort()[0],
      count: days.filter((d) => done.includes(d)).length,
      thisWeek: practiceStats(done, today, p.perWeek).thisWeek,
      ...monthRating(done, month, today, p.perWeek),
    };
  });
  // Furthest below its own target first; practices without a rating yet go last.
  if (gapsFirst) rows.sort((a, b) => (a.percent ?? 101) - (b.percent ?? 101));
  const row = 'grid lg:grid-cols-[9.5rem_1fr_17rem] items-center gap-x-4 gap-y-1.5';
  const stats = 'flex flex-wrap gap-x-3 lg:grid lg:grid-cols-4 lg:gap-x-2 font-mono text-[11px] lg:text-xs lg:text-right';
  const cells = 'grid grid-cols-[repeat(16,minmax(0,1fr))] lg:grid-cols-[repeat(var(--days),minmax(0,1fr))]';
  // The tint fills the whole slot around a day, so weekends join into one band.
  const slot = (d: string) => `p-0.5 lg:py-1 ${isWeekend(d) ? 'bg-blue-100/60' : ''}`;
  const nav = 'p-1.5 rounded-sm border border-gray-200 text-zinc-800 cursor-pointer hover:border-black disabled:opacity-30 disabled:cursor-default disabled:hover:border-gray-200';

  return (
    <dialog
      ref={ref}
      aria-label={`Daily practice, ${title}`}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className='m-auto w-[calc(100%-2rem)] max-w-6xl max-h-[85dvh] overflow-y-auto rounded-sm border border-gray-200 bg-white shadow-lg backdrop:bg-black/40'
    >
      <div className='p-5 sm:p-6' style={{ '--days': days.length } as React.CSSProperties}>
        <header className='flex items-center justify-between gap-3 mb-5'>
          <h2 className='font-mono text-sm font-bold text-zinc-900' aria-live='polite'>{title}</h2>
          <div className='flex items-center gap-1.5'>
            <button
              onClick={() => setGapsFirst((v) => !v)}
              aria-pressed={gapsFirst}
              className={`mr-2 px-2.5 py-1 rounded-full border font-mono text-[11px] cursor-pointer hover:border-black ${gapsFirst ? 'border-black bg-black text-white' : 'border-gray-200 text-zinc-700'}`}
            >
              Gaps first
            </button>
            <button onClick={() => setMonth(shiftMonth(month, -1))} disabled={month <= firstMonth} aria-label='Previous month' className={nav}>
              <ChevronLeft className='w-3.5 h-3.5' />
            </button>
            <button onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= thisMonth} aria-label='Next month' className={nav}>
              <ChevronRight className='w-3.5 h-3.5' />
            </button>
            <button onClick={() => ref.current?.close()} aria-label='Close' className={`${nav} ml-2`}>
              <X className='w-3.5 h-3.5' />
            </button>
          </div>
        </header>

        <div className={`${row} hidden lg:grid`} aria-hidden='true'>
          <span />
          <div className={cells}>
            {days.map((d) => (
              <span key={d} className={`text-center font-mono text-[10px] leading-tight pt-1 pb-1.5 ${isWeekend(d) ? 'bg-blue-100/60' : ''} ${d === today ? 'font-bold text-brand' : 'text-zinc-500'}`}>
                {intl(d, { weekday: 'narrow' })}
                <br />
                {Number(d.slice(8))}
              </span>
            ))}
          </div>
          <div className={`${stats} self-end text-[10px]! text-zinc-500`}>
            <span>Days</span>
            <span>{month === thisMonth && 'This week'}</span>
            <span>Weeks</span>
            <span>Target</span>
          </div>
        </div>

        <ul className='space-y-4 lg:space-y-0'>
          {rows.map((p) => {
            const { done, started } = p;
            return (
              <li key={p.id} className={row}>
                <p className='font-mono text-xs font-semibold text-zinc-900 truncate'>
                  {p.label} <span className='font-normal text-[10px] text-zinc-500' title={`Target: ${p.perWeek} days a week`}>{p.perWeek}×</span>
                </p>
                <div className={`${stats} lg:order-last text-zinc-950`}>
                  <span><span className='lg:hidden text-zinc-500'>days </span>{p.count}</span>
                  <span>
                    {month === thisMonth && (
                      <>
                        <span className='lg:hidden text-zinc-500'>this week </span>
                        {p.thisWeek}/{p.perWeek}
                      </>
                    )}
                  </span>
                  <span title='Weeks on target'>
                    <span className='lg:hidden text-zinc-500'>weeks </span>
                    {p.weeks ? `${p.onTarget}/${p.weeks}` : '–'}
                  </span>
                  <span title='How much of the weekly target you did' className='font-bold'>
                    <span className='lg:hidden font-normal text-zinc-500'>target </span>
                    {p.percent === null ? '–' : `${p.percent}%`}
                  </span>
                </div>
                <div className={cells}>
                  {days.map((d) => {
                    const on = done.has(d);
                    const future = d > today;
                    return (
                      <div key={d} className={slot(d)}>
                        <button
                          onClick={() => onToggle(p.id, d)}
                          disabled={future}
                          aria-pressed={on}
                          aria-label={`${p.label}, ${intl(d, { weekday: 'long' })}, ${formatDate(d)}`}
                          title={future ? undefined : `${intl(d, { weekday: 'short', month: 'short', day: 'numeric' })}: ${on ? 'done (click to undo)' : 'empty (click to fill in)'}`}
                          className={`block w-full aspect-square rounded-xs border font-mono text-[9px] leading-none ${
                            future
                              ? 'border-transparent text-zinc-300'
                              : on
                                ? 'border-emerald-500 bg-emerald-500 text-white cursor-pointer hover:ring-1 hover:ring-zinc-500'
                                : `cursor-pointer hover:ring-1 hover:ring-zinc-400 ${started && d >= started ? 'border-gray-300 bg-gray-300 text-zinc-700' : 'border-gray-100 bg-white text-zinc-500'}`
                          }`}
                        >
                          <span className='lg:hidden'>{Number(d.slice(8))}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
        <p className='mt-5 font-mono text-[10px] text-zinc-500'>
Green: done · Grey: empty · White: before you started · Blue band: weekend. Click a day to correct it.
          <br />
          Weeks: finished weeks on target, Monday to Sunday, in the month they end. Target: how much of it you did.
        </p>
      </div>
    </dialog>
  );
}
