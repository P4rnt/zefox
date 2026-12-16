/* Personal Life OS — screen sample-data vocabulary.
   Every page of the 152-screen inventory maps to one of the layout archetypes in
   public/assets/js/screen-render.js. This file holds the content used to render
   the "screen blueprint" previews (phones / cards). It is deterministic so the
   gallery never shifts between builds. */
(function () {
  const N = {};
  const H = { d: 'Done', p: 'Progress', n: 'Next' };
  const check = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>';
  const ic = (n) => (window.LIFEOS_ICONS && window.LIFEOS_ICONS[n]) || '';
  const svg = (n, s) => '<svg width="' + (s || 18) + '" height="' + (s || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ic(n) + '</svg>';

  /* helpers used by screen-render.js */
  N.H = H; N.svg = svg; N.check = check;
  N.tints = { butter: '#fbe9a6', blush: '#f9d9e1', sage: '#d7ecdc', peach: '#fbe0c6', sky: '#dce9fb', lav: '#e5e0fb', coral: '#f9b8ae' };
  N.pick = (arr, seed) => arr[seed % arr.length];

  /* Per-module sample content. Keys are module slug; values feed the renderer. */
  N.moduleSample = function (mod, screen, index) {
    const t = mod.tint; const dark = t === 'lav' || t === 'blush';
    const base = {
      modName: mod.name, tint: t, icon: mod.icon,
      kicker: mod.name, screenName: screen.name, screenId: screen.id,
      titles: [
        { a: String(screen.name || '').split(' ')[0], b: String(screen.name || '').split(' ').slice(1).join(' ') || 'Overview' },
      ],
      tintLight: N.tints[t], tintDeep: N.tints[t === 'butter' ? 'peach' : t],
    };
    switch (mod.slug) {
      case 'onboarding':
        return Object.assign(base, {
          type: 'onboarding',
          hero: ['Welcome to your', 'life OS'],
          body: 'One place for academics, habits, study, travel, money and goals. Works offline, syncs when online.',
          chips: ['Language', 'Profile', 'Life areas'],
          primary: index >= 4 ? 'Finish setup' : 'Continue',
        });
      case 'authentication':
        return Object.assign(base, {
          type: 'auth',
          hero: ['Welcome', 'back.'],
          body: 'Your data stays yours. Sign in to sync across devices, or keep working offline.',
          fields: ['Email address', 'Password'],
          primary: screen.name.includes('Create') ? 'Create account' : screen.name.includes('Forgot') ? 'Send reset link' : screen.name.includes('Recovery') ? 'Start recovery' : 'Sign in',
          link: screen.name.includes('Create') ? 'Already have an account? Sign in' : 'Create a new account',
        });
      case 'dashboard-today':
        return Object.assign(base, {
          type: 'today',
          greet: 'Good morning, Prashant',
          date: 'Wednesday · 16 December 2026',
          focus: ['Finish Thermodynamics unit 3', 'Physics record submission'],
          habits: [['Wake up 6:00', true], ['Read 20 pages', true], ['Workout 30 min', false], ['No phone after 11', false]],
          timeline: [['07:30', 'Morning routine'], ['09:00', 'Thermodynamics · study block'], ['13:00', 'Maths lecture'], ['18:00', 'Gym + review']],
        });
      case 'habit-management':
        return Object.assign(base, {
          type: 'habits',
          habits: [['Wake up 6:00', '21-day streak', 82, 'butter'], ['Read 20 pages', '14-day streak', 68, 'blush'], ['Workout 30 min', '9-day streak', 54, 'sage'], ['Journal', '4-day streak', 38, 'sky']],
        });
      case 'academic-management':
        return Object.assign(base, {
          type: 'academics',
          stats: [['Semester', '4th · 2026-27'], ['Subjects', '6 enrolled'], ['Syllabus', '64% complete']],
          subjects: [['Thermodynamics', 'ME-402', 72, 'butter'], ['Fluid Mechanics', 'ME-404', 58, 'blush'], ['Machine Design', 'ME-406', 44, 'sage'], ['Mathematics III', 'MA-401', 86, 'sky']],
        });
      case 'study-management':
        return Object.assign(base, {
          type: 'study',
          timer: '24:18',
          subject: 'Thermodynamics · Unit 3',
          goal: '60 min planned',
          today: [['Chemistry revision', '45 min'], ['Fluid Mechanics', '30 min'], ['Maths practice', '25 min']],
        });
      case 'college-management':
        return Object.assign(base, {
          type: 'college',
          attendance: [['Thermodynamics', 92], ['Fluid Mechanics', 84], ['Machine Design', 71], ['Lab · Physics', 96]],
          today: [['09:00', 'Thermodynamics · Room 204'], ['11:00', 'Fluid Mechanics · Lab 2'], ['14:00', 'Machine Design · Room 108']],
          alerts: ['Physics practical record due Friday'],
        });
      case 'examination-revision':
        return Object.assign(base, {
          type: 'exams',
          countdown: [['Physics End-Sem', '12 days', 'peach'], ['Thermodynamics Mid', '18 days', 'sky'], ['Fluid Mechanics', '25 days', 'blush']],
          prep: [['Thermodynamics', 72], ['Fluid Mechanics', 58], ['Machine Design', 44], ['Mathematics III', 86]],
        });
      case 'task-management':
        return Object.assign(base, {
          type: 'tasks',
          groups: [
            ['Today', [['Finish Thermo unit 3', true, 'High'], ['Physics record submission', false, 'High'], ['Buy graph paper', false, 'Low']]],
            ['Upcoming', [['Revise Fluid Mech notes', false, 'Medium'], ['Plan weekly budget', false, 'Low']]],
          ],
        });
      case 'calendar-time-management':
        return Object.assign(base, {
          type: 'calendar',
          week: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
          days: [
            [['Thermo', 'butter'], ['Maths', 'sky']],
            [['Fluid', 'blush']],
            [['Thermo', 'butter'], ['Gym', 'sage']],
            [['Lab', 'peach']],
            [['Machine', 'lav']],
            [['Study', 'butter']],
            [],
          ],
          today: 2,
        });
      case 'travel-management':
        return Object.assign(base, {
          type: 'travel',
          trips: [['Home → Campus', 'Daily commute · 12 km', 'Today 07:20', 'butter'], ['Delhi trip', '24–28 Dec · 428 km', 'Planned', 'blush'], ['Field visit', 'Sat · 46 km', 'Draft', 'sage']],
          expense: [['Fuel', '₹420'], ['Metro card top-up', '₹200']],
        });
      case 'health-wellness':
        return Object.assign(base, {
          type: 'wellness',
          stats: [['Sleep', '7h 12m', 'sage'], ['Water', '1.8 / 2.5 L', 'sky'], ['Mood', 'Calm', 'butter'], ['Exercise', '30 min', 'blush']],
          log: [['06:30', 'Wake up · energy 7/10'], ['08:00', 'Breakfast · oats & fruit'], ['13:30', 'Lunch · dal, rice, salad'], ['19:00', 'Workout · 30 min strength']],
        });
      case 'goals-management':
        return Object.assign(base, {
          type: 'goals',
          goals: [['Score 8.5+ SGPA', 68, 'butter', 'Physics · Maths · Thermo'], ['Read 24 books this year', 54, 'blush', '13 of 24 done'], ['Build Personal Life OS', 42, 'sage', 'Design QA in progress']],
        });
      case 'project-management':
        return Object.assign(base, {
          type: 'projects',
          projects: [['Personal Life OS', 'Active', 62, 'butter', ['Design', 'Build', 'QA']], ['Physics lab project', 'Draft', 35, 'blush', ['Research', 'Write-up']], ['Portfolio site', 'Active', 80, 'sage', ['Content', 'Launch']]],
        });
      case 'notes-knowledge':
        return Object.assign(base, {
          type: 'notes',
          notes: [['Thermodynamics — laws & cycles', 'Subject note · 2 days ago', 'butter'], ['Physics formula sheet', 'Formula library · 4 days ago', 'blush'], ['Journal — 15 Dec', 'Journal · yesterday', 'sage'], ['Research refs', 'Knowledge · 1 week ago', 'sky']],
        });
      case 'finance':
        return Object.assign(base, {
          type: 'finance',
          stats: [['Spent this month', '₹6,240', 'peach'], ['Budget left', '₹3,760', 'sage'], ['Savings goal', '₹12,000 / ₹20,000', 'sky']],
          cats: [['Food', '₹2,140', 42, 'butter'], ['Transport', '₹1,280', 26, 'blush'], ['Books & print', '₹960', 18, 'sage'], ['Other', '₹640', 14, 'sky']],
        });
      case 'analytics-insights':
        return Object.assign(base, {
          type: 'analytics',
          kpis: [['Study hours', '18.5', '+12% vs last week'], ['Habit consistency', '82%', '4 week high'], ['Tasks done', '31 / 38', '82% done'], ['Spend', '₹6,240', 'under budget']],
          bars: [58, 74, 46, 88, 63, 91, 52],
        });
      case 'ai-assistant':
        return Object.assign(base, {
          type: 'ai',
          chat: [['user', 'How much Thermodynamics did I study this week?'], ['ai', 'You studied 4h 20m of Thermodynamics this week (Mon–Sun), across 5 sessions. Source: 5 linked study sessions; cancelled sessions excluded.'], ['user', 'Plan tomorrow around my lectures.'], ['ai', 'Proposed: 2 study blocks + 1 gym block. Review and confirm before I add them.']],
        });
      case 'notifications':
        return Object.assign(base, {
          type: 'notifications',
          items: [['Physics record due Friday', 'College · 2 hours ago', 'unread', 'butter'], ['Habit streak: 21 days!', 'Habits · yesterday', 'read', 'blush'], ['Exam countdown: 12 days', 'Exams · yesterday', 'read', 'sage'], ['Sync completed', 'Backup · 2 days ago', 'read', 'sky']],
        });
      case 'settings-personalization':
        return Object.assign(base, {
          type: 'settings',
          rows: [['Profile & Account', 'Prashant Kumar'], ['Appearance', 'Cream paper · Light'], ['Language & Region', 'English · Asia/Kolkata'], ['Privacy & Permissions', '3 permissions on'], ['Security', 'Passkey + password'], ['Integration Management', 'Google Calendar on']],
        });
      case 'backup-synchronization':
        return Object.assign(base, {
          type: 'sync',
          state: 'Synced 2 min ago',
          stats: [['Pending ops', '0', 'sage'], ['Devices', '2', 'sky'], ['Last backup', 'Today, 09:14', 'butter'], ['Offline queue', 'Empty', 'blush']],
          timeline: [['09:14', 'Backup complete · 148 records'], ['09:12', '5 study sessions pushed'], ['08:30', 'Habit log saved locally']],
        });
      default:
        return base;
    }
  };

  window.LIFEOS_SAMPLES = N;
})();
