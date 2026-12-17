/* Personal Life OS — Step 7 (Phase A2): Read-only Study Assistant page.
   Works immediately offline/without an API key via assistant-core.js deterministic record engine,
   and optionally upgrades open-ended questions through the ai-assistant Supabase Edge Function. */
import { appShell } from './public-app.mjs';

export function buildAssistant() {
  const body = `
    <section class="as-shell" id="as-root" aria-label="Study assistant">
      <div class="as-bar">
        <div class="as-bar-left">
          <span class="tag butter" id="as-mode-badge">Local record answers · ready</span>
          <span class="tag plain" id="as-count-badge">Waiting for sign-in…</span>
          <span class="tag sage">Read-only</span>
        </div>
        <div class="as-bar-right">
          <label class="as-toggle" title="Use the optional server AI function when a question is open-ended (requires AI_API_KEY in Supabase)">
            <input type="checkbox" id="as-ai-toggle" checked>
            <span>AI for open-ended</span>
          </label>
          <button type="button" class="btn sm ghost" id="as-refresh">Refresh</button>
          <button type="button" class="btn sm ghost" id="as-clear">Clear</button>
        </div>
      </div>

      <p class="as-privacy" role="note">
        Reads your own records only — it never adds, edits or deletes anything. Private journal entries, email and date of birth are never sent to AI.
      </p>

      <p class="as-status" id="as-status" role="status" aria-live="polite" hidden></p>

      <div class="as-feed" id="as-feed" aria-live="polite">
        <div class="as-empty" id="as-empty">
          <h2>Apne records se kuch bhi puchho</h2>
          <p>English ya Hinglish me puchho — exact numbers seedha tumhare logged study sessions, attendance, budget, tasks, timetable aur habits se aayenge.</p>
          <div class="as-starters">
            <button type="button" class="as-starter" data-ask="Aaj kya due hai?">
              Aaj kya due hai?
              <small>Classes, overdue tasks, quests &amp; reminders</small>
            </button>
            <button type="button" class="as-starter" data-ask="Is hafte kitna padha?">
              Is hafte kitna padha?
              <small>Study + focus timer minutes by subject</small>
            </button>
            <button type="button" class="as-starter" data-ask="Kya attendance 75% se kam hai?">
              Kya attendance 75% se kam hai?
              <small>Subject-wise %, safe misses &amp; recovery classes</small>
            </button>
            <button type="button" class="as-starter" data-ask="Is mahine kitna kharch hua?">
              Is mahine kitna kharch hua?
              <small>Spending, category share &amp; income balance</small>
            </button>
            <button type="button" class="as-starter" data-ask="Habits status">
              Habits status
              <small>Today’s check-ins &amp; active streaks</small>
            </button>
            <button type="button" class="as-starter" data-ask="Weekly overview">
              Weekly overview
              <small>One calm snapshot across your space</small>
            </button>
          </div>
        </div>
      </div>

      <form class="as-form" id="as-form" autocomplete="off">
        <input type="text" id="as-input" maxlength="500" placeholder="e.g. Is hafte Thermodynamics kitna padha?" aria-label="Ask a question about your records">
        <button type="submit" class="btn primary sm" id="as-send">Ask</button>
      </form>
    </section>`;

  return appShell({
    title: 'Assistant',
    page: 'assistant',
    active: 'assistant',
    heading: 'Study assistant',
    sub: 'Read-only answers from your own study sessions, attendance, budget, tasks and timetable.',
    extraHead: '<link rel="stylesheet" href="assets/css/assistant.css">',
    extraScripts: ['assets/js/assistant-core.js', 'assets/js/assistant.js'],
    body,
  });
}
