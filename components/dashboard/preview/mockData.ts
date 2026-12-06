// Mock data for the /dashboard/preview prototype.
// Every value here is a placeholder. When a panel is approved, its block is
// replaced by a real data source (noted next to each one).

// Source later: dev/monkey-mori
export const mori = {
  status: 'ACTIVE' as 'ACTIVE' | 'WARNING' | 'TRIGGERED',
  lastCheckIn: 'Today, 08:42',
  nextReminderInDays: 6,
  jobLastRun: '2h ago',
  jobHealthy: true,
};

// Source later: HandyFor.me
export const habit = {
  label: 'Days without the bad habit',
  days: 23,
  best: 41,
  since: 'Nov 2',
};

// Source later: dev/trezo
export const netWorth = {
  currency: 'CAD',
  value: 184_250,
  changeMonth: 3_120,
  changeMonthPct: 1.7,
  // Last 12 months, oldest first
  history: [151, 153, 156, 155, 160, 163, 166, 171, 170, 176, 181, 184.25],
};

// Source later: Google Calendar
// kind 'tomato' = events colored Tomato on the main calendar
// kind 'influency' = InFluency_Academy events matching a host keyword
export type CalendarEvent = {
  day: number; // 0 = Monday
  time: string;
  title: string;
  kind: 'tomato' | 'influency';
  host?: string;
};

export const weekLabel = 'Nov 23 – 29';
export const todayIndex = 2; // Wednesday
export const todayLabel = 'Wednesday, November 25';

// Source later: Open-Meteo (free, no API key), by city coordinates
export const weatherLocation = { city: 'Ottawa', latitude: 45.4215, longitude: -75.6972, timezone: 'America/Toronto' };

export const weather = {
  condition: 'cloudy' as 'clear' | 'partly' | 'cloudy' | 'rain' | 'snow' | 'storm' | 'fog',
  summary: 'Cloudy',
  tempC: 3,
  feelsLikeC: -2,
  windKmh: 22,
  windDir: 'NW',
};

export const calendar: CalendarEvent[] = [
  { day: 0, time: '10:00', title: 'Dentist', kind: 'tomato' },
  { day: 1, time: '18:30', title: 'Conversation practice', kind: 'influency', host: 'Silvia' },
  { day: 2, time: '14:00', title: 'Interview: Product Manager', kind: 'tomato' },
  { day: 2, time: '19:00', title: 'Conversation practice', kind: 'influency', host: 'Pnina' },
  { day: 3, time: '09:30', title: 'Bank appointment', kind: 'tomato' },
  { day: 4, time: '18:30', title: 'Conversation practice', kind: 'influency', host: 'Monico' },
  { day: 5, time: '11:00', title: 'Call with family', kind: 'tomato' },
];

// Source later: new private DB (manual check-ins), English filled from the game logs
export type Practice = {
  id: string;
  label: string;
  streak: number;
  best: number;
  last7: boolean[]; // oldest first, last item = today
  auto?: boolean;
};

export const practices: Practice[] = [
  { id: 'english', label: 'English practice', streak: 8, best: 8, last7: [true, true, true, true, true, true, true], auto: true },
  { id: 'meditation', label: 'Meditation', streak: 3, best: 12, last7: [true, false, true, true, true, true, false] },
  { id: 'conversation', label: 'Conversation', streak: 1, best: 4, last7: [false, true, false, true, false, false, true] },
  { id: 'study', label: 'Study (Claude, PM)', streak: 5, best: 9, last7: [false, true, true, true, true, true, false] },
];

// Source later: english-coach logs (snapshot of real numbers, Nov 18 – 25)
export type EnglishGame = {
  id: string;
  label: string;
  answers: number;
  before: number; // accuracy %, first half of answers
  now: number; // accuracy %, second half
};

export const english = {
  totalAnswers: 285,
  daysPracticed: 8,
  mistakesActive: 19,
  mistakesRetired: 0,
  games: [
    { id: 'sentences', label: 'Sentence structure', answers: 50, before: 72, now: 92 },
    { id: 'prepositions', label: 'Prepositions', answers: 80, before: 68, now: 72 },
    { id: 'subjects', label: 'Subjects', answers: 70, before: 91, now: 89 },
    { id: 'questions', label: 'Questions', answers: 85, before: 81, now: 79 },
  ] as EnglishGame[],
};

// Cheat sheets: add one line per new sheet. gameId links it to a game row
// (leave it out for a general sheet that belongs to no game).
export type CheatSheet = {
  title: string;
  url: string;
  gameId?: string;
};

export const cheatSheets: CheatSheet[] = [
  { title: 'Question Rules', url: 'https://claude.ai/artifact/7MJvbmefx26ywj4ZotodoG', gameId: 'questions' },
  { title: 'Sentence Order', url: 'https://claude.ai/artifact/P2VLzfabdQL4XXo1y3bY66', gameId: 'sentences' },
];

// Header "Links" menu: add one line per link. English is filled from cheatSheets.
export type QuickLink = { title: string; url: string };
export type LinkGroup = { label: string; links: QuickLink[] };

export const linkGroups: LinkGroup[] = [
  {
    label: 'Professional',
    links: [
      { title: 'PM Skills Guide', url: '/pm-skills' },
      { title: 'fkodama.com', url: 'https://www.fkodama.com' },
    ],
  },
  {
    label: 'English',
    links: [
      ...cheatSheets.map((s) => ({ title: s.title, url: s.url })),
      { title: 'English Sprints', url: 'https://influencyacademy.com/spaces/15759687/content' },
    ],
  },
  {
    label: 'Apps',
    links: [
      { title: 'Trezo.app', url: 'https://trezo.app' },
      { title: 'HandyFor.me', url: 'https://handyfor.me' },
      { title: 'Monkey Business', url: 'https://monkeybusiness-olive.vercel.app' },
      { title: 'Monkey Mori', url: 'https://monkeymori.vercel.app' },
      { title: 'CMS', url: '/studio' },
    ],
  },
  {
    label: 'Hobbies',
    links: [{ title: 'Guitar Course', url: 'https://learnpracticeplay.com/login/' }],
  },
];

// Source later: new private DB
export type Deadline = {
  label: string;
  detail: string;
  date: string;
  daysLeft: number;
};

export const deadlines: Deadline[] = [
  { label: 'Passport (Brazil)', detail: 'Renew at the consulate', date: 'Jan 15, 2027', daysLeft: 51 },
  { label: 'IRPF / Saída Definitiva', detail: 'Brazilian non-resident filing', date: 'Apr 30, 2027', daysLeft: 156 },
  { label: 'CRA tax filing', detail: 'Canadian T1 return', date: 'Apr 30, 2027', daysLeft: 156 },
  { label: "Driver's licence", detail: 'Renewal', date: 'Aug 12, 2027', daysLeft: 260 },
  { label: 'PR card', detail: 'Renewal', date: 'Mar 3, 2029', daysLeft: 829 },
];

// Source later: new private DB
// Focus board: Today / This week / Later. Checking a task moves it to "Done this week".
export type Lane = 'today' | 'week' | 'later';
export type Task = { id: string; text: string; lane: Lane; done?: boolean; doneOn?: string };

export const TODAY_LIMIT = 3;

export const boardTasks: Task[] = [
  { id: 't1', text: 'Polish dashboard prototype', lane: 'today' },
  { id: 't2', text: 'Conversation practice with Pnina', lane: 'today' },
  { id: 't3', text: 'Book passport appointment', lane: 'week' },
  { id: 't4', text: 'Draft case study: Monkey Business', lane: 'week' },
  { id: 't5', text: 'Review PR card renewal steps', lane: 'later' },
  { id: 't6', text: 'Write LinkedIn post on discovery', lane: 'later' },
  { id: 't7', text: 'Prepare for Wednesday interview', lane: 'today', done: true, doneOn: 'Tue' },
  { id: 't8', text: 'Sentence game: 3 rounds', lane: 'today', done: true, doneOn: 'Mon' },
];

export const weeklyFocus = {
  week: 'Week 48',
  fridayReview: {
    due: 'Friday',
    questions: ['What moved forward?', 'What got stuck, and why?', 'One thing to change next week'],
  },
};

// Source later: Monkey Business
export const spending = {
  month: 'November',
  currency: 'CAD',
  spent: 3_420,
  budget: 4_200,
  daysLeft: 2,
  top: [
    { category: 'Groceries', amount: 820 },
    { category: 'Transport', amount: 410 },
    { category: 'Eating out', amount: 365 },
  ],
};
