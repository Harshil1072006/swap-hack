import { esc, phases, roles } from './ui.js';
import { locale, localized, t } from './locale.js';

const icons = {
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  assignment: 'M4 6h16v14H4z M8 6V3h8v3 M4 12h16 M10 12v3h4v-3',
  reviews: 'M3 4h18v16H3z M7 9h10 M7 13h10 M7 17h6',
  certificates: 'M3 4h18v12H3z M9 16v5l3-2 3 2v-5 M7 8h10 M7 11h5',
  intake: 'M4 5h16v14H4z M4 13h5l2 2h2l2-2h5',
  swap: 'M3 8h17l-4-4 M21 16H4l4 4 M20 8l-4 4 M4 16l4-4',
  grading: 'M4 20V11h4v9 M10 20V4h4v16 M16 20v-7h4v7 M2 20h20',
  audit: 'M4 4h16v16H4z M8 8h8 M8 12h8 M8 16h8',
  schedule: 'M4 6h16v14H4z M8 3v6 M16 3v6 M4 10h16 M8 14h2 M14 14h2',
  find: 'M17 17l4 4 M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Z',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  sun: 'M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  moon: 'M20 15a8 8 0 0 1-11-11 8 8 0 1 0 11 11Z',
  arrow: 'M4 12h15l-5-5 M19 12l-5 5',
  close: 'M5 5l14 14 M5 19 19 5',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M9 9a3 3 0 1 1 4 2.8L12 13v1 M12 17h.01',
};
const icon = (name) => `<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name] ?? icons.overview}"/></svg>`;
const label = (text) => esc(t(text));
const navItem = ([key, name], tab) => `<button type="button" data-tab="${key}" title="${label(name)}"${key === tab ? ' aria-current="page"' : ''}>${icon(key)}<span>${label(name)}</span></button>`;
const actionLink = (key, name) => `<button type="button" class="wp-jump" data-tab="${key}">${label(name)}${icon('arrow')}</button>`;
const status = (text, tone = 'neutral') => `<span class="wp-status" data-tone="${tone}">${label(text)}</span>`;
const count = (rows) => Array.isArray(rows) ? rows.length : null;

export function workspaceOptions(state, organizerTabs, participantTabs, scopes) {
  const organizer = state.role === 'organizer';
  const entries = organizer && state.audit ? [...organizerTabs, ['audit', 'Audit and delivery']] : organizer ? organizerTabs : participantTabs;
  return entries.filter(([key]) => (!state.scope || state.scope === 'admin' || scopes[state.scope]?.includes(key)) &&
    (key !== 'assignment' || state.role === 'builder') &&
    (!['reviews', 'certificates'].includes(key) || state.role !== 'new') && (!state.staffEligible || key === 'overview'));
}

export function nextAction(state, options) {
  const allowed = new Set(options.map(([key]) => key));
  const { phase } = state.settings;
  if (state.role === 'organizer') {
    const key = ({ draft: 'overview', registration: 'intake', screening: 'swap', build: 'swap', review: 'grading', results: 'certificates' })[phase];
    const text = ({ overview: 'Open event settings', intake: 'Review entries', swap: 'Open matching', grading: 'Review scores', certificates: 'Open certificates' })[key];
    return { key: allowed.has(key) ? key : options[0]?.[0], text: allowed.has(key) ? text : options[0]?.[1], reason: 'Open the workspace section for the current phase.' };
  }
  if (state.staffEligible) return { key: null, reason: 'Verify your staff account to open organizer tools.' };
  if (state.invitation) return { key: null, reason: 'Review your teammate invitation before joining.' };
  if (state.role === 'new') return { key: null, reason: phase === 'registration' ? 'Complete your entry to take part.' : 'Registration is not open right now.' };
  if (phase === 'results' && allowed.has('certificates')) return { key: 'certificates', text: 'View certificates', reason: 'See the certificates available for your entry.' };
  if (allowed.has('reviews') && (state.assigned?.some((item) => !item.saved) || state.inbox?.some((item) => !item.question?.suggested))) {
    return { key: 'reviews', text: 'Open review queue', reason: 'A review or clarification is waiting for you.' };
  }
  if (state.role === 'builder' && allowed.has('assignment') && state.assignment && (phase === 'build' || state.assignment.reopened)) {
    return { key: 'assignment', text: 'Open my build', reason: state.assignment.submission && !state.assignment.reopened ? 'Your submission is saved. Check your build and its status.' : 'Open your anonymous brief and work through the build checkpoints.' };
  }
  return { key: null, reason: phase === 'screening' ? 'Your entry is waiting for screening.' : 'Check the event phase and your workspace for updates.' };
}

function cards(state) {
  const rows = [];
  if (state.staffEligible || state.invitation || state.role === 'new') return rows;
  if (state.role === 'organizer') {
    if (Array.isArray(state.people)) rows.push(['Pending verification', state.people.filter((p) => !p.verified).length, 'intake']);
    if (Array.isArray(state.problems)) rows.push(['Briefs to review', state.problems.filter((p) => p.status === 'new').length, 'intake']);
    if (Array.isArray(state.matches)) rows.push(['Prechecks pending', state.matches.filter((m) => !m.abandoned && m.submission && m.precheck === 'pending').length, 'grading']);
    if (Array.isArray(state.certificates)) rows.push(['Certificates issued', count(state.certificates), 'certificates']);
    return rows;
  }
  if (state.role !== 'judge') rows.push(['Your briefs', count(state.problems), 'overview']);
  if (state.role === 'builder') {
    const a = state.assignment;
    rows.push(['Build checkpoints', a ? `${Number(Boolean(a.plan)) + Number(Boolean(a.prototype))} / 2` : null, 'assignment']);
    rows.push(['Final submission', a?.submission ? 'Submitted' : a ? 'Not submitted' : null, 'assignment']);
  } else if (state.role === 'finder') {
    rows.push(['Clarifications pending', count(state.inbox?.filter((item) => !item.question?.suggested)), 'reviews']);
  }
  rows.push(['Reviews pending', count(state.assigned?.filter((item) => !item.saved)), 'reviews']);
  if (state.role !== 'builder') rows.push(['Your certificates', count(state.certificates), 'certificates']);
  return rows;
}

export function renderShell({ state, options, tab, heading, deadline, theme, compact, feedback, content }) {
  const current = options.find(([key]) => key === tab);
  const next = nextAction(state, options);
  const available = new Set(options.map(([key]) => key));
  const phase = phases[state.settings.phase] ?? state.settings.phase;
  const nav = options.map((item) => navItem(item, tab)).join('');
  const homeScreen = tab === options[0]?.[0];
  const stats = cards(state).filter(([, , key]) => available.has(key));
  const initials = [...heading.trim()][0]?.toUpperCase() ?? 'S';
  const shortcut = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform) ? '⌘' : 'Ctrl';
  return `<div class="wp-shell" data-theme="${theme}" data-compact="${compact}">
    <header class="wp-header">
      <div class="wp-header-start">
        <button type="button" class="wp-icon wp-mobile" data-wp-open="navigation" aria-label="${label('Open workspace menu')}" aria-haspopup="dialog">${icon('menu')}</button>
        <a href="${localized('/')}" class="wp-brand" aria-label="${label('Swap Hack home')}"><span aria-hidden="true">⇄</span><span>swap<span class="wp-accent">/</span>hack</span></a>
        <span class="wp-breadcrumb" aria-hidden="true">${label(current?.[1] ?? 'Workspace')}</span>
      </div>
      <button type="button" class="wp-search" data-wp-open="search" aria-label="${label('Search workspace pages')}" aria-haspopup="dialog">${icon('find')}<span>${label('Search workspace pages')}</span><kbd>${shortcut} K</kbd></button>
      <div class="wp-header-end">
        <button type="button" class="wp-icon" data-wp-open="guide" aria-label="${label('Workspace guide')}" aria-haspopup="dialog">${icon('help')}</button>
        <button type="button" class="wp-icon" data-wp-theme aria-label="${label(theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode')}">${icon(theme === 'dark' ? 'sun' : 'moon')}</button>
        <details class="wp-account">
          <summary aria-label="${label('Workspace account')}"><span class="wp-avatar" aria-hidden="true">${esc(initials)}</span><span class="wp-account-label">${label(roles[state.role] ?? 'Workspace')}</span></summary>
          <div class="wp-account-pop"><p>${label('Language')}</p><div class="wp-languages">${[['en','English'],['hi','हिंदी'],['gu','ગુજરાતી']].map(([code,name]) => `<button type="button" data-wp-language="${code}" aria-pressed="${code === locale}">${name}</button>`).join('')}</div><button type="button" class="wp-sign-out wp-account-guide" data-wp-open="guide" aria-haspopup="dialog">${label('Workspace guide')}</button><button type="button" class="wp-sign-out" data-sign-out>${label('Sign out')}</button></div>
        </details>
      </div>
    </header>
    <div class="wp-layout">
      <aside class="wp-sidebar">
        <p class="wp-nav-label">${label('Workspace')}</p>
        <nav aria-label="${label('Workspace sections')}">${nav}</nav>
        <div class="wp-side-bottom"><a href="${localized('/')}" title="${label('Event home')}">${icon('schedule')}<span>${label('Event home')}</span></a>
        <button type="button" data-wp-compact aria-expanded="${!compact}" aria-label="${label(compact ? 'Expand sidebar' : 'Collapse sidebar')}"><span aria-hidden="true">${compact ? '›' : '‹'}</span><span>${label('Collapse sidebar')}</span></button></div>
      </aside>
      <div class="wp-content" id="workspace-content" tabindex="-1">
        ${state.demo ? `<div class="wp-demo"><span><strong>${label('Demo event')}</strong> · ${label('Use fictional details')}</span><span><a href="${localized('/demo')}">${label('Switch demo role')}</a> · <a href="${localized('/workspace')}">${label('Return to live workspace')}</a></span></div>` : ''}
        <div class="wp-title"><div><p class="wp-kicker">${label(roles[state.role] ?? 'Workspace')}</p><h1 dir="auto">${esc(homeScreen ? heading : t(current?.[1] ?? 'Workspace'))}</h1>
        <div class="wp-meta">${status(phase, 'phase')}${deadline ? `<span>${esc(deadline)}</span>` : ''}${state.staff ? `<span>${esc(state.staff)}</span>` : ''}</div></div>
        ${homeScreen && next.key && next.key !== tab ? actionLink(next.key, next.text) : ''}</div>
        <p class="notice" id="workspace-feedback" role="status" tabindex="-1"${feedback ? '' : ' hidden'}>${esc(feedback)}</p>
        ${homeScreen ? `<section class="wp-summary" aria-labelledby="wp-today"><div class="wp-summary-head"><div><p class="wp-kicker">${label('Event workspace')}</p><h2 id="wp-today">${label('At a glance')}</h2></div>${icon('schedule')}</div>
          <p class="wp-summary-note">${label(next.reason)}</p>
          ${stats.length ? `<div class="wp-stats">${stats.map(([name, value, key]) => `<button type="button" class="wp-stat" data-tab="${key}"><span>${label(name)}</span><strong>${value === null ? '—' : typeof value === 'number' ? esc(new Intl.NumberFormat(locale).format(value)) : label(String(value))}</strong>${icon('arrow')}</button>`).join('')}</div>` : ''}
        </section>` : ''}
        <div class="wp-screen">${content}</div>
      </div>
    </div>
    <dialog class="wp-dialog" data-wp-dialog="search" aria-labelledby="wp-search-title"><div class="wp-dialog-head"><h2 id="wp-search-title">${label('Jump to a page')}</h2><button class="wp-icon" type="button" data-wp-close aria-label="${label('Close')}">${icon('close')}</button></div>
    <label class="wp-search-field">${icon('find')}<input type="search" autocomplete="off" data-wp-query aria-label="${label('Search workspace pages')}" placeholder="${label('Search workspace pages')}"></label><p class="wp-search-empty" role="status" hidden>${label('No matching pages.')}</p>
    <nav class="wp-dialog-nav" aria-label="${label('Search results')}">${nav}</nav></dialog>
    <dialog class="wp-dialog wp-drawer" data-wp-dialog="navigation" aria-labelledby="wp-drawer-title"><div class="wp-dialog-head"><h2 id="wp-drawer-title">${label('Workspace')}</h2><button class="wp-icon" type="button" data-wp-close aria-label="${label('Close')}">${icon('close')}</button></div><nav class="wp-dialog-nav" aria-label="${label('Workspace sections')}">${nav}</nav><a href="${localized('/')}" class="wp-drawer-home">${label('Event home')}</a></dialog>
    <dialog class="wp-dialog" data-wp-dialog="guide" aria-labelledby="wp-guide-title"><div class="wp-dialog-head"><h2 id="wp-guide-title">${label('Workspace guide')}</h2><button class="wp-icon" type="button" data-wp-close aria-label="${label('Close')}">${icon('close')}</button></div><p class="wp-guide-progress" data-wp-progress aria-live="polite"></p>
    <ol class="wp-guide-list"><li data-wp-step>${label('Check the current event phase and what to do next.')}</li><li data-wp-step hidden>${label('Use the workspace menu to open the sections available to your role.')}</li><li data-wp-step hidden>${label('Keep identities out of anonymous briefs and submissions.')}</li><li data-wp-step hidden>${label('Check for the saved confirmation after sending a form.')}</li></ol>
    <div class="wp-guide-controls"><button type="button" data-wp-prev class="wp-sign-out">${label('Back')}</button><button type="button" data-wp-next class="wp-jump">${label('Next')}</button></div></dialog>
  </div>`;
}

const normalize = (query) => String(query).normalize('NFKC').trim().toLowerCase();
export function matchesPage(name, query) {
  const n = normalize(name);
  return normalize(query).split(/\s+/).every((token) => n.includes(token));
}
