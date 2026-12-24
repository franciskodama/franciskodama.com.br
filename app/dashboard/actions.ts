'use server';

import { updateTag } from 'next/cache';
import { requireAdmin } from '@/lib/admin';
import { MORI_TAG, postMoriCheckIn, type MoriSummary } from '@/lib/monkey-mori';
import { getDb } from '@/lib/db';
import { ottawaDate, toDbDate, fromDbDate } from '@/lib/dashboard-data';
import {
  LANES,
  CHECK_IN_DAYS,
  PRACTICES,
  PRIORITIES,
  TASK_MAX,
  addDays,
  addYears,
  type DeadlineItem,
  type Lane,
  type Priority,
} from '@/lib/dashboard-shared';

// Every action checks the admin first: Server Actions can be called by direct POST.

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function id(value: unknown): string {
  if (typeof value !== 'string' || !ID.test(value)) throw new Error('Invalid id');
  return value;
}
function text(value: unknown, max: number, required = true): string {
  if (typeof value !== 'string') throw new Error('Invalid text');
  const v = value.trim();
  if ((required && !v) || v.length > max) throw new Error('Invalid text');
  return v;
}
function lane(value: unknown): Lane {
  if (!LANES.some((l) => l.id === value)) throw new Error('Invalid lane');
  return value as Lane;
}
function priority(value: unknown): Priority | null {
  if (value === null) return null;
  if (!PRIORITIES.some((p) => p.id === value)) throw new Error('Invalid priority');
  return value as Priority;
}
function date(value: unknown): string {
  if (typeof value !== 'string' || !DATE.test(value) || Number.isNaN(Date.parse(value))) throw new Error('Invalid date');
  return value;
}

// ---------- scratchpad ----------

export async function saveScratchpad(content: string) {
  await requireAdmin();
  if (typeof content !== 'string' || content.length > 20_000) throw new Error('Too long');
  await getDb().note.upsert({ where: { id: 'scratchpad' }, create: { id: 'scratchpad', content }, update: { content } });
}

// ---------- focus board ----------

export async function addTask(taskId: string, taskText: string, taskLane: Lane) {
  await requireAdmin();
  await getDb().task.create({ data: { id: id(taskId), text: text(taskText, TASK_MAX), lane: lane(taskLane) } });
}

export async function moveTask(taskId: string, taskLane: Lane) {
  await requireAdmin();
  await getDb().task.update({ where: { id: id(taskId) }, data: { lane: lane(taskLane), movedAt: new Date() } });
}

export async function editTask(taskId: string, taskText: string) {
  await requireAdmin();
  await getDb().task.update({ where: { id: id(taskId) }, data: { text: text(taskText, TASK_MAX) } });
}

export async function setTaskPriority(taskId: string, taskPriority: Priority | null) {
  await requireAdmin();
  await getDb().task.update({ where: { id: id(taskId) }, data: { priority: priority(taskPriority) } });
}

// Undo puts the task back on Today.
export async function setTaskDone(taskId: string, done: boolean) {
  await requireAdmin();
  await getDb().task.update({
    where: { id: id(taskId) },
    data: done ? { doneAt: new Date() } : { doneAt: null, lane: 'today', movedAt: new Date() },
  });
}

export async function deleteTask(taskId: string) {
  await requireAdmin();
  await getDb().task.delete({ where: { id: id(taskId) } });
}

// ---------- life admin ----------

export async function saveDeadline(item: DeadlineItem) {
  await requireAdmin();
  const repeat = item.repeatYears == null ? null : Number(item.repeatYears);
  if (repeat !== null && (!Number.isInteger(repeat) || repeat < 1 || repeat > 20)) throw new Error('Invalid repeat');
  const data = {
    label: text(item.label, 80),
    detail: text(item.detail ?? '', 120, false),
    dueDate: toDbDate(date(item.dueDate)),
    repeatYears: repeat,
  };
  await getDb().deadline.upsert({ where: { id: id(item.id) }, create: { id: item.id, ...data }, update: data });
}

export async function deleteDeadline(deadlineId: string) {
  await requireAdmin();
  await getDb().deadline.delete({ where: { id: id(deadlineId) } });
}

// Renewed: move a repeating deadline forward. Returns the new due date.
export async function renewDeadline(deadlineId: string): Promise<string> {
  await requireAdmin();
  const db = getDb();
  const d = await db.deadline.findUniqueOrThrow({ where: { id: id(deadlineId) } });
  if (!d.repeatYears) throw new Error('Not a repeating deadline');
  const next = addYears(fromDbDate(d.dueDate), d.repeatYears);
  await db.deadline.update({ where: { id: d.id }, data: { dueDate: toDbDate(next) } });
  return next;
}

// ---------- daily practice ----------

// Only the last 7 days can be changed (the dots on the card).
export async function setCheckIn(practiceId: string, day: string, done: boolean) {
  await requireAdmin();
  if (!PRACTICES.some((p) => p.id === practiceId)) throw new Error('Invalid practice');
  const today = ottawaDate();
  if (date(day) > today || day < addDays(today, -CHECK_IN_DAYS)) throw new Error('Day out of range');
  const key = { practiceId, day: toDbDate(day) };
  const db = getDb();
  if (done) {
    await db.checkIn.upsert({ where: { practiceId_day: key }, create: key, update: {} });
  } else {
    await db.checkIn.deleteMany({ where: key });
  }
}

// ---------- monkey mori ----------

export async function checkInMonkeyMori(): Promise<MoriSummary> {
  await requireAdmin();
  const result = await postMoriCheckIn();
  if (!result) throw new Error('Monkey Mori is not connected');
  updateTag(MORI_TAG);
  return result;
}
