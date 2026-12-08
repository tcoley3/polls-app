// Poll Board - API checker for students (Node 18+, no dependencies).
//   1. In one terminal start your server:   node server.js
//   2. In another terminal run this file:   node api-test.js
//      (different port?                     node api-test.js http://localhost:4000)
// Restart your server before each run so the list of polls starts empty.
const BASE = process.argv[2] || 'http://localhost:3000';

async function call(method, path, body, raw) {
  const options = { method, headers: {} };
  if (raw !== undefined) { options.body = raw; options.headers['Content-Type'] = 'application/json'; }
  else if (body !== undefined) { options.body = JSON.stringify(body); options.headers['Content-Type'] = 'application/json'; }
  const res = await fetch(BASE + path, options);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (e) { /* not JSON */ }
  return { status: res.status, type: res.headers.get('content-type') || '', json };
}

const isError = (r, status) => r.status === status && r.json && typeof r.json.error === 'string';
const votesOf = (poll, id) => {
  const o = poll && Array.isArray(poll.options) && poll.options.find((x) => x.id === id);
  return o ? o.votes : undefined;
};

let poll = {};   // shared between tests: the poll created in test 2
let optId;       // id of the option we vote for

// Each test returns a list of problems. An empty list means PASS.
const tests = [
  ['GET /api/polls returns 200 and a JSON array', async () => {
    const r = await call('GET', '/api/polls');
    const p = [];
    if (r.status !== 200) p.push('status is ' + r.status + ', expected 200');
    if (!Array.isArray(r.json)) p.push('body is not a JSON array');
    if (!r.type.includes('application/json')) p.push('Content-Type is not application/json');
    return p;
  }],

  ['POST /api/polls creates a poll (201, trimmed text, options with id/text/votes 0)', async () => {
    const r = await call('POST', '/api/polls', { question: '  Best language?  ', options: [' JavaScript ', 'Python', 'Java'] });
    const p = [];
    if (r.status !== 201) p.push('status is ' + r.status + ', expected 201');
    poll = r.json || {};
    if (typeof poll.id !== 'number') p.push('id is not a number');
    if (poll.question !== 'Best language?') p.push('question was not trimmed: ' + JSON.stringify(poll.question));
    const o = poll.options;
    if (!Array.isArray(o) || o.length !== 3) p.push('options should be an array of 3');
    else {
      if (!o.every((x) => typeof x.id === 'number' && typeof x.text === 'string' && x.votes === 0)) p.push('each option needs a numeric id, a text and votes: 0');
      if (new Set(o.map((x) => x.id)).size !== 3) p.push('option ids must be unique within a poll');
      if (o[0].text !== 'JavaScript') p.push('option text was not trimmed');
    }
    if (typeof poll.createdAt !== 'string' || isNaN(Date.parse(poll.createdAt))) p.push('createdAt must be an ISO date string');
    optId = o && o[1] && o[1].id;
    return p;
  }],

  ['GET /api/polls lists polls newest first', async () => {
    const second = (await call('POST', '/api/polls', { question: 'Tabs or spaces?', options: ['Tabs', 'Spaces'] })).json || {};
    const r = await call('GET', '/api/polls');
    const p = [];
    if (typeof second.id !== 'number' || second.id === poll.id) p.push('every poll needs its own id');
    if (!Array.isArray(r.json) || r.json.length < 2) p.push('expected at least 2 polls in the list');
    else if (r.json[0].id !== second.id || r.json[1].id !== poll.id) p.push('the newest poll must come first');
    return p;
  }],

  ['POST /api/polls rejects a bad question (missing, blank, not a string, over 200 characters) with 400 + {error}', async () => {
    const p = [];
    const bodies = [
      ['missing question', { options: ['a', 'b'] }],
      ['blank question', { question: '   ', options: ['a', 'b'] }],
      ['question is a number', { question: 42, options: ['a', 'b'] }],
      ['201-character question', { question: 'x'.repeat(201), options: ['a', 'b'] }],
    ];
    for (const [name, body] of bodies) {
      const r = await call('POST', '/api/polls', body);
      if (!isError(r, 400)) p.push(name + ' -> status ' + r.status + ', expected 400 with {error}');
    }
    return p;
  }],

  ['POST /api/polls rejects bad options (not 2-5, blank, not strings, too long, duplicates) with 400 + {error}', async () => {
    const p = [];
    const bodies = [
      ['options missing', { question: 'Q?' }],
      ['options is not an array', { question: 'Q?', options: 'a,b' }],
      ['only one option', { question: 'Q?', options: ['a'] }],
      ['six options', { question: 'Q?', options: ['a', 'b', 'c', 'd', 'e', 'f'] }],
      ['blank option', { question: 'Q?', options: ['a', '  '] }],
      ['option is a number', { question: 'Q?', options: ['a', 7] }],
      ['101-character option', { question: 'Q?', options: ['a', 'x'.repeat(101)] }],
      ['duplicate options (ignoring case and spaces)', { question: 'Q?', options: ['Yes', ' yes '] }],
    ];
    for (const [name, body] of bodies) {
      const r = await call('POST', '/api/polls', body);
      if (!isError(r, 400)) p.push(name + ' -> status ' + r.status + ', expected 400 with {error}');
    }
    const ok = await call('POST', '/api/polls', { question: 'Five?', options: ['1', '2', '3', '4', '5'] });
    if (ok.status !== 201) p.push('exactly 5 options must be accepted -> status ' + ok.status);
    return p;
  }],

  ['POST /api/polls rejects invalid JSON and bodies that are not objects with 400 + {error}', async () => {
    const p = [];
    for (const [name, raw] of [['invalid JSON', '{not json'], ['body is an array', '["a","b"]'], ['body is null', 'null']]) {
      const r = await call('POST', '/api/polls', undefined, raw);
      if (!isError(r, 400)) p.push(name + ' -> status ' + r.status + ', expected 400 with {error}');
    }
    return p;
  }],

  ['GET /api/polls/:id returns the poll (200), or 404 + {error} for unknown and non-numeric ids', async () => {
    const p = [];
    const r = await call('GET', '/api/polls/' + poll.id);
    if (r.status !== 200 || !r.json || r.json.id !== poll.id) p.push('existing poll -> status ' + r.status + ', expected 200 and the poll');
    const a = await call('GET', '/api/polls/99999');
    if (!isError(a, 404)) p.push('unknown id -> status ' + a.status + ', expected 404 with {error}');
    const b = await call('GET', '/api/polls/abc');
    if (b.status !== 404) p.push('non-numeric id -> status ' + b.status + ', expected 404');
    return p;
  }],

  ['POST /api/polls/:id/vote counts votes, returns the updated poll and keeps the result', async () => {
    const p = [];
    const r1 = await call('POST', `/api/polls/${poll.id}/vote`, { optionId: optId });
    if (r1.status !== 200) p.push('first vote -> status ' + r1.status + ', expected 200');
    if (votesOf(r1.json, optId) !== 1) p.push('response should be the updated poll with 1 vote on the chosen option');
    const others = r1.json && Array.isArray(r1.json.options) ? r1.json.options.filter((o) => o.id !== optId) : [];
    if (!others.length || !others.every((o) => o.votes === 0)) p.push('other options must keep 0 votes');
    const r2 = await call('POST', `/api/polls/${poll.id}/vote`, { optionId: optId });
    if (votesOf(r2.json, optId) !== 2) p.push('second vote should make it 2');
    const g = await call('GET', '/api/polls/' + poll.id);
    if (votesOf(g.json, optId) !== 2) p.push('GET /api/polls/:id should show the stored votes (2)');
    return p;
  }],

  ['POST /api/polls/:id/vote errors: 400 for bad body, 404 for unknown option or poll', async () => {
    const p = [];
    const cases = [
      ['missing optionId', `/api/polls/${poll.id}/vote`, { body: {} }, 400],
      ['optionId is a string', `/api/polls/${poll.id}/vote`, { body: { optionId: String(optId) } }, 400],
      ['invalid JSON', `/api/polls/${poll.id}/vote`, { raw: '{oops' }, 400],
      ['option not in this poll', `/api/polls/${poll.id}/vote`, { body: { optionId: 9999 } }, 404],
      ['unknown poll', '/api/polls/99999/vote', { body: { optionId: 1 } }, 404],
    ];
    for (const [name, path, data, expected] of cases) {
      const r = await call('POST', path, data.body, data.raw);
      if (!isError(r, expected)) p.push(name + ' -> status ' + r.status + ', expected ' + expected + ' with {error}');
    }
    return p;
  }],

  ['Unknown /api routes and unsupported methods return 404 + {error}', async () => {
    const p = [];
    const a = await call('GET', '/api/nothing');
    if (!isError(a, 404)) p.push('GET /api/nothing -> status ' + a.status + ', expected 404 with {error}');
    const b = await call('DELETE', '/api/polls');
    if (!isError(b, 404)) p.push('DELETE /api/polls -> status ' + b.status + ', expected 404 with {error}');
    return p;
  }],
];

(async () => {
  let passed = 0;
  console.log('');
  for (let i = 0; i < tests.length; i++) {
    const [name, fn] = tests[i];
    let problems;
    try { problems = await fn(); }
    catch (err) { problems = ['the request failed: ' + err.message + ' (is the server running?)']; }
    const label = String(i + 1).padStart(2, ' ') + '. ' + name;
    if (problems.length === 0) { passed++; console.log('PASS ' + label); }
    else { console.log('FAIL ' + label); problems.forEach((m) => console.log('       - ' + m)); }
  }
  console.log(`\n${passed} of ${tests.length} tests passed\n`);
  process.exit(passed === tests.length ? 0 : 1);
})();
