'use strict';
// Trang này công khai và không biết gì về máy. Địa chỉ máy và khóa bấm nút nằm trong
// khoa-nut.txt, mã hóa bằng chuỗi sau dấu # của đường link. Trình duyệt không gửi chuỗi đó đi đâu.
const $ = i => document.getElementById(i), KEY = /^[A-Za-z0-9_-]{22}$/, INFO = new TextEncoder().encode('caselink-nut-bat-v1');
const keyOf = s => { const k = (s.includes('#') ? s.slice(s.indexOf('#') + 1) : s).trim(); return KEY.test(k) ? k : ''; };
const wait = ms => new Promise(r => setTimeout(r, ms)), WAIT = 10 * 60e3;
let key = '', data = null, round = 0;
// Trình duyệt nhớ đường link sau lần mở đúng đầu tiên, nên lần sau chỉ cần mở địa chỉ trang này.
const saved = { get: () => { try { return keyOf(localStorage.getItem('link') || ''); } catch { return ''; } }, set: k => { try { k ? localStorage.setItem('link', k) : localStorage.removeItem('link'); } catch { /* trình duyệt không cho lưu */ } } };

function show(title, text, error = '') { $('t').textContent = title; $('p').textContent = text; $('e').textContent = error; }
function steps(n) { $('s').hidden = n < 0; [...$('s').children].forEach((li, i) => { li.className = i < n ? 'ok' : i === n ? 'now' : ''; }); }
function askLink(error) { show('Trang chờ', 'Dán đường link riêng của bạn. Trình duyệt này sẽ nhớ cho lần sau.', error); steps(-1); $('b').hidden = $('d').hidden = true; $('f').hidden = false; $('l').focus(); }

async function openBox(k) {
  const r = await fetch('khoa-nut.txt', { cache: 'no-store' });
  if (!r.ok) throw Error('chưa cài');
  const raw = Uint8Array.from(atob((await r.text()).trim()), c => c.charCodeAt(0));
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(k), 'HKDF', false, ['deriveKey']);
  const aes = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: INFO }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const v = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12), additionalData: INFO }, aes, raw.slice(12))));
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.ts\.net$/.test(v.may)) throw Error('sai địa chỉ');
  return v;
}

// Trên máy đang bật Tailscale, tên miền trỏ về địa chỉ riêng và trình duyệt có thể hỏi quyền
// hoặc chặn phép thử này. Vì thế luôn có nút mở thẳng: chuyển trang thì không bị chặn.
async function up() {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
  try { return (await fetch('https://' + data.may + '/song', { cache: 'no-store', signal: c.signal, credentials: 'omit' })).ok; } catch { return false; } finally { clearTimeout(t); }
}
const enter = () => { $('d').hidden = true; steps(2); show('Máy đang chạy', 'Đang mở trang đăng nhập.'); go(); };
const go = () => { location.replace('https://' + data.may + '/#' + key); };

function github(path, o = {}) {
  const owner = location.hostname.split('.')[0], repo = location.pathname.split('/')[1];
  return fetch('https://api.github.com/repos/' + owner + '/' + repo + '/actions/' + path, { ...o, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + data.khoa, 'X-GitHub-Api-Version': '2022-11-28' } });
}

function resting(error) {
  steps(-1); $('b').hidden = !data.khoa; $('b').disabled = $('d').hidden = false;
  show('Máy đang nghỉ', data.khoa ? 'Bấm nút để bật. Thường mất vài phút, trang tự chuyển khi máy sẵn sàng.' : 'Nút bật chưa được cài. Hãy bật máy từ app, trang tự chuyển khi máy sẵn sàng.', error);
}

// Chờ máy trả lời. run là lần chạy trên GitHub, để biết sớm nếu lệnh bật bị từ chối.
async function watch(from, run) {
  const me = ++round;
  steps(1); $('b').hidden = true; $('d').hidden = false;
  while (me === round && Date.now() - from < WAIT) {
    const m = Math.floor((Date.now() - from) / 60e3);
    show('Đang bật máy', 'Thường mất vài phút, cứ để trang này mở. ' + (m ? 'Đã chờ ' + m + ' phút.' : ''));
    if (await up()) return enter();
    if (run) try {
      const r = await (await github('runs/' + run)).json();
      if (r.status === 'completed') { run = 0; if (r.conclusion !== 'success') { sessionStorage.removeItem('luc'); return resting('GitHub không gửi được lệnh bật. Có thể khóa API trong kho đã hết hạn.'); } }
    } catch { /* mạng chập chờn: thử lại ở vòng sau */ }
    await wait(5000);
  }
  if (me === round) { sessionStorage.removeItem('luc'); resting('Đã chờ 10 phút mà máy chưa trả lời. Hãy xem Claude trả lời gì trong dự án, rồi bấm lại.'); }
}

$('b').onclick = async () => {
  $('b').disabled = true; round++; steps(0); show('Đang bật máy', 'Đang gửi lệnh.');
  let r;
  try { r = await github('workflows/bat-may-ao.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main', return_run_details: true }) }); }
  catch { return resting('Không gửi được lệnh vì mất mạng. Hãy thử lại.'); }
  if (!r.ok) return resting({ 401: 'Khóa GitHub đã hết hạn hoặc bị xóa. Hãy nhắn Claude gửi link cài đặt mới.', 403: 'Khóa GitHub chưa có quyền Actions, hoặc đã gọi quá nhiều lần.', 404: 'Khóa GitHub không thấy kho này. Hãy kiểm tra lại quyền của khóa.' }[r.status] || 'GitHub đang lỗi (' + r.status + '). Hãy thử lại sau ít phút.');
  let run = 0;
  try { run = r.status === 200 ? (await r.json()).workflow_run_id || 0 : 0; } catch { /* không có số lần chạy thì chỉ chờ máy */ }
  const now = Date.now(); sessionStorage.setItem('luc', now); watch(now, run);
};

async function start(k) {
  const me = ++round; key = k; $('f').hidden = $('b').hidden = $('d').hidden = true; steps(-1); show('Đang kiểm tra máy', 'Chờ một chút.');
  try { data = await openBox(k); saved.set(k); } catch (e) { if (e.name === 'OperationError' && saved.get() === k) saved.set(''); return askLink(e.name === 'OperationError' ? 'Đường link không đúng. Hãy dán lại nguyên đường link của bạn.' : e.message === 'chưa cài' ? 'Trang chờ chưa được cài xong.' : 'Không đọc được dữ liệu của trang. Hãy tải lại.'); }
  if (await up()) return enter();
  if (me !== round) return;
  const luc = +sessionStorage.getItem('luc') || 0;
  if (Date.now() - luc < WAIT) return watch(luc, 0);
  resting();
  while (me === round) { await wait(15000); if (me === round && !document.hidden && await up()) return enter(); }   // máy có thể được bật từ app
}

$('f').onsubmit = e => { e.preventDefault(); const k = keyOf($('l').value); $('l').value = ''; if (!k) return askLink('Đường link thiếu phần sau dấu #.'); history.replaceState(null, '', '#' + k); start(k); };
$('d').onclick = () => go();
const first = () => { const k = keyOf(location.hash) || saved.get(); k ? start(k) : askLink(''); };
addEventListener('hashchange', first); first();
