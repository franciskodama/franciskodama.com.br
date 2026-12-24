'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { PRACTICES, formatDate } from '@/lib/dashboard-shared';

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

const intl = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-CA', { ...options, timeZone: 'UTC' });

// One month of check-ins, a row per practice. An empty day is only empty, never
// "missed": not every practice is daily. One row per practice on wide screens;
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
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const thisMonth = monthOf(today);
  const firstMonth = monthOf(Object.values(checkIns).flat().reduce((a, b) => (b < a ? b : a), today));
  const days = daysIn(month);
  const title = intl(`${month}-01`, { month: 'long', year: 'numeric' });
  const row = 'grid grid-cols-[1fr_auto] lg:grid-cols-[9.5rem_1fr_5.5rem] items-center gap-x-4 gap-y-1.5';
  const cells = 'grid grid-cols-[repeat(16,minmax(0,1fr))] lg:grid-cols-[repeat(var(--days),minmax(0,1fr))] gap-1';
  const nav = 'p-1.5 rounded-sm border border-gray-200 text-zinc-800 cursor-pointer hover:border-black disabled:opacity-30 disabled:cursor-default disabled:hover:border-gray-200';

  return (
    <dialog
      ref={ref}
      aria-label={`Daily practice, ${title}`}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className='m-auto w-[calc(100%-2rem)] max-w-5xl max-h-[85dvh] overflow-y-auto rounded-sm border border-gray-200 bg-white shadow-lg backdrop:bg-black/40'
    >
      <div className='p-5 sm:p-6' style={{ '--days': days.length } as React.CSSProperties}>
        <header className='flex items-center justify-between gap-3 mb-5'>
          <h2 className='font-mono text-sm font-bold text-zinc-900' aria-live='polite'>{title}</h2>
          <div className='flex items-center gap-1.5'>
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

        <div className={`${row} hidden lg:grid mb-2`} aria-hidden='true'>
          <span />
          <div className={cells}>
            {days.map((d) => (
              <span key={d} className={`text-center font-mono text-[10px] leading-tight ${d === today ? 'font-bold text-brand' : 'text-zinc-500'}`}>
                {intl(d, { weekday: 'narrow' })}
                <br />
                {Number(d.slice(8))}
              </span>
            ))}
          </div>
          <span />
        </div>

        <ul className='space-y-4 lg:space-y-2'>
          {PRACTICES.map((p) => {
            const done = new Set(checkIns[p.id] ?? []);
            const started = [...done].sort()[0];
            const count = days.filter((d) => done.has(d)).length;
            return (
              <li key={p.id} className={row}>
                <p className='font-mono text-xs font-semibold text-zinc-900 truncate'>{p.label}</p>
                <p className='font-mono text-xs text-right lg:order-last whitespace-nowrap text-zinc-500'>
                  {started ? (
                    <>
                      <span className='font-bold text-zinc-950'>{count}</span> {count === 1 ? 'day' : 'days'}
                    </>
                  ) : (
                    'not started'
                  )}
                </p>
                <div className={`${cells} col-span-2 lg:col-span-1`}>
                  {days.map((d) => {
                    const on = done.has(d);
                    const future = d > today;
                    return (
                      <button
                        key={d}
                        onClick={() => onToggle(p.id, d)}
                        disabled={future}
                        aria-pressed={on}
                        aria-label={`${p.label}, ${formatDate(d)}`}
                        title={future ? undefined : `${intl(d, { weekday: 'short', month: 'short', day: 'numeric' })}: ${on ? 'done (click to undo)' : 'empty (click to fill in)'}`}
                        className={`aspect-square rounded-xs border font-mono text-[9px] leading-none ${
                          future
                            ? 'border-transparent text-zinc-300'
                            : on
                              ? 'border-emerald-500 bg-emerald-500 text-white cursor-pointer hover:ring-1 hover:ring-zinc-500'
                              : `text-zinc-500 cursor-pointer hover:ring-1 hover:ring-zinc-400 ${started && d >= started ? 'border-gray-200 bg-gray-200' : 'border-gray-100 bg-white'}`
                        }`}
                      >
                        <span className='lg:hidden'>{Number(d.slice(8))}</span>
                      </button>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
        <p className='mt-5 font-mono text-[10px] text-zinc-500'>
          Green: done · Grey: empty · White: before you started. Click a day to correct it.
        </p>
      </div>
    </dialog>
  );
}
