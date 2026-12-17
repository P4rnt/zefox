/* Personal Life OS — Step 9 (Phase B2): 4 remaining live core modules for 21/21 coverage.
   - notes.html    (Notes & Knowledge)
   - exams.html    (Exams & Revision)
   - projects.html (Projects & Milestones)
   - travel.html   (Travel & Commute + Packing list) */
import { appShell } from './public-app.mjs';

const HEAD = '<link rel="stylesheet" href="assets/css/modules-extra.css">';
const SCRIPT = ['assets/js/modules-extra.js'];

export function buildNotes() {
  const body = `
    <section class="mx-wrap" id="mod-notes" aria-label="Notes and knowledge">
      <div class="mx-toolbar">
        <input class="mx-input mx-search" id="nt-search" type="search" placeholder="Search title, body or tags…" aria-label="Search notes">
        <div class="mx-chips" id="nt-filters" role="group" aria-label="Filter notes">
          <button type="button" class="mx-chip on" data-nt-filter="all">All</button>
          <button type="button" class="mx-chip" data-nt-filter="pinned">Pinned</button>
        </div>
        <button type="button" class="btn primary sm" id="nt-new-btn">+ New note</button>
      </div>

      <form class="lite-card mx-form" id="nt-form" hidden>
        <div class="app-card-head">
          <h3 id="nt-form-title">New note</h3>
          <button type="button" class="btn sm ghost" id="nt-cancel">Close</button>
        </div>
        <input type="hidden" id="nt-id" value="">
        <div class="mx-row2">
          <input class="mx-input" id="nt-title" type="text" maxlength="160" placeholder="Note title (required)" required aria-label="Note title">
          <input class="mx-input" id="nt-subject" type="text" maxlength="60" placeholder="Subject / topic (optional)" aria-label="Subject">
        </div>
        <textarea class="mx-textarea" id="nt-body" rows="6" maxlength="20000" placeholder="Write class notes, formulas, summaries or links…" aria-label="Note body"></textarea>
        <div class="mx-row2">
          <input class="mx-input" id="nt-tags" type="text" maxlength="120" placeholder="Tags (comma-separated, e.g. exam, unit-3)" aria-label="Tags">
          <label class="mx-check"><input type="checkbox" id="nt-pinned"> <span>Pin to top</span></label>
        </div>
        <p class="mx-msg" id="nt-msg" role="status" aria-live="polite" hidden></p>
        <div class="mx-actions">
          <button type="submit" class="btn primary sm" id="nt-save">Save note</button>
        </div>
      </form>

      <div class="mx-grid" id="nt-list"></div>
      <div class="lite-card mx-empty" id="nt-empty" hidden>
        <h3>No notes yet</h3>
        <p>Keep quick lecture notes, formula sheets, and reading summaries right alongside your classes and exams.</p>
        <button type="button" class="btn butter sm" id="nt-empty-add">Create first note</button>
      </div>
    </section>`;
  return appShell({
    title: 'Notes', page: 'notes', active: 'notes',
    heading: 'Notes & knowledge',
    sub: 'Searchable, pinnable notes organised by subject and tags.',
    extraHead: HEAD, extraScripts: SCRIPT, body,
  });
}

export function buildExams() {
  const body = `
    <section class="mx-wrap" id="mod-exams" aria-label="Exams and revision">
      <form class="lite-card mx-form" id="ex-form">
        <div class="app-card-head">
          <h3>Add an exam</h3>
          <a class="mx-link" href="study.html">Open Study timer →</a>
        </div>
        <div class="mx-row3">
          <input class="mx-input" id="ex-subject" type="text" maxlength="80" placeholder="Subject (e.g. Thermodynamics)" required aria-label="Subject">
          <input class="mx-input" id="ex-title" type="text" maxlength="120" placeholder="Paper / label (e.g. Mid-sem)" aria-label="Exam label">
          <input class="mx-input" id="ex-date" type="date" required aria-label="Exam date">
        </div>
        <div class="mx-row2">
          <input class="mx-input" id="ex-target" type="text" maxlength="30" placeholder="Target score (optional, e.g. 85%)" aria-label="Target score">
          <input class="mx-input" id="ex-notes" type="text" maxlength="300" placeholder="Room, syllabus note or weightage (optional)" aria-label="Exam notes">
        </div>
        <p class="mx-msg" id="ex-msg" role="status" aria-live="polite" hidden></p>
        <div class="mx-actions">
          <button type="submit" class="btn primary sm" id="ex-save">+ Add exam</button>
        </div>
      </form>

      <div class="mx-stack" id="ex-list"></div>
      <div class="lite-card mx-empty" id="ex-empty" hidden>
        <h3>No exams added yet</h3>
        <p>Add upcoming tests to see countdowns, break down syllabus topics, and count your revision rounds.</p>
      </div>
    </section>`;
  return appShell({
    title: 'Exams', page: 'exams', active: 'exams',
    heading: 'Exams & revision',
    sub: 'Countdowns, syllabus checklists and revision counters in one calm place.',
    extraHead: HEAD, extraScripts: SCRIPT, body,
  });
}

export function buildProjects() {
  const body = `
    <section class="mx-wrap" id="mod-projects" aria-label="Projects and milestones">
      <div class="mx-toolbar">
        <div class="mx-chips" id="pr-filters" role="group" aria-label="Filter projects">
          <button type="button" class="mx-chip on" data-pr-filter="all">All</button>
          <button type="button" class="mx-chip" data-pr-filter="active">Active</button>
          <button type="button" class="mx-chip" data-pr-filter="paused">Paused</button>
          <button type="button" class="mx-chip" data-pr-filter="done">Done</button>
        </div>
        <a class="mx-link" href="goals.html">See Goals →</a>
      </div>

      <form class="lite-card mx-form" id="pr-form">
        <div class="app-card-head"><h3>Start a project</h3></div>
        <div class="mx-row3">
          <input class="mx-input" id="pr-title" type="text" maxlength="140" placeholder="Project title (e.g. Final year app)" required aria-label="Project title">
          <input class="mx-input" id="pr-area" type="text" maxlength="40" placeholder="Area (e.g. College, Personal)" aria-label="Area">
          <input class="mx-input" id="pr-deadline" type="date" aria-label="Deadline">
        </div>
        <input class="mx-input" id="pr-desc" type="text" maxlength="500" placeholder="Short goal or outcome (optional)" aria-label="Description">
        <p class="mx-msg" id="pr-msg" role="status" aria-live="polite" hidden></p>
        <div class="mx-actions">
          <button type="submit" class="btn primary sm" id="pr-save">+ Add project</button>
        </div>
      </form>

      <div class="mx-stack" id="pr-list"></div>
      <div class="lite-card mx-empty" id="pr-empty" hidden>
        <h3>No projects yet</h3>
        <p>Track college assignments, hackathons or personal builds with step-by-step milestones.</p>
      </div>
    </section>`;
  return appShell({
    title: 'Projects', page: 'projects', active: 'projects',
    heading: 'Projects',
    sub: 'Break multi-week builds and submissions into clear milestones.',
    extraHead: HEAD, extraScripts: SCRIPT, body,
  });
}

export function buildTravel() {
  const body = `
    <section class="mx-wrap" id="mod-travel" aria-label="Travel and packing">
      <form class="lite-card mx-form" id="tr-form">
        <div class="app-card-head">
          <h3>Plan a trip</h3>
          <a class="mx-link" href="budget.html">Open Budget →</a>
        </div>
        <div class="mx-row2">
          <input class="mx-input" id="tr-title" type="text" maxlength="120" placeholder="Trip name (e.g. Home for Diwali)" required aria-label="Trip name">
          <input class="mx-input" id="tr-dest" type="text" maxlength="100" placeholder="Destination (e.g. Patna, Bihar)" aria-label="Destination">
        </div>
        <div class="mx-row3">
          <label class="mx-lab">Start date<input class="mx-input" id="tr-start" type="date" required></label>
          <label class="mx-lab">End date<input class="mx-input" id="tr-end" type="date"></label>
          <label class="mx-lab">Budget (₹)<input class="mx-input" id="tr-budget" type="number" min="0" step="50" placeholder="0"></label>
        </div>
        <input class="mx-input" id="tr-notes" type="text" maxlength="400" placeholder="Train/flight number or notes (optional)" aria-label="Trip notes">
        <p class="mx-msg" id="tr-msg" role="status" aria-live="polite" hidden></p>
        <div class="mx-actions">
          <button type="submit" class="btn primary sm" id="tr-save">+ Add trip</button>
        </div>
      </form>

      <div class="mx-stack" id="tr-list"></div>
      <div class="lite-card mx-empty" id="tr-empty" hidden>
        <h3>No trips planned yet</h3>
        <p>Keep travel dates, ticket notes, estimated budget and a packing checklist together.</p>
      </div>
    </section>`;
  return appShell({
    title: 'Travel', page: 'travel', active: 'travel',
    heading: 'Travel & packing',
    sub: 'Upcoming trips, dates, ticket notes and a packing checklist.',
    extraHead: HEAD, extraScripts: SCRIPT, body,
  });
}
