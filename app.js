'use strict';
/* ---------- 데이터 (브라우저 localStorage) ---------- */
const KEY = 'mylife-v1';
const CATS = { fixed: ['고정', '#35b86b'], flex: ['변동', '#a394f5'], important: ['중요', '#ec5b6e'], rest: ['휴식', '#5b4ee8'] };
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
const fm = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return h ? `${h}시간${r ? ' ' + r + '분' : ''}` : `${r}분`; };
function blocks(ds) {
  const p = new Date(ds + 'T00:00'); p.setDate(p.getDate() - 1);
  const out = [];
  dayItems(ymd(p)).forEach(s => { if (mm(s.end) < mm(s.start)) out.push({ ...s, a: 0, b: mm(s.end) }); });
  dayItems(ds).forEach(s => out.push({ ...s, a: mm(s.start), b: Math.min(1440, mm(s.start) + dur(s)) }));
  return out;
}
function renderCal() {
  const y = view.getFullYear(), m = view.getMonth();
  $('#mLabel2').textContent = `${y}년 ${m + 1}월`;
  let html = [...DAYS].map(d => `<div class="dow">${d}</div>`).join('');
  for (let i = 0; i < new Date(y, m, 1).getDay(); i++) html += '<span></span>';
  for (let d = 1; d <= dim(y, m); d++) {
    const ds = `${y}-${pad(m + 1)}-${pad(d)}`;
    html += `<button data-d="${ds}" class="${ds === sel ? 'sel' : ''} ${ds === today ? 'today' : ''}">${d}${dayItems(ds).length ? '<i></i>' : ''}</button>`;
  }
  $('#calendar').innerHTML = html;
  $('#legend').innerHTML = ['important', 'fixed', 'flex', 'rest'].map(k => `<span><span class="dot" style="background:${CATS[k][1]}"></span>${CATS[k][0]}</span>`).join('');
  const dt = new Date(sel + 'T00:00'), bl = blocks(sel), sum = {};
  $('#dayTitle').textContent = `${dt.getMonth() + 1}월 ${dt.getDate()}일 (${DAYS[dt.getDay()]})`;
  $('#hours').innerHTML = Array.from({ length: 25 }, (_, i) => `<span style="top:${i * 24}px">${pad(i)}:00</span>`).join('');
  $('#dayList').innerHTML = bl.map(b => `<button class="blk" data-id="${b.id}" style="top:${b.a / 60 * 24}px;height:${Math.max((b.b - b.a) / 60 * 24, 16)}px;--c:${CATS[b.cat][1]}"><b>${esc(b.title)}</b><small>${b.start} – ${b.end} (${CATS[b.cat][0]})</small></button>`).join('');
  bl.forEach(b => sum[b.cat] = (sum[b.cat] || 0) + b.b - b.a);
  $('#daySum').innerHTML = `<h3>일정 요약 (${pad(dt.getMonth() + 1)}/${pad(dt.getDate())})</h3>`
    + (bl.length ? Object.keys(CATS).filter(k => sum[k]).map(k => `<div class="li"><span><span class="dot" style="background:${CATS[k][1]}"></span>${CATS[k][0]}</span><span>${fm(sum[k])}</span></div>`).join('')
      + `<p class="tot">총 사용 시간 ${fm(Object.values(sum).reduce((a, b) => a + b, 0))}</p>` : '<p class="empty">일정이 없습니다.</p>');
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
  const y = view.getFullYear(), m = view.getMonth(), h = monthHours(y, m), t = total(h), all = dim(y, m) * 24, un = Math.max(all - t, 0);
  const rows = [];
  for (let i = 3; i >= 0; i--) { const d = new Date(y, m - i, 1); rows.push([d.getMonth() + 1, Math.round(total(monthHours(d.getFullYear(), d.getMonth())))]); }
  const top = Math.max(100, Math.ceil(Math.max(...rows.map(r => r[1])) / 100) * 100);
  const lg = Object.keys(CATS).map(k => `<div class="li"><span><span class="dot" style="background:${CATS[k][1]}"></span>${CATS[k][0]} 일정</span><span>${fmtH(h[k])} (${(h[k] / all * 100).toFixed(1)}%)</span></div>`).join('')
    + `<div class="li"><span><span class="dot" style="background:var(--bd)"></span>미확정시간</span><span>${fmtH(un)} (${(un / all * 100).toFixed(1)}%)</span></div>`;
  $('#v-sta').innerHTML = `<div class="head"><h2><i class="ico">▥</i>월간 통계 <small class="muted">(${y}년 ${m + 1}월)</small></h2></div>
    <div class="cards4"><div class="card stat">월 전체 시간<b>${all}시간</b><small>(${dim(y, m)}일 × 24시간)</small></div>
    <div class="card stat">일정 등록 시간<b>${fmtH(t)}</b></div>
    <div class="card stat">시간 확정률<b style="color:var(--grn)">${(t / all * 100).toFixed(1)}%</b></div>
    <div class="card stat">미확정시간 (빈 시간)<b style="color:var(--pri)">${fmtH(un)}</b></div></div>
    <div class="grid2"><div class="card"><h3>월별 총 사용 시간 비교</h3><div class="chart"><div class="yax">${[4, 3, 2, 1, 0].map(i => `<span>${top / 4 * i}h</span>`).join('')}</div>
      <div class="plot">${rows.map((r, i) => `<div class="col"><b>${r[1]}h</b><i class="${i === 3 ? 'cur' : ''}" style="height:${r[1] / top * 170}px"></i><em>${r[0]}월</em></div>`).join('')}</div></div></div>
    <div class="card" style="display:grid;grid-template-columns:190px 1fr;align-items:center;gap:10px">${donut(h, all)}<div>${lg}</div></div></div>`;
}

const inMonth = e => e.kind === 'flex' ? e.date.slice(0, 7) === mk() : e.date.slice(0, 7) <= mk();
const mine = e => e.kind === 'util' ? Math.round(e.amount / (e.people || 1)) : +e.amount;
const pd = e => e.kind === 'flex' || !!(e.paid && e.paid[mk()]);
const sumOf = (l, f) => l.reduce((a, e) => a + f(e), 0);
function renderLed() {
  const L = S.ledger.filter(inMonth), ins = L.filter(e => e.type === 'in'), outs = L.filter(e => e.type === 'out');
  const fi = ins.filter(e => e.kind === 'fixed'), fo = outs.filter(e => e.kind === 'fixed'), ut = outs.filter(e => e.kind === 'util'), fx = L.filter(e => e.kind === 'flex');
  const inE = sumOf(ins, mine), inA = sumOf(ins.filter(pd), mine), outE = sumOf(outs, mine), outA = sumOf(outs.filter(pd), mine);
  $('#ledSum').innerHTML = `<div class="card g">총 수입<b>${won(inA)}</b><small>(예상 / 실제: ${won(inE)} / ${won(inA)})</small></div>
    <div class="card r">총 지출<b>${won(outA)}</b><small>(예상 / 실제: ${won(outE)} / ${won(outA)})</small></div>
    <div class="card p">최종 잔액<b>${(inA - outA >= 0 ? '+' : '') + won(inA - outA)}</b></div>`;
  const tb = (head, rows) => `<table class="tbl"><tr>${head.map(x => `<th>${x}</th>`).join('')}<th></th></tr>${rows || `<tr><td colspan="9" class="empty">내역이 없습니다.</td></tr>`}</table>`;
  const st = e => `<button class="chip ${pd(e) ? 'ok' : ''}" data-pay="${e.id}">${pd(e) ? (e.type === 'in' ? '입금됨' : '납부됨') : (e.type === 'in' ? '미입금' : '미납')}</button>`;
  const x = e => `<td><button class="x" data-del="${e.id}" aria-label="삭제">✕</button></td>`;
  const box = (title, k, kind, body) => `<div class="card"><div class="top2"><h3>${title}</h3><button class="o p" data-t="${k}" data-k="${kind}">+ 항목 추가</button></div>${body}</div>`;
  $('#ledBody').innerHTML = `<div class="grid3">
    ${box('고정 수입 목록', 'in', 'fixed', tb(['수입명', '월 예상', '월 실제', '상태'], fi.map(e => `<tr><td>${esc(e.name)}</td><td>${won(e.amount)}</td><td>${won(pd(e) ? e.amount : 0)}</td><td>${st(e)}</td>${x(e)}</tr>`).join('')))}
    ${box('고정 지출 관리', 'out', 'fixed', tb(['항목', '주기', '금액', '상태'], fo.map(e => `<tr><td>${esc(e.name)}</td><td>매월</td><td>${won(e.amount)}</td><td>${st(e)}</td>${x(e)}</tr>`).join('')))}
    ${box('공과금·월세 관리', 'out', 'util', tb(['항목', '인원', '전체 금액', '내 부담액'], ut.map(e => `<tr><td>${esc(e.name)}</td><td>${e.people || 1}인</td><td>${won(e.amount)}</td><td>${won(mine(e))}</td>${x(e)}</tr>`).join('')))}</div>
    <div class="card"><h3>변동 내역 (이번 달)</h3>${tb(['구분', '항목', '금액'], fx.map(e => `<tr><td>${e.type === 'in' ? '수입' : '지출'}</td><td>${esc(e.name)}</td><td>${won(e.amount)}</td>${x(e)}</tr>`).join(''))}</div>`;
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
  $('#monthNav').style.visibility = (tab === 'set' || tab === 'cal') ? 'hidden' : 'visible';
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

$('#prev2').onclick = () => shift(-1); $('#next2').onclick = () => shift(1);
// 가계부
let ledType = 'in';
function openLed(t, k) {
  const f = $('#ledForm'); ledType = t; f.reset();
  $('#ledTitle').textContent = t === 'in' ? '수입 추가' : '지출 추가';
  f.kind.options[2].hidden = t === 'in'; f.kind.value = k;
  $('#ledPeople').hidden = k !== 'util'; f.date.value = mk() + '-01';
  $('#ledDlg').showModal();
}
$('#ledForm').kind.onchange = e => $('#ledPeople').hidden = e.target.value !== 'util';
$('#v-led').onclick = e => {
  const a = e.target.closest('[data-t]'), d = e.target.closest('[data-del]'), p = e.target.closest('[data-pay]');
  if (a) return openLed(a.dataset.t, a.dataset.k);
  if (d) S.ledger = S.ledger.filter(x => x.id !== d.dataset.del);
  else if (p) { const l = S.ledger.find(x => x.id === p.dataset.pay); l.paid = l.paid || {}; l.paid[mk()] = !l.paid[mk()]; }
  else return;
  save(); render();
};
$('#ledForm').onsubmit = () => {
  const f = $('#ledForm');
  S.ledger.push({ id: uid(), type: ledType, kind: f.kind.value, name: f.name.value.trim(), amount: +f.amount.value, people: +f.people.value || 1, date: f.date.value });
  save(); render();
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
