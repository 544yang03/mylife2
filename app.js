'use strict';
/* ---------- 데이터 (브라우저 localStorage) ---------- */
const KEY = 'mylife-v1';
const CATS = { fixed: ['고정', '#34c06b'], flex: ['변동', '#8b7cf6'], important: ['중요', '#f0647a'], rest: ['휴식', '#9aa3b2'] };
const DAYS = '일월화수목금토';
let S = { schedules: [], ledger: [], routines: {}, logs: [], theme: 'light' };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

/* ---------- 유틸 ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const mm = t => { const [a, b] = t.split(':'); return +a * 60 + +b; };
const dur = s => ((mm(s.end) - mm(s.start) + 1440) % 1440) || 1440;
const won = n => Number(n).toLocaleString('ko-KR') + '원';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const dim = (y, m) => new Date(y, m + 1, 0).getDate();
const fmtH = h => (Math.round(h * 10) / 10) + '시간';

const today = ymd(new Date());
let view = new Date(); view.setDate(1);
let sel = today, tab = 'cal';
const mk = () => `${view.getFullYear()}-${pad(view.getMonth() + 1)}`;

/* ---------- 일정 계산 ---------- */
function occurs(s, ds) {
  if (ds < s.date || (s.until && ds > s.until)) return false;
  if (s.repeat === 'daily') return true;
  if (s.repeat === 'weekly') return new Date(ds + 'T00:00').getDay() === new Date(s.date + 'T00:00').getDay();
  return ds === s.date;
}
const dayItems = ds => S.schedules.filter(s => occurs(s, ds)).sort((a, b) => mm(a.start) - mm(b.start));
function monthHours(y, m) {
  const h = { fixed: 0, flex: 0, important: 0, rest: 0 };
  for (let d = 1; d <= dim(y, m); d++) dayItems(`${y}-${pad(m + 1)}-${pad(d)}`).forEach(s => h[s.cat] += dur(s) / 60);
  return h;
}
const total = h => Object.values(h).reduce((a, b) => a + b, 0);
function donut(h, all) {
  let acc = 0, parts = [];
  Object.keys(CATS).forEach(k => { const p = h[k] / all * 100; parts.push(`${CATS[k][1]} ${acc}% ${acc + p}%`); acc += p; });
  parts.push(`var(--bd) ${acc}% 100%`);
  return `<div class="donut" style="background:conic-gradient(${parts.join(',')})"><span>총<br>${fmtH(all)}</span></div>`;
}

/* ---------- 렌더링 ---------- */
function renderCal() {
  const y = view.getFullYear(), m = view.getMonth();
  let html = [...DAYS].map(d => `<div class="dow">${d}</div>`).join('');
  for (let i = 0; i < new Date(y, m, 1).getDay(); i++) html += '<span></span>';
  for (let d = 1; d <= dim(y, m); d++) {
    const ds = `${y}-${pad(m + 1)}-${pad(d)}`;
    html += `<button data-d="${ds}" class="${ds === sel ? 'sel' : ''} ${ds === today ? 'today' : ''}">${d}${dayItems(ds).length ? '<i></i>' : ''}</button>`;
  }
  $('#calendar').innerHTML = html;
  $('#legend').innerHTML = Object.values(CATS).map(c => `<span><span class="dot" style="background:${c[1]}"></span>${c[0]}</span>`).join('');
  const dt = new Date(sel + 'T00:00'), items = dayItems(sel), sum = {};
  $('#dayTitle').textContent = `${dt.getMonth() + 1}월 ${dt.getDate()}일 (${DAYS[dt.getDay()]})`;
  $('#dayList').innerHTML = items.length ? items.map(s => `
    <button class="item" data-id="${s.id}" style="border-color:${CATS[s.cat][1]}">
      <span><b>${esc(s.title)}</b><small>${s.start} – ${s.end} · ${CATS[s.cat][0]}${s.repeat !== 'none' ? ' · 반복' : ''}</small></span></button>`).join('')
    : '<p class="empty">이 날의 일정이 없습니다. “+ 일정 추가”로 시작해 보세요.</p>';
  items.forEach(s => sum[s.cat] = (sum[s.cat] || 0) + dur(s) / 60);
  $('#daySum').innerHTML = Object.keys(sum).map(k => `<span><span class="dot" style="background:${CATS[k][1]}"></span>${CATS[k][0]} ${fmtH(sum[k])}</span>`).join('')
    + (items.length ? `<b>총 ${fmtH(total(sum))}</b>` : '');
}

function renderAna() {
  const y = view.getFullYear(), m = view.getMonth(), h = monthHours(y, m), t = total(h);
  const days = dim(y, m);
  $('#v-ana').innerHTML = `<div class="head"><h2>시간 분석</h2></div><div class="grid2">
    <div class="card">${t ? donut(h, t) : '<p class="empty">이번 달 일정이 없어 분석할 데이터가 없습니다.</p>'}
      <div style="margin-top:14px">${Object.keys(CATS).map(k => `<div class="li"><span><span class="dot" style="background:${CATS[k][1]}"></span>${CATS[k][0]}</span><span>${fmtH(h[k])} (${t ? (h[k] / t * 100).toFixed(1) : 0}%)</span></div>`).join('')}</div></div>
    <div class="card"><h3>일 평균 사용 시간</h3><div class="bars" style="height:150px">${Object.keys(CATS).map(k => `<div><i style="height:${Math.min(100, h[k] / days / 24 * 100 * 2)}%;background:${CATS[k][1]}"></i>${CATS[k][0]}<br>${fmtH(h[k] / days)}</div>`).join('')}</div>
      <p><b>일 평균 총 ${fmtH(t / days)}</b></p></div></div>`;
}

function renderSta() {
  const y = view.getFullYear(), m = view.getMonth(), h = monthHours(y, m), t = total(h), all = dim(y, m) * 24;
  const rows = [];
  for (let i = 3; i >= 0; i--) { const d = new Date(y, m - i, 1); rows.push([d.getMonth() + 1, total(monthHours(d.getFullYear(), d.getMonth()))]); }
  const max = Math.max(...rows.map(r => r[1]), 1);
  $('#v-sta').innerHTML = `<div class="head"><h2>월간 통계</h2></div>
    <div class="cards3"><div class="card">월 전체 시간<b>${all}시간</b></div><div class="card">일정 등록 시간<b>${fmtH(t)}</b></div>
    <div class="card">시간 확정률<b>${(t / all * 100).toFixed(1)}%</b><span class="muted">미확정 ${fmtH(Math.max(all - t, 0))}</span></div></div>
    <div class="grid2"><div class="card"><h3>월별 총 사용 시간 비교</h3><div class="bars">${rows.map(r => `<div><i style="height:${r[1] / max * 85}%"></i>${r[0]}월<br>${fmtH(r[1])}</div>`).join('')}</div></div>
    <div class="card">${donut(h, all)}<div style="margin-top:14px">${Object.keys(CATS).map(k => `<div class="li"><span><span class="dot" style="background:${CATS[k][1]}"></span>${CATS[k][0]}</span><span>${fmtH(h[k])} (${(h[k] / all * 100).toFixed(1)}%)</span></div>`).join('')}
    <div class="li"><span><span class="dot" style="background:var(--bd)"></span>미확정</span><span>${fmtH(Math.max(all - t, 0))}</span></div></div></div></div>`;
}

function ledgerOf(type) {
  const k = mk();
  return S.ledger.filter(e => e.type === type && (e.kind === 'fixed' ? e.date.slice(0, 7) <= k : e.date.slice(0, 7) === k));
}
function renderLed() {
  const ins = ledgerOf('in'), outs = ledgerOf('out');
  const sum = l => l.reduce((a, e) => a + +e.amount, 0);
  $('#ledSum').innerHTML = `<div class="card">총 수입<b style="color:var(--fixed)">${won(sum(ins))}</b></div>
    <div class="card">총 지출<b style="color:var(--red)">${won(sum(outs))}</b></div>
    <div class="card">최종 잔액<b>${(sum(ins) - sum(outs) >= 0 ? '+' : '') + won(sum(ins) - sum(outs))}</b></div>`;
  const list = l => l.length ? l.map(e => `<div class="li"><span>${esc(e.name)} <small class="muted">${e.kind === 'fixed' ? '고정' : '변동'}</small></span>
    <span>${won(e.amount)} <button data-del="${e.id}" aria-label="삭제">✕</button></span></div>`).join('') : '<p class="empty">내역이 없습니다.</p>';
  $('#inList').innerHTML = list(ins); $('#outList').innerHTML = list(outs);
}

function renderWor() {
  const td = new Date().getDay();
  $('#routines').innerHTML = [...DAYS].map((d, i) => `<div class="rt ${i === td ? 'today' : ''}"><b>${d}</b>
    <input data-r="${i}" value="${esc(S.routines[i] || '')}" placeholder="예) 가슴/삼두 – 벤치프레스 4×8"></div>`).join('');
  const k = mk(), logs = S.logs.filter(l => l.date.slice(0, 7) === k).sort((a, b) => b.date.localeCompare(a.date));
  $('#logList').innerHTML = logs.length ? logs.map(l => `<div class="li ${l.done ? 'done' : ''}"><span><input type="checkbox" data-ck="${l.id}" ${l.done ? 'checked' : ''} style="width:auto"> ${l.date.slice(5)} ${esc(l.name)} · ${l.min}분</span>
    <button data-ldel="${l.id}" aria-label="삭제">✕</button></div>`).join('') : '<p class="empty">이번 달 기록이 없습니다.</p>';
}

function render() {
  $('#mLabel').textContent = `${view.getFullYear()}년 ${view.getMonth() + 1}월`;
  $('#monthNav').style.visibility = tab === 'set' ? 'hidden' : 'visible';
  ({ cal: renderCal, ana: renderAna, sta: renderSta, led: renderLed, wor: renderWor, set() {} })[tab]();
  document.documentElement.dataset.theme = S.theme;
  $('#theme').value = S.theme;
}

/* ---------- 이벤트 ---------- */
$('#nav').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  tab = b.dataset.t;
  document.querySelectorAll('#nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('main section').forEach(s => s.hidden = s.id !== 'v-' + tab);
  render();
};
const shift = n => { view.setMonth(view.getMonth() + n); sel = mk() + '-01'; render(); };
$('#prev').onclick = () => shift(-1); $('#next').onclick = () => shift(1);
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());

// 일정
let editId = null;
function openSch(id) {
  const f = $('#schForm'), s = S.schedules.find(x => x.id === id);
  editId = id || null; f.reset();
  $('#schTitle').textContent = s ? '일정 수정' : '일정 추가';
  $('#schDel').hidden = !s;
  const v = s || { date: sel, start: '09:00', end: '10:00', cat: 'fixed', repeat: 'none' };
  ['title', 'cat', 'date', 'start', 'end', 'repeat', 'until'].forEach(k => f[k].value = v[k] || '');
  $('#schDlg').showModal();
}
$('#addSch').onclick = () => openSch();
$('#dayList').onclick = e => { const b = e.target.closest('[data-id]'); if (b) openSch(b.dataset.id); };
$('#calendar').onclick = e => { const b = e.target.closest('[data-d]'); if (b) { sel = b.dataset.d; renderCal(); } };
$('#schForm').onsubmit = () => {
  const f = $('#schForm'), o = { id: editId || uid() };
  ['title', 'cat', 'date', 'start', 'end', 'repeat', 'until'].forEach(k => o[k] = f[k].value.trim());
  const i = S.schedules.findIndex(x => x.id === o.id);
  i >= 0 ? S.schedules[i] = o : S.schedules.push(o);
  sel = o.date; view = new Date(o.date + 'T00:00'); view.setDate(1);
  save(); render();
};
$('#schDel').onclick = () => { S.schedules = S.schedules.filter(x => x.id !== editId); save(); $('#schDlg').close(); render(); };

// 가계부
let ledType = 'in';
function openLed(t) {
  ledType = t; $('#ledForm').reset();
  $('#ledTitle').textContent = t === 'in' ? '수입 추가' : '지출 추가';
  $('#ledForm').date.value = mk() + '-01';
  $('#ledDlg').showModal();
}
$('#addIn').onclick = () => openLed('in'); $('#addOut').onclick = () => openLed('out');
$('#ledForm').onsubmit = () => {
  const f = $('#ledForm');
  S.ledger.push({ id: uid(), type: ledType, kind: f.kind.value, name: f.name.value.trim(), amount: +f.amount.value, date: f.date.value });
  save(); render();
};
$('#v-led').onclick = e => {
  const b = e.target.closest('[data-del]'); if (!b) return;
  S.ledger = S.ledger.filter(x => x.id !== b.dataset.del); save(); render();
};

// 운동
$('#routines').oninput = e => { S.routines[e.target.dataset.r] = e.target.value; save(); };
$('#logForm').date.value = today;
$('#logForm').onsubmit = e => {
  e.preventDefault(); const f = e.target;
  S.logs.push({ id: uid(), date: f.date.value, name: f.name.value.trim(), min: +f.min.value, done: true });
  f.name.value = ''; f.min.value = ''; save(); render();
};
$('#logList').onclick = e => {
  const d = e.target.closest('[data-ldel]'), c = e.target.dataset.ck;
  if (d) S.logs = S.logs.filter(x => x.id !== d.dataset.ldel);
  else if (c) { const l = S.logs.find(x => x.id === c); l.done = e.target.checked; } else return;
  save(); render();
};

// 설정
$('#theme').onchange = e => { S.theme = e.target.value; save(); render(); };
$('#exp').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
  a.download = `mylife-backup-${today}.json`; a.click();
};
$('#imp').onchange = async e => {
  try { Object.assign(S, JSON.parse(await e.target.files[0].text())); save(); render(); alert('불러왔습니다.'); }
  catch (err) { alert('올바른 백업 파일이 아닙니다.'); }
};
$('#reset').onclick = () => { if (confirm('모든 데이터를 지울까요? 되돌릴 수 없습니다.')) { localStorage.removeItem(KEY); location.reload(); } };

render();
