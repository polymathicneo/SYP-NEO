const fs = require('fs');
const p = 'public/js/socket.js';
let s = fs.readFileSync(p, 'utf8');
const start = s.indexOf('function logActivity');
const end = s.indexOf('function showToast');
const replacement = [
  'function logActivity(text, type = \'\') {',
  '  const feed = document.getElementById(\'activity-feed\');',
  '  if (!feed) {',
  '    if (typeof pushNotification === \'function\') pushNotification(text, type);',
  '    return;',
  '  }',
  '',
  '  const status = getActivityStatus(type);',
  '  const time = new Date().toLocaleTimeString([], { hour: \'2-digit\', minute: \'2-digit\' });',
  '',
  '  const item = document.createElement(\'div\');',
  '  item.className = `activity-item ${type}`;',
  '',
  '  const copy = document.createElement(\'div\');',
  '  copy.className = \'activity-copy\';',
  '',
  '  const title = document.createElement(\'strong\');',
  '  title.textContent = text;',
  '',
  '  const meta = document.createElement(\'span\');',
  '  meta.textContent = `${time} · BUS-01`;',
  '',
  '  copy.appendChild(title);',
  '  copy.appendChild(meta);',
  '',
  '  const statusEl = document.createElement(\'span\');',
  '  statusEl.className = `activity-status ${status.className}`;',
  '  statusEl.textContent = status.label;',
  '',
  '  item.appendChild(copy);',
  '  item.appendChild(statusEl);',
  '',
  '  feed.prepend(item);',
  '  while (feed.children.length > 8) {',
  '    feed.removeChild(feed.lastChild);',
  '  }',
  '',
  '  if (typeof pushNotification === \'function\') {',
  '    pushNotification(text, type);',
  '  }',
  '}',
  '',
].join('\n');
s = s.slice(0, start) + replacement + s.slice(end);
fs.writeFileSync(p, s);
console.log('done');
