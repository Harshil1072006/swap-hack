import assert from 'node:assert/strict';
import test from 'node:test';
import { matchesPage, nextAction, renderShell, workspaceOptions } from '../public/workspace-shell.js';

const organizer = [['overview', 'Event settings'], ['intake', 'Entries and briefs'], ['swap', 'Match builders'],
  ['grading', 'Review and results'], ['certificates', 'Certificates']];
const participant = [['overview', 'Overview'], ['assignment', 'My build'], ['reviews', 'Review queue'], ['certificates', 'Certificates']];
const scopes = { intake: ['intake', 'swap'], judging: ['grading'], publication: ['grading', 'certificates', 'audit'] };
const options = (state) => workspaceOptions(state, organizer, participant, scopes);
const roleState = (role, phase = 'build', rest = {}) => ({ role, settings: { phase }, ...rest });
const keys = (state) => options(state).map(([key]) => key);

test('entry, builder, finder, judge and staff verification get only applicable pages', () => {
  assert.deepEqual(keys(roleState('new', 'registration')), ['overview']);
  assert.deepEqual(keys(roleState('builder')), ['overview', 'assignment', 'reviews', 'certificates']);
  for (const role of ['finder', 'evaluator', 'judge']) assert.deepEqual(keys(roleState(role)), ['overview', 'reviews', 'certificates']);
  assert.deepEqual(keys(roleState('builder', 'build', { staffEligible: true })), ['overview']);
});
test('organizer search and navigation cannot advertise another staff scope', () => {
  assert.deepEqual(keys(roleState('organizer', 'screening', { scope: 'intake', audit: [] })), ['intake', 'swap']);
  assert.deepEqual(keys(roleState('organizer', 'review', { scope: 'judging', audit: [] })), ['grading']);
  assert.deepEqual(keys(roleState('organizer', 'results', { scope: 'publication', audit: [] })), ['grading', 'certificates', 'audit']);
  assert.deepEqual(keys(roleState('organizer', 'results', { scope: 'unknown' })), []);
});
test('next actions follow real assignment, review and event state', () => {
  const pending = roleState('builder');
  assert.equal(nextAction(pending, options(pending)).key, null);
  const assigned = roleState('builder', 'build', { assignment: {} });
  assert.equal(nextAction(assigned, options(assigned)).key, 'assignment');
  const judge = roleState('judge', 'review', { assigned: [{ saved: null }] });
  assert.equal(nextAction(judge, options(judge)).key, 'reviews');
  const after = roleState('judge', 'results', { assigned: [{ saved: null }] });
  assert.equal(nextAction(after, options(after)).key, 'certificates');
  const invite = roleState('new', 'registration', { invitation: { id: 'demo' } });
  assert.equal(nextAction(invite, options(invite)).key, null);
});
test('heading and deadline are escaped; unavailable values are not fake zeroes', () => {
  const state = roleState('builder', 'build', { demo: true, problems: [], assigned: [] });
  const html = renderShell({ state, options: options(state), tab: 'overview', heading: '<b>Example</b>',
    deadline: '<em>Deadline</em>', theme: 'dark', compact: false, feedback: '', content: '<p>Trusted template</p>' });
  assert.match(html, /&lt;b&gt;Example&lt;\/b&gt;/);
  assert.match(html, /&lt;em&gt;Deadline&lt;\/em&gt;/);
  assert.match(html, /Build checkpoints<\/span><strong>—/);
  assert.match(html, /Your briefs<\/span><strong>0/);
  assert.match(html, /Review queue/);
  assert.match(html, /Switch demo role/);
});
test('page filtering handles case, multiple terms and localized text', () => {
  assert.equal(matchesPage('Review and results', '  RESULTS review '), true);
  assert.equal(matchesPage('Review and results', 'certificates'), false);
  assert.equal(matchesPage('પ્રમાણપત્રો', 'પ્રમાણ'), true);
  assert.equal(matchesPage('Review and results', ''), true);
});
