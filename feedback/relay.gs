// Flight Settings Planner feedback relay (Google Apps Script web app).
// The planner POSTs a crew note here; this script files it as an issue in the private feedback repository.
// The GitHub token lives only in this script's Script Properties, never in the planner.
// Script Properties: GITHUB_TOKEN (fine-grained, Issues read/write on the feedback repo only),
//                    REPO (owner/name, e.g. TheDude89/flight-planner-feedback), APP_KEY (same value as FEEDBACK.key in the planner).
// Setup steps: docs/feedback-setup.md

var KINDS = {wrong: "Something's wrong", confusing: 'Confusing', idea: 'Idea', result: 'Field result'};
var MAX_NOTE = 5000, MAX_CONTEXT = 20000, MAX_PER_HOUR = 30;

function doPost(e) {
  try { return reply(handle(JSON.parse(e.postData.contents))); }
  catch (err) { return reply({ok: false, error: 'bad request'}); }
}

function doGet() { return reply({ok: true, service: 'flight-planner-feedback'}); }

function handle(n) {
  var P = PropertiesService.getScriptProperties();
  if (!n || n.key !== P.getProperty('APP_KEY')) return {ok: false, error: 'bad key'};
  var note = String(n.note || '').trim();
  if (!note) return {ok: false, error: 'empty'};
  var cache = CacheService.getScriptCache(), id = String(n.id || '').slice(0, 64);
  if (id) { var seen = cache.get('id:' + id); if (seen) return {ok: true, number: Number(seen), duplicate: true}; }
  var hour = 'h:' + Math.floor(Date.now() / 3600000), count = Number(cache.get(hour) || 0);
  if (count >= MAX_PER_HOUR) return {ok: false, error: 'busy'};
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (id) { var again = cache.get('id:' + id); if (again) return {ok: true, number: Number(again), duplicate: true}; }
    var kind = KINDS[n.kind] || '', name = clean(String(n.name || '').slice(0, 60));
    var first = note.split('\n')[0].replace(/\s+/g, ' ');
    var title = (kind ? '[' + kind + '] ' : '') + (first.length > 70 ? first.slice(0, 67) + '...' : first);
    var body = clean(note.slice(0, MAX_NOTE)) + '\n\n' +
      '**From:** ' + (name || 'not given') + ' · **Sent:** ' + clean(String(n.at || new Date().toISOString())) +
      (n.context ? '\n\n<details><summary>What was on the screen</summary>\n\n```\n' +
        String(n.context).slice(0, MAX_CONTEXT).replace(/```/g, "'''") + '\n```\n</details>' : '');
    var labels = ['feedback']; if (kind) labels.push(kind);
    var r = UrlFetchApp.fetch('https://api.github.com/repos/' + P.getProperty('REPO') + '/issues', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: {Authorization: 'Bearer ' + P.getProperty('GITHUB_TOKEN'), Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'},
      payload: JSON.stringify({title: clean(title), body: body, labels: labels})
    });
    if (r.getResponseCode() !== 201) return {ok: false, error: 'github ' + r.getResponseCode()};
    var num = JSON.parse(r.getContentText()).number;
    if (id) cache.put('id:' + id, String(num), 21600);
    cache.put(hour, String(count + 1), 3700);
    return {ok: true, number: num};
  } finally { lock.releaseLock(); }
}

// Stop notes from pinging GitHub users or linking other issues by accident.
function clean(s) { return s.replace(/@(?=\w)/g, '@\u200b').replace(/(^|\s)#(?=\d)/g, '$1#\u200b'); }

function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
