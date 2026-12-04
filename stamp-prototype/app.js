const D = STAMP_DATA;
const KEY = "stamp:v1";
const app = document.getElementById("app");

const VERDICT = {
  both: ["기내·위탁 모두 가능", "어느 가방에 넣어도 돼요"],
  carry_on_only: ["기내만", "위탁 수하물에 넣으면 안 돼요"],
  checked_only: ["위탁만", "기내에 가져갈 수 없어요"],
  prohibited: ["반입 금지", "비행기에 실을 수 없어요"],
  null: ["출국 규정 검수 전", "공식 안내를 확인하세요"],
};
const LEVEL = { banned: "입국 금지", declare: "신고·서류 확인", info: "참고" };
const BUCKET = { no: "가져가지 마세요", carry_on_only: "기내 가방", checked_only: "위탁 가방", both: "어느 가방이든 가능", unknown: "확인 필요" };
const INKS = ["var(--violet)", "var(--green)", "var(--red)", "var(--blue)"];
// 단계마다 다른 도장 문양 (장식용, 화면 낭독기는 단계 이름을 읽음)
const ICONS = {
  plan: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  passport: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M9 16h6"/>',
  booking: '<path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4z"/><path d="M14 7v2M14 11v2M14 15v2"/>',
  entry: '<path d="M7 3h7l4 4v14H7z"/><path d="M10 13l2 2 4-4"/>',
  money: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h3"/>',
  pack: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V4h6v3M9 11v5M15 11v5"/>',
  airport: '<path d="M3 20h18"/><path d="M5 15l14-6a1.6 1.6 0 0 0-1-3l-4 1.5L8 4 6.5 4.7l3.5 4.4-4 1.6-2-1.5-1.2.5 2 4z"/>',
  arrival: '<path d="M3 20h18"/><path d="M4 9.5l2-.6 1.6 2 4.2.5L9.5 6l1.8-.3 4.4 5.9 3.6.4a1.6 1.6 0 0 1-.4 3.2L5 13.6z"/>',
  local: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
  emergency: '<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.5h.01"/>',
};
const icon = (id) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[id] || ""}</svg>`;

// 물건 확인 목록 묶음 (같은 선 굵기의 문양)
const GICONS = {
  battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 11v2M7 10v4M11 10v4"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  blade: '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M8.5 15L19 4M15.5 15L5 4"/>',
  flame: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.5 3 2.5 3 0-3-1-5 0-8z"/>',
  food: '<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M9 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4"/>',
  pill: '<rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M9.5 9.5l5 5"/>',
};
const gicon = (id) => `<svg class="gico" viewBox="0 0 24 24" aria-hidden="true">${GICONS[id]}</svg>`;
// 물건 묶음은 data.js groups (사진 인식 서버와 같이 씀)
const two = (n) => String(n).padStart(2, "0");
const TILTS = [-8, 5, -3, 9, -6, 3, -10, 7, -4, 6];

let state = load();
let view = { tab: "stamps", step: null, item: null, query: "" };

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
// 판정한 물건을 챙길 것의 "내가 추가한 것"에 넣음. 이미 있는 물건이면 용량 등 새로 고른 답으로 바꿈
function addOwn(itemId, answers = {}) {
  const item = itemById(itemId), list = (state.checklist_own ||= []);
  const v = answers[item.rule?.field];
  const x = { id: `own_${itemId}`, text: item.name + (v ? ` (${num(v)}${item.rule.unit})` : ""), item: itemId, answers };
  const i = list.findIndex((o) => o.id === x.id);
  i < 0 ? list.push(x) : (list[i] = x);
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const srcLink = (s) => s ? `<div class="src">출처: <a href="${s.url}" target="_blank" rel="noopener">${esc(s.title)}</a> (확인 ${s.checked || D.checked_at})</div>` : "";
const country = () => D.countries[state.trip.country];
const itemById = (id) => D.items.find((i) => i.id === id);
const dot = (date) => date.replaceAll("-", ".");
// 받침에 맞는 "로/으로" (받침 없거나 ㄹ 받침이면 "로")
const ro = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c < 0 || c > 11171 || c % 28 === 0 || c % 28 === 8 ? "로" : "으로"; };
const num = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 1 }).format;

function dday() {
  const ms = new Date(state.trip.departure_date) - new Date(new Date().toDateString());
  return Math.round(ms / 86400000);
}

// ---------- 판정 ----------
function judge(item, answers = {}) {
  let status = null, note = null, needs = false;
  if (item.rule?.type === "fixed") ({ status, note } = item.rule);
  if (item.rule?.type === "conditional") {
    const v = answers[item.rule.field];
    if (v == null) needs = true;
    else ({ status, note } = item.rule.cases.find((c) => c.max == null || v <= c.max));
  }
  const rules = country().rules.filter((r) => r.items.includes(item.id));
  const banner = status === "prohibited" || rules.some((r) => r.level === "banned");
  const bucket = banner ? "no" : status || "unknown";
  return { status, note, needs, rules, banner, bucket };
}

function search(q) {
  const n = q.replace(/\s/g, "");
  if (!n) return [];
  // 앞부분이 맞을 때만 매칭: "약"이 "치약"(액체류)에, "치약"이 "약"에 걸리지 않게
  return D.items.filter((i) => i.aliases.some((a) => a.startsWith(n) || (a.length > 1 && n.includes(a))));
}

// ---------- 화면 ----------
// 로고를 누르면 여행 로드맵(메인 화면)으로
const mark = `<h1 class="mark"><button class="home" data-tab="stamps" aria-label="STAMP, 여행 로드맵으로 가기"><span>STAMP<small>혼자 떠나는 첫 해외여행 가이드</small></span></button></h1>`;

function render() {
  if (!state.trip) return renderSetup();
  const tabs = [["stamps", "여행 로드맵"], ["road", "지금 할 일"], ["items", "물건 확인"], ["bag", "가방"]]
    .map(([k, t]) => `<button class="${view.tab === k ? "on" : ""}" data-tab="${k}" ${view.tab === k ? 'aria-current="page"' : ""}>${t}</button>`).join("");
  // 왼쪽 위 메뉴: 화면이 다시 그려지면 자연스럽게 닫힘
  const head = `<header><details class="menu"><summary aria-label="메뉴"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></summary>
    <nav aria-label="주 메뉴">${tabs}<button class="reset" data-tab="reset">여행지 바꾸기</button></nav></details>${mark}
    <nav class="topnav" aria-label="주 메뉴">${tabs}<button class="reset" data-tab="reset">여행지 바꾸기</button></nav></header>`;
  const body = view.tab === "reset" ? resetView() : view.tab === "road" ? roadView() : view.tab === "stamps" ? stampsView()
    : view.tab === "items" ? itemsView() : bagView();
  app.innerHTML = head + `<div class="narrow tab-${view.tab}">${body}</div>`;
}

// 브라우저 확인 창(confirm)은 앱 안 브라우저에서 안 뜨는 경우가 있어 화면 안에서 물어봄
const resetView = () => `<div class="sheet"><h2>여행지를 바꿀까요?</h2>
  <p>지금까지 체크한 내용, 도장, 가방 목록이 모두 지워지고 처음부터 다시 시작해요.</p>
  <p style="margin-top:16px"><button class="full" data-act="reset">지우고 여행지 바꾸기</button></p>
  <p><button class="full ghost" data-tab="stamps">취소</button></p></div>`;

function renderSetup() {
  const opts = Object.entries(D.countries).map(([k, c]) => `<option value="${k}">${c.name}</option>`).join("");
  const ico = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  app.innerHTML = `<div class="setup">
    <section class="hero">
      <div class="brand">STAMP</div>
      <p class="badge">처음 떠나는 해외여행 가이드</p>
      <h1>첫 해외여행,<br><em>하나씩 같이.</em></h1>
      <p class="lead">처음이면 다들 헷갈려요. 여권부터 공항까지 순서대로 챙겨 드릴게요.</p>
    </section>
    <div class="search">
      <label class="fld">${ico('<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>')}<span><b>어디로 가나요?</b><select id="c">${opts}</select></span></label>
      <button type="button" class="fld" id="period-btn" data-act="cal" aria-expanded="false" aria-controls="cal">${ico('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>')}<span><b>여행 기간</b><span id="period-text">${pickText()}</span></span></button>
      <dialog id="cal" class="cal" aria-label="여행 기간 고르기"></dialog>
      <button class="go" data-act="start">여권 만들기</button>
    </div></div>`;
}

// ---------- 여행 기간 달력 ----------
// 가는 날 → 오는 날 순서로 누르면 그 사이가 이어서 칠해짐. 이미 둘 다 골랐으면 다시 가는 날부터
let pick = { a: "", b: "", m: "" }; // m: 보이는 달 "YYYY-MM"
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const pickText = () => pick.b ? period(pick.a, pick.b) : pick.a ? `${dot(pick.a)} – 오는 날을 골라 주세요` : "날짜를 골라 주세요";

function calView() {
  const today = ymd(new Date());
  const [y, m] = (pick.m || (pick.a || today).slice(0, 7)).split("-").map(Number);
  const cells = Array(new Date(y, m - 1, 1).getDay()).fill("<span></span>");
  for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) {
    const s = ymd(new Date(y, m - 1, d));
    const cls = [s === pick.a && (pick.b && pick.b !== s ? "start" : "one"), s === pick.b && s !== pick.a && "end",
      pick.b && s > pick.a && s < pick.b && "in", s === today && "today"].filter(Boolean).join(" ");
    cells.push(`<button type="button" class="${cls}" data-act="day" data-date="${s}" ${s < today ? "disabled" : ""}
      aria-label="${m}월 ${d}일${s === pick.a ? ", 가는 날" : s === pick.b ? ", 오는 날" : ""}">${d}</button>`);
  }
  const hint = !pick.a ? "가는 날을 눌러 주세요" : !pick.b ? "오는 날을 눌러 주세요" : period(pick.a, pick.b);
  const ym = `${y}-${String(m).padStart(2, "0")}`;
  return `<div class="cal-head"><button type="button" data-act="cal-move" data-n="-1" aria-label="이전 달" ${ym <= today.slice(0, 7) ? "disabled" : ""}>‹</button>
    <b data-ym="${ym}">${y}년 ${m}월</b><button type="button" data-act="cal-move" data-n="1" aria-label="다음 달">›</button></div>
    <div class="cal-week" aria-hidden="true">${[..."일월화수목금토"].map((w) => `<span>${w}</span>`).join("")}</div>
    <div class="cal-grid">${cells.join("")}</div>
    <div class="cal-foot"><span role="status">${hint}</span><button type="button" data-act="cal" ${pick.b ? "" : "disabled"}>완료</button></div>`;
}

// 달력은 화면 가운데 창(dialog)으로. 달력과 버튼 글자만 바꿈 (시작 화면 전체를 다시 그리면 고른 나라가 처음으로 돌아감)
function calUpdate(open, focusSel) {
  const cal = document.getElementById("cal"), btn = document.getElementById("period-btn");
  if (open && !cal.open) cal.showModal();
  if (!open && cal.open) cal.close();
  btn.setAttribute("aria-expanded", open);
  document.getElementById("period-text").textContent = pickText();
  if (pick.b) { btn.removeAttribute("aria-invalid"); document.getElementById("period-btn-err")?.remove(); }
  if (open) { cal.innerHTML = calView(); cal.querySelector(focusSel || ".start, .one, .today, [data-act=day]:not(:disabled)")?.focus(); }
}

// 단계 할 일 + 나라별 할 일 (data.js countries[].todos), 글자만 있거나 { text, source }
const stepTodos = (s) => [...s.todos, ...(country().todos?.[s.id] || [])].map((t) => typeof t === "string" ? { text: t } : t);
// 단계 FAQ + 나라별 FAQ (data.js countries[].faq), [질문, 답, "alert" 또는 출처]
const stepFaq = (s) => [...s.faq, ...(country().faq?.[s.id] || [])];
function stepDone(s) { return (state.steps_done?.[s.id] || []).length >= stepTodos(s).length; }
// 진행 막대만 보임, 화면 낭독기는 "n / 전체"를 읽음
const progView = (n, all) => `<div class="todo-prog" role="progressbar" aria-label="할 일 진행" aria-valuemin="0" aria-valuemax="${all}" aria-valuenow="${n}"><div class="bar"><i style="width:${n / all * 100}%"></i></div></div>`;

function mrz(days) {
  const d = state.trip.departure_date.replaceAll("-", "").slice(2);
  return `P<KOR<STAMP<<${state.trip.country.toUpperCase()}<<${d}<<D${Math.max(days, 0)}`.padEnd(44, "<");
}

// 지금 할 단계: 여행 중(출국일이 지남)에는 출국 전 단계 대신 현지에서 할 단계 중에서
function nowStep() {
  const days = dday();
  const pool = days < 0 ? D.steps.filter((s) => s.during) : D.steps;
  // 여행 중인데 현지 단계를 다 끝냈으면, 아직 안 끝낸 출국 전 단계로 (모든 단계를 끝냈을 때만 없음)
  return pool.find((s) => !stepDone(s) && days <= s.start) || pool.find((s) => !stepDone(s)) || D.steps.find((s) => !stepDone(s));
}
// 여권 화면에 보여 줄 단계: 이전/다음·도장으로 고른 단계, 없으면 지금 할 단계
const currentStepId = () => view.step || nowStep()?.id;

// "2026.12.10 – 12.15 · 5박" (예전에 출국일만 저장한 여행은 출국일만)
function period(a = state.trip.departure_date, b = state.trip.return_date) {
  if (!b) return dot(a);
  const n = Math.round((new Date(b) - new Date(a)) / 86400000);
  return `${dot(a)} – ${dot(b.slice(a.slice(0, 4) === b.slice(0, 4) ? 5 : 0))} · ${n ? `${n}박` : "당일"}`;
}

// 여권 정보 면 (목적지, 출국일, D-day): 여행 로드맵 맨 위
function datapage() {
  const days = dday();
  const dlabel = days > 0 ? `D-${days}` : days === 0 ? "D-DAY" : `D+${-days}`;
  return `<div class="datapage">
      <div class="fields">
        <div class="field"><small>목적지</small><b>${country().name}</b></div>
        <div class="dday"><b>${dlabel}</b><small>${days >= 0 ? "출국까지" : "여행 중"}</small></div>
        <div class="field"><small>여행 기간</small><b>${period()}</b></div>
      </div>
      <div class="mrz" aria-hidden="true">${esc(mrz(days))}</div>
    </div>`;
}

// 지금 할 일: 지금 진행할 단계
function roadView() {
  const id = currentStepId();
  return `${id ? stepView(id) : `<div class="sheet"><h2 style="margin-top:0">모든 단계를 끝냈어요</h2><p>도장을 모두 모았어요. 즐거운 여행 되세요.</p><button data-tab="stamps">여행 로드맵 보기</button></div>${tipsView()}`}`;
}

// 여행 기간(가는 날~오는 날)과 겹치는 행사·연휴. 해마다 같은 날(md)은 여행이 걸친 해마다 맞춰 봄
function tripEvents() {
  const { departure_date: a, return_date: b = a } = state.trip;
  const overlap = ([s, e]) => s <= b && e >= a; // "YYYY-MM-DD" 글자 비교 = 날짜 비교
  return (country().events || []).filter((ev) => {
    if (ev.dates) return ev.dates.some(overlap);
    const [from, to] = ev.md;
    for (let y = +a.slice(0, 4) - 1; y <= +b.slice(0, 4); y++)
      if (overlap([`${y}-${from}`, `${from <= to ? y : y + 1}-${to}`])) return true;
    return false;
  });
}

function eventsView() {
  const list = tripEvents(), c = country();
  if (!list.length) return "";
  const { departure_date: a, return_date: b = a } = state.trip;
  const md = (x) => x.slice(-5).split("-").map(Number).join("."); // "07-01" → "7.1"
  const when = (ev) => { const [s, e] = ev.md || ev.dates.find(([s, e]) => s <= b && e >= a); return s === e ? md(s) : `${md(s)} ~ ${md(e)}`; };
  return `<section class="sheet events" aria-labelledby="ev-title"><h3 id="ev-title">여행 기간에 열리는 행사</h3>
    <ul>${list.map((ev) => `<li><span class="ev-kind k-${ev.kind}">${ev.kind}</span><div><b>${ev.name}</b><small>${when(ev)}</small><p>${ev.note}</p></div></li>`).join("")}</ul>
    <p class="footnote">날짜는 해마다 조금씩 달라요. 가기 전에 공식 안내에서 꼭 확인하세요.${c.eventsLink ? ` <a href="${c.eventsLink.url}" target="_blank" rel="noopener">${c.eventsLink.title} 보기</a>` : ""}</p>
    ${srcList(list.map((ev) => ev.source))}</section>`;
}

// 할 일을 모두 끝냈을 때 보여 주는 여행 국가 꿀팁 (data.js countries[].tips)
function tipsView() {
  const c = country();
  if (!c.tips?.length || !D.steps.every(stepDone)) return "";
  const list = (title, items, cls = "") => `<h4>${title}</h4>
    <ol class="${cls}">${items.map(([t, d], i) => `<li><span class="no" aria-hidden="true">${i + 1}</span><div><b>${t}</b><p>${d}</p></div></li>`).join("")}</ol>`;
  return `<section class="sheet tips" aria-labelledby="tips-title"><h3 id="tips-title">${c.name} 여행 꿀팁</h3>
    <p class="muted">준비는 끝! 떠나기 전에 한 번 읽어 두세요.</p>
    ${list("생활 꿀팁", c.tips)}${c.manners?.length ? list("이것만은 지켜요 · 예절", c.manners, "manner") : ""}
    ${srcList([...c.tips, ...(c.manners || [])].map((x) => x[2]))}</section>`;
}

// 카드 안 "출처 보기" (같은 주소는 한 번만)
function srcList(list) {
  const all = list.flat(Infinity).filter(Boolean);
  const srcs = all.filter((x, i) => all.findIndex((y) => y.url === x.url) === i);
  return srcs.length ? `<details class="sources"><summary>출처 보기 (${srcs.length})</summary>${srcs.map(srcLink).join("")}</details>` : "";
}

function stampsView() {
  const done = D.steps.filter(stepDone).length;
  const now = nowStep();
  const slots = D.steps.map((s, i) => {
    const isDone = stepDone(s);
    const style = isDone ? `style="--ink-c:${INKS[i % 4]};--tilt:${TILTS[i]}deg"` : "";
    const inner = isDone
      ? `<span>${icon(s.id)}<span class="t">${s.title}</span>${dot(state.stamped?.[s.id] || "")}</span>`
      : `<span>${icon(s.id)}<span class="t">${s.title}</span>${s === now ? "지금 할 일" : s.start > 0 ? `D-${s.start}부터` : "출국 당일부터"}</span>`;
    return `<button class="slot shape-${i % 3} ${isDone ? "done" : ""} ${s === now ? "now" : ""}" data-step="${s.id}" ${style} aria-label="${i + 1}단계 ${s.title}${isDone ? " 완료" : ""}">${inner}</button>`;
  }).join("");
  return `${datapage()}${eventsView()}
    <section class="visa" aria-labelledby="col-title">
      <div class="col-head">
        <h2 id="col-title">여행 로드맵</h2>
        <div class="count" aria-label="도장 ${done}개 중 ${D.steps.length}개"><b>${two(done)}</b><span>/ ${D.steps.length}</span></div>
      </div>
      <div class="road-prog">
        <div class="bar" role="progressbar" aria-label="여행 준비 진행" aria-valuemin="0" aria-valuemax="${D.steps.length}" aria-valuenow="${done}"><i style="width:${done / D.steps.length * 100}%"></i></div>
        <p>${now ? `지금 할 일 <button class="link" data-step="${now.id}">${now.title}</button>` : "모든 준비를 끝냈어요"}</p>
      </div>
      <div class="slots">${slots}</div>
    </section>${tipsView()}`;
}

// 여행경보 단계는 수시로 바뀌니 단계를 적지 않고 외교부 국가 페이지로 바로 연결
const alertLink = (c) => `<a class="alert" href="${c.alert.url}" target="_blank" rel="noopener">${c.name} 여행경보 보기<span>외교부 해외안전여행 · 새 창</span></a>`;

// 인천공항 게이트 번호 → 건물 (출국절차 공식 안내의 게이트 번호 범위)
const gateBuilding = (g) => Object.keys(D.airports.icn.buildings).find((k) => g >= D.airports.icn.buildings[k].gates[0] && g <= D.airports.icn.buildings[k].gates[1]);

// 건물 위치 관계 그림 (실제 도면 아님): 제2터미널 · 제1터미널 ─셔틀트레인─ 탑승동
function gateMap(b) {
  const B = D.airports.icn.buildings;
  const blk = (id, x) => {
    const cls = id === b ? "on" : b === "CA" && id === "T1" ? "from" : "";
    return `<g class="blk ${cls}"><path d="M${x} 58h72v40h-72z"/><path d="M${x} 58l12-12h72l-12 12z"/><path d="M${x + 72} 58l12-12v40l-12 12z"/>
      <text x="${x + 42}" y="122">${B[id].name}</text></g>`;
  };
  const label = b === "CA" ? "제1여객터미널에서 셔틀트레인을 타고 탑승동으로 가는 그림" : `${B[b].name} 위치 그림`;
  return `<svg class="gmap" viewBox="0 40 340 92" role="img" aria-label="${label}">${blk("T2", 0)}${blk("T1", 116)}${blk("CA", 256)}
    <path class="rail ${b === "CA" ? "on" : ""}" d="M200 82h56"/><text class="rail-t" x="228" y="74">셔틀트레인</text></svg>`;
}

function gateSteps(b, g) {
  const B = D.airports.icn.buildings, dep = B[b].from || b;
  const steps = [`${B[dep].name} 3층 출국장에 도착해요`, "체크인 카운터에서 탑승수속을 하고 짐을 부쳐요", "보안검색을 받아요",
    "출국심사를 받아요. 면세구역에 들어가면 일반구역으로 돌아갈 수 없어요"];
  if (b === "CA") steps.push("지하 1층에서 셔틀트레인을 타고 탑승동으로 가요. 5분마다 다니고, 한 번 타면 돌아올 수 없어요",
    "탑승동에 내리면 에스컬레이터로 두 층 올라가 3층으로 가요");
  steps.push(`${g}번 게이트에 탑승 30~40분 전까지 도착해요`);
  return steps;
}

// 7단계 출발 공항 고르기: 인천은 게이트 찾기, 한국공항공사 공항은 국제선 출발 순서
const airportId = () => (D.airports[state.airport] ? state.airport : "icn");
function airportView() {
  const id = airportId(), a = D.airports[id];
  const opts = Object.entries(D.airports).map(([k, x]) => `<option value="${k}" ${k === id ? "selected" : ""}>${x.name}</option>`).join("");
  return `<div class="info gate"><h3>출발 공항</h3><label for="ap" style="margin-top:0" class="sr">어느 공항에서 출발하나요?</label><select id="ap" class="ap-select">${opts}</select>
    ${a.buildings ? gateView() : kacView(a)}</div>`;
}

function kacView(a) {
  return `<h4 class="gsub">${a.name} 국제선 출국 순서</h4>
    <ol class="gate-steps">${D.kacSteps.map((x) => `<li>${x}</li>`).join("")}</ol>
    <p class="gtip">탑승구 번호는 탑승권과 공항 전광판, 아래 실시간 출발 안내에서 확인하세요.</p>
    <a class="alert map" href="${a.board.url}" target="_blank" rel="noopener">${a.name} 실시간 출발 안내<span>새 창</span></a>`;
}

function gateView() {
  const A = D.airports.icn, g = state.gate, b = g && gateBuilding(g);
  const result = b ? `<p class="gate-where" tabindex="-1"><b>${g}번 게이트</b>는 <b>${A.buildings[b].name}</b>에 있어요.</p>${gateMap(b)}
    <p class="footnote" style="margin-top:0">실제 도면이 아니라 건물 위치 관계를 나타낸 그림이에요.</p>
    <ol class="gate-steps">${gateSteps(b, g).map((x) => `<li>${x}</li>`).join("")}</ol>` : "";
  // 내 항공사 터미널 → 게이트 찾기 순서로
  // 항공사 글("A·B, 기타 외국항공사")을 이름표로 나눔
  const term = (k) => `<div class="term"><b>${A.buildings[k].name}</b><ul class="airlines">${A.buildings[k].airlines.split(/·|, /)
    .map((x) => `<li${x.startsWith("기타") ? ' class="etc"' : ""}>${x}</li>`).join("")}</ul></div>`;
  return `<h4 class="gsub">항공사별 터미널</h4>
    <div class="terms">${term("T1")}${term("T2")}</div>
    <p class="gtip">공동운항편은 다를 수 있어요. 전자항공권에서 꼭 확인하세요.</p>
    <h4 class="gsub">게이트 찾기</h4>
    <label for="gate" class="sr">탑승권에 적힌 게이트 번호</label>
    <div class="row"><input id="gate" type="number" min="1" inputmode="numeric" enterkeyhint="search" placeholder="게이트 번호 입력" value="${g ?? ""}"><button data-act="gate" style="flex:none">찾기</button></div>
    ${result}
    <a class="alert map" href="${A.map.url}" target="_blank" rel="noopener">인천공항 공식 지도 보기<span>새 창</span></a>`;
}

// 단계에서 쓴 출처 모음 (단계 맨 아래 "출처 보기"에 한 번에 표시)
function stepSources(s) {
  const c = country();
  const by = { gate: D.airports[airportId()].sources, entry: [c.entry?.source], power: [c.info.source], calls: [c.emergencySource] };
  const all = [...(by[s.info] || []), ...(s.links || []), ...stepTodos(s).map((t) => t.source), ...stepFaq(s).map((f) => f[2])].flat().filter((x) => x?.url);
  return all.filter((x, i) => all.findIndex((y) => y.url === x.url) === i);
}

// 단계에 맞는 여행 국가 정보 (data.js steps[].info), 출처는 stepSources에서 따로 모음
function stepInfo(s) {
  if (s.info === "gate") return airportView();
  const c = country();
  const box = (title, body) => `<div class="info"><h3>${c.name} ${title}</h3>${body}</div>`;
  if (s.info === "entry") return box("입국 조건", c.entry
    ? `<p>${esc(c.entry.text)}</p>`
    : `<p>아직 공식 출처로 확인하지 못했어요. 외교부 해외안전여행에서 확인하세요.</p>`) + alertLink(c);
  if (s.info === "power") return box("전기·플러그", `<dl><dt>전압</dt><dd>${c.info.voltage || "공식 출처 확인 전"}</dd>
    <dt>플러그</dt><dd>${c.info.plug || "공식 출처 확인 전"}</dd></dl>`);
  if (s.info === "calls") return box("긴급 번호", `<ul class="calls">${[...c.emergency, ...D.commonEmergency]
    .map(([l, n]) => `<li><span>${esc(l)}</span><a href="tel:${n.replace(/[^\d+]/g, "")}">${n}</a></li>`).join("")}</ul>`);
  return "";
}

function stepView(id) {
  const i = D.steps.findIndex((x) => x.id === id);
  const s = D.steps[i];
  const checked = state.steps_done?.[s.id] || [];
  const todos = stepTodos(s);
  const srcs = stepSources(s);
  return `<div class="sheet"><div class="muted">${i + 1}단계${s === nowStep() ? ` <span class="now-tag">지금 할 일</span>` : ""}</div>
      <h2 style="margin-top:4px">${s.title}</h2><p>${s.summary}</p>
      ${stepInfo(s)}
      ${progView(checked.length, todos.length)}
      <ul class="todos">${todos.map((t, j) => `<li><label><input type="checkbox" data-todo="${j}" ${checked.includes(j) ? "checked" : ""}><span>${esc(t.text)}${t.source ? `<a class="todo-link" href="${t.source.url}" target="_blank" rel="noopener">공식 사이트 열기 ↗</a>` : ""}</span></label></li>`).join("")}</ul>
      ${s.goItems ? `<button class="go-items" data-tab="items" data-from="${s.id}">
        <span class="gi-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></span>
        <span class="gi-txt"><b>물건 확인하기</b><small>이름이나 사진으로 가져가도 되는지 확인해요</small></span>
        <svg class="gi-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>` : ""}
      <details class="mistakes"><summary>자주 하는 실수</summary><ul>${s.mistakes.map((m) => `<li>${esc(m)}</li>`).join("")}</ul></details>
      ${stepFaq(s).map(([q, a, link]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p>${link === "alert" ? alertLink(country()) : ""}</details>`).join("")}
</div>
    <div class="pager">
      ${i > 0 ? `<button class="ghost" data-step="${D.steps[i - 1].id}"><small>이전 ${i}단계</small>${D.steps[i - 1].title}</button>` : "<span></span>"}
      ${i < D.steps.length - 1 ? `<button class="ghost next" data-step="${D.steps[i + 1].id}"><small>다음 ${i + 2}단계</small>${D.steps[i + 1].title}</button>` : ""}
    </div>
    ${sourcesFoot(srcs)}`;
}

function itemsView() {
  if (view.item) return resultView();
  const hits = search(view.query);
  // 여행 국가에서 입국 금지인 물건은 칩에 작은 "금지" 표시
  const banned = new Set(country().rules.filter((r) => r.level === "banned").flatMap((r) => r.items));
  const chips = (list) => `<div class="chips">${list.map((i) => `<button data-item="${i.id}">${esc(i.name)}${banned.has(i.id)
    ? `<span class="ban">${country().name} 금지</span>` : ""}</button>`).join("")}</div>`;
  // 찾기 결과: 찾은 물건에 걸리는 여행 국가 반입 주의(입국 금지·신고·참고)를 바로 아래에
  const c = country();
  const hitRules = c.rules.filter((r) => r.items.some((id) => hits.some((h) => h.id === id)));
  const notes = hitRules.map((r) =>
    `<div class="note lv-${r.level}"><b>${c.name} ${LEVEL[r.level]} · ${r.items.map((id) => esc(itemById(id).name)).join(", ")}</b>${r.message}</div>`).join("");
  const rel = related(view.query);
  const ai = view.ai?.q === view.query ? view.ai : null; // 이 검색어로 AI에게 물어본 결과
  const found = hits.length ? chips(hits) + notes
    : ai?.status === "loading" ? `<p class="photo-msg" role="status">규정표에서 같은 물건을 AI가 찾고 있어요…</p>`
    : ai?.ids.length ? `<p class="photo-msg" role="status">"${esc(view.query)}"은(는) 이 물건인가요? 눌러서 반입 규정을 확인하세요.</p>${chips(ai.ids.map(itemById))}
      <p class="footnote">AI가 이름을 보고 고른 규정표 물건이에요. 판정은 공식 규정표로 해요.</p>`
    : `<p style="margin-top:12px">${ai?.failed ? "지금은 AI 확인이 어려워요. " : ""}"${esc(view.query)}"은(는) 아직 규정표에 없어요.${rel.length ? " 혹시 이걸 찾으셨나요?" : " 공식 안내에서 확인하세요."}</p>
      ${rel.length ? `<div class="chips" aria-label="연관 검색어">${rel.map((w) => `<button data-act="search" data-q="${esc(w)}">${esc(w)}</button>`).join("")}</div>` : ""}
      ${D.fallbackLinks.map(srcLink).join("")}`;
  // 모든 카테고리: 묶음별로 접고 펼치며 물건을 골라 바로 판정 (펼친 묶음은 view.open에 "it-아이디"로 유지)
  const allCats = `<div class="groups all-cats">${D.groups.map((g) => `<details class="grp" data-grp="it-${g.id}" ${view.open?.includes(`it-${g.id}`) ? "open" : ""}>
      <summary>${gicon(g.icon)}<span class="gname">${g.name}</span><span class="gmeta">${g.items.length}개</span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>
      ${chips(g.items.map(itemById))}</details>`).join("")}</div>`;
  // 사진이 먼저, 그 아래 이름으로 찾기 (적는 동안 비슷한 물건이 자동완성으로 뜸)
  const byName = `<div class="by-name"><label for="q">이름으로 찾기</label>
      <div class="row"><input id="q" enterkeyhint="search" autocomplete="off" placeholder="보조배터리, 육포, 감기약" value="${esc(view.query)}" aria-controls="q-suggest"><button class="ghost icon-btn" data-act="search" aria-label="찾기" title="찾기"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></button></div>
      <div id="q-suggest"></div>
      ${view.query ? found : ""}
      <p class="footnote"><button class="link" data-act="all-cats" aria-expanded="${!!view.allCats}">${view.allCats ? "모든 카테고리 접기" : "모든 카테고리 확인하기"}</button></p>
      ${view.allCats ? allCats : ""}</div>`;
  const camera = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>`;
  const album = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M5 18l5-5 4 4 2-2 3 3"/></svg>`;
  // 단계 화면(짐 싸기 등)에서 들어왔을 때만, 카드 아래에 그 단계로 돌아가는 버튼
  const back = D.steps.find((x) => x.id === view.from);
  const backLink = back ? `<p><button class="ghost full" data-step="${back.id}">← ${D.steps.indexOf(back) + 1}단계 ${back.title}${ro(back.title)} 돌아가기</button></p>` : "";
  return `<h2>물건 확인</h2><div class="sheet">
      <label class="photo-btn">${camera}카메라로 찍기<input type="file" id="photo" accept="image/*" capture="environment"></label>
      <label class="photo-btn ghost">${album}앨범에서 고르기<input type="file" id="photo-pick" accept="image/*"></label>
      <p class="footnote" style="text-align:center">찍기는 처음 한 번 카메라 권한을 물어요. 앨범은 고른 사진 한 장만 보내서 앨범 전체 권한이 필요 없어요.<br>AI가 무슨 물건인지 골라 주고, 규정표로 판정해요.</p>
      ${photoView()}
      ${view.photo ? "" : byName}</div>
    ${backLink}
    ${hitRules.length && !view.photo ? rulesFoot(hitRules) : ""}`;
}

// 연관 검색어: 찾은 물건이 없을 때, 적은 글자를 가장 많이 품은 다른 이름(aliases), 물건마다 하나씩 최대 4개
// ponytail: 글자 겹침만 봄 (오타·맞춤법 정도), 뜻이 비슷한 말까지 원하면 AI 식별(/api/identify)로
function related(q) {
  const chars = [...new Set(q.replace(/\s/g, ""))];
  // [다른 이름, 겹친 글자 수, 그 이름에서 겹친 비율]: 가장 많이 겹친 것만, 짧고 꽉 맞는 이름 먼저
  const best = D.items.map((i) => i.aliases.map((a) => { const k = chars.filter((c) => a.includes(c)).length; return [a, k, k / a.length]; })
    .sort((x, y) => y[1] - x[1] || y[2] - x[2])[0]).filter((x) => x && x[1] > 0);
  const top = Math.max(...best.map((x) => x[1]));
  return best.filter((x) => x[1] === top).sort((x, y) => y[2] - x[2]).slice(0, 4).map((x) => x[0]);
}

// 자동완성: 이름이나 다른 이름(aliases)에 적은 글자가 들어 있는 물건, 최대 8개
function suggestView(q) {
  const n = q.replace(/\s/g, "");
  if (!n) return "";
  const has = (w) => w.replace(/\s/g, "").includes(n);
  const list = D.items.filter((i) => has(i.name) || i.aliases.some(has)).slice(0, 8);
  if (!list.length) return `<p class="footnote" role="status">비슷한 물건이 없어요. 돋보기를 누르면 공식 안내를 알려 드려요.</p>`;
  const banned = new Set(country().rules.filter((r) => r.level === "banned").flatMap((r) => r.items));
  return `<ul class="suggest" aria-label="비슷한 물건">${list.map((i) => `<li><button data-item="${i.id}">${esc(i.name)}${banned.has(i.id)
    ? `<span class="ban">${country().name} 금지</span>` : ""}</button></li>`).join("")}</ul>`;
}

// 출처는 모든 화면에서 페이지 맨 아래 "출처 보기"에 모음 (같은 주소는 한 번만)
function sourcesFoot(list) {
  const box = srcList(list); // 규정 하나에 출처가 여러 개(배열)일 수 있음
  return box ? `<footer class="page-foot">${box}</footer>` : "";
}
const rulesFoot = (rules) => sourcesFoot(rules.map((r) => r.source));

// 사진 판별 결과: AI가 고른 후보를 보여 주고, 사용자가 눌러서 확정
const PHOTO_ERR = { no_key: "사진 인식이 아직 설정되지 않았어요.", quota: "오늘 사진 인식 횟수를 다 썼어요.", limit: "사진 확인을 짧은 시간에 너무 많이 했어요. 잠시 뒤에 다시 해 주세요." };
function photoView() {
  const p = view.photo;
  if (!p) return "";
  if (p.status === "loading") return `<p class="photo-msg" role="status">사진을 보고 있어요…</p>`;
  const retry = `<p class="footnote">이름으로 찾거나 다시 찍어 보세요. <button class="link" data-act="photo-clear">목록 보기</button></p>`;
  if (p.status === "error") return `<p class="photo-msg" role="alert">${PHOTO_ERR[p.error] || "지금은 사진 인식이 어려워요."}</p>${manualView()}${retry}`;
  const r = p.result;
  const g = D.groups.find((x) => x.id === r.group);
  let ids = [...new Set([r.item_id, ...r.candidates])].filter((id) => id !== "unknown");
  // 물건은 모르지만 묶음은 알아봤으면 그 묶음의 물건들 중에서 고르게 함
  const byGroup = !ids.length && g;
  if (byGroup) ids = g.items;
  if (!ids.length) return `<p class="photo-msg" role="alert">무슨 물건인지 잘 알아보지 못했어요.</p>${manualView()}${retry}`;
  const msg = byGroup ? `${g.name} 쪽 물건 같아요. 이 중에 있나요?` : r.confidence === "high" ? "이 물건이 맞나요?" : "이 중에 있나요?";
  return `<p class="photo-msg" role="status">${msg}</p>
    ${g && !byGroup ? `<p class="muted" style="margin:2px 0 0">${gicon(g.icon)}${g.name}</p>` : ""}
    <div class="chips">${ids.map((id) => `<button data-item="${id}">${esc(itemById(id).name)}</button>`).join("")}</div>
    <p class="footnote">AI가 사진을 보고 고른 결과예요. 맞는 물건을 눌러 주세요. 사진은 저장하지 않아요.</p>
    ${p.manual ? manualView(byGroup ? g.id : "") : `<p><button class="ghost full" data-act="manual-open">이 중에 없어요 · 직접 적어서 확인하기</button></p>`}${retry}`;
}

// 사진으로 못 알아봤을 때: 이름과 종류를 직접 적으면 규정표에서 찾고, 없으면 AI가 글을 보고 규정표 물건을 고름
// 판정은 언제나 규정표로 함 (AI가 가능/불가를 정하지 않음)
function manualView(preset = "") {
  const m = view.photo.manual || {};
  const gsel = m.group ?? preset;
  const opts = `<option value="">잘 모르겠어요</option>` + D.groups.map((g) => `<option value="${g.id}" ${gsel === g.id ? "selected" : ""}>${g.name}</option>`).join("");
  let out = "";
  if (m.status === "loading") out = `<p class="photo-msg" role="status">찾고 있어요…</p>`;
  else if (m.status === "done" && m.ids.length) out = `<p class="photo-msg" role="status">이 물건인가요? 눌러서 반입 규정을 확인하세요.</p>
    <div class="chips">${m.ids.map((id) => `<button data-item="${id}">${esc(itemById(id).name)}</button>`).join("")}</div>
    ${m.by === "ai" ? `<p class="footnote">AI가 적은 내용을 보고 고른 물건이에요. 판정은 공식 규정표로 해요.</p>` : ""}`;
  else if (m.status === "done") {
    const g = D.groups.find((x) => x.id === m.group);
    out = `<div class="note lv-info" role="status"><b>${m.failed ? "지금은 AI 확인이 어려워요. 잠시 뒤 다시 해 보세요" : `"${esc(m.text)}"은(는) 아직 규정표에 없어요`}</b>아래 공식 안내에서 물건 이름으로 검색해 보세요.${g ? ` 비슷한 ${g.name} 물건의 규정도 참고할 수 있어요.` : ""}</div>
      ${[SRC.avsec, ...D.fallbackLinks].map(srcLink).join("")}
      ${g ? `<div class="chips">${g.items.map((id) => `<button data-item="${id}">${esc(itemById(id).name)}</button>`).join("")}</div>` : ""}`;
  }
  return `<div class="manual"><h3>직접 적어서 확인하기</h3>
    <label for="mname">물건 이름이나 설명</label><input id="mname" maxlength="60" autocomplete="off" placeholder="예: 캠핑용 가스, 무선 고데기" value="${esc(m.text || "")}">
    <label for="mgroup">어떤 종류인가요?</label><select id="mgroup">${opts}</select>
    <p style="margin-top:12px"><button class="full" data-act="manual-check">반입 가능한지 확인하기</button></p>
    ${out}</div>`;
}

// 글로 적은 물건을 AI에게 보여 주고 규정표 물건 후보를 받음 (AI는 고르기만, 판정은 규정표로)
async function identifyText(text, group = "") {
  const r = await fetch("/api/identify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, group: group || null }) });
  if (!r.ok) throw r;
  const data = await r.json();
  return { ...data, ids: [...new Set([data.item_id, ...(data.candidates || [])])].filter((id) => id && id !== "unknown" && itemById(id)) };
}

// 이름으로 찾기: 규정표 이름에 없으면 AI에게 같은 물건을 물어봄
async function runSearch(q) {
  Object.assign(view, { query: q, photo: null, ai: null });
  if (!q || search(q).length) return render();
  view.ai = { q, status: "loading", ids: [] };
  render();
  try { view.ai = { q, status: "done", ids: (await identifyText(q.slice(0, 60))).ids }; }
  catch { view.ai = { q, status: "done", ids: [], failed: true }; } // AI 확인 실패: 규정표에 없다고 단정하지 않음
  if (view.tab === "items" && !view.item && view.query === q) render(); // 그 사이 다른 화면으로 갔거나 다시 검색했으면 그대로
}

async function checkManual() {
  const text = document.getElementById("mname").value.trim();
  const group = document.getElementById("mgroup").value;
  if (!text) return showErr("mname", "물건 이름이나 설명을 적어 주세요.");
  const photo = view.photo;
  // 1) 규정표 이름에서 먼저 찾기 (고른 종류가 있으면 그 종류 안에서)
  const g = D.groups.find((x) => x.id === group);
  let ids = search(text).map((i) => i.id).filter((id) => !g || g.items.includes(id));
  if (ids.length) { photo.manual = { text, group, status: "done", ids, by: "local" }; return render(); }
  // 2) 없으면 AI에게 글을 보여 주고 규정표 물건 고르기
  photo.manual = { text, group, status: "loading" };
  render();
  try {
    const data = await identifyText(text, group);
    photo.manual = { text, group: group || (data.group !== "unknown" ? data.group : ""), status: "done", ids: data.ids, by: "ai" };
  } catch {
    photo.manual = { text, group, status: "done", ids: [], by: "ai", failed: true }; // AI 확인 실패: 규정표에 없다고 단정하지 않음
  }
  if (view.photo === photo) render(); // 그 사이 다른 화면으로 갔으면 그대로
}

// 사진을 1024px 이하 JPEG로 줄여서 보냄 (무료 한도·전송량 절약)
async function shrink(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1024 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement("canvas"), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8).split(",")[1];
}

async function identifyPhoto(file) {
  view.photo = { status: "loading" };
  render();
  try {
    const r = await fetch("/api/identify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image: await shrink(file), mime: "image/jpeg" }) });
    const data = await r.json().catch(() => ({}));
    // 우리 서버는 error를 문자열로 줌. 429인데 문자열이 아니면 Vercel 방화벽의 IP별 횟수 제한에 걸린 것
    const err = typeof data.error === "string" ? data.error : r.status === 429 ? "limit" : undefined;
    view.photo = r.ok ? { status: "done", result: data } : { status: "error", error: err };
  } catch {
    view.photo = { status: "error" };
  }
  render();
}

function resultView() {
  const item = itemById(view.item);
  const r = judge(item, view.answers || {});
  const back = `<p><button class="ghost" data-act="back">← 다른 물건 확인하기</button></p>`;
  if (r.needs) {
    // 사진에서 용량 글자를 읽었으면 미리 채워 두고 사용자가 확인
    const cap = view.photo?.result?.capacity;
    const battery = item.rule.input === "battery";
    const pre = cap?.value > 0 && (battery ? ["mAh", "Wh"].includes(cap.unit) : cap.unit === item.rule.unit) ? cap : null;
    const field = battery
      ? `<div class="row"><input id="v" type="number" min="0" inputmode="decimal" enterkeyhint="done" placeholder="20000" value="${pre?.value ?? ""}"><select id="u" style="flex:none;width:96px" aria-label="단위"><option>mAh</option><option ${pre?.unit === "Wh" ? "selected" : ""}>Wh</option></select></div>
         <div class="footnote">제품에 Wh가 적혀 있으면 Wh로 입력하세요. mAh는 3.7V 기준으로 계산해요.</div>`
      : `<div class="row"><input id="v" type="number" min="0" inputmode="decimal" enterkeyhint="done" placeholder="${item.rule.placeholder}" value="${pre?.value ?? ""}"><span style="flex:none">${item.rule.unit}</span></div>`;
    return `${back}<div class="sheet"><h2 style="margin-top:0">${esc(item.name)}</h2>
      <label for="v">${item.rule.question}</label>${field}
      ${pre ? `<div class="footnote">사진에서 읽은 값이에요. 제품에 적힌 숫자와 같은지 확인하세요.</div>` : ""}
      <p style="margin-top:12px"><button data-act="answer">판정 보기</button></p></div>`;
  }
  const [main, sub] = VERDICT[r.status];
  const isMed = item.category === "medicine";
  const c = country();
  // 탑승권: 위는 물건과 여정(한국 출국 → 여행 국가 입국), 절취선 아래는 두 판정
  const entry = r.rules.some((x) => x.level === "banned") ? "banned" : r.rules.some((x) => x.level === "declare") ? "declare" : r.rules.length ? "info" : "ok";
  const ENTRY = { banned: "입국 금지", declare: "신고·서류 확인", info: "참고할 점 있음", ok: "제한 없음" };
  // 여행 국가 입국 금지면 한국 공항을 통과해도 못 가져가는 것으로 판정. 한국 공항 규정은 아래에 참고로만
  const banned = entry === "banned";
  const departure = `${r.note ? `<p${banned ? ' class="muted"' : ""}>${banned ? `<b>참고: 한국 공항 보안검색은 ${main}</b><br>` : ""}${r.note}</p>` : ""}${item.reason ? `<p class="muted">${item.reason}</p>` : ""}`;
  const entryNotes = r.rules.map((x) => `<div class="note lv-${x.level}"><b>${country().name} ${LEVEL[x.level]}</b>${x.message}</div>`).join("");
  return `${back}<article class="pass" aria-label="${esc(item.name)} 판정">
    ${r.banner ? `<div class="banner">가져가지 마세요</div>` : ""}
    <div class="pass-top"><h2>${esc(item.name)}</h2>
      <div class="route"><span>한국<small>출국</small></span><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 15l14-6a1.6 1.6 0 0 0-1-3l-4 1.5L8 4 6.5 4.7l3.5 4.4-4 1.6-2-1.5-1.2.5 2 4z"/></svg></i><span>${c.name}<small>입국</small></span></div></div>
    <div class="pass-cut" aria-hidden="true"></div>
    <div class="pass-stub">
      ${banned
        ? `<div><small>판정</small><div class="verdict s-prohibited">가져갈 수 없어요<small>${c.name}에 들어갈 때 걸려요</small></div></div>`
        : `<div><small>한국 공항 출국</small><div class="verdict s-${r.status}">${main}<small>${sub}</small></div></div>`}
      <div><small>${c.name} 입국</small><b class="entry e-${entry}">${ENTRY[entry]}</b></div>
    </div></article>
  <div class="sheet">
    ${banned ? entryNotes + departure : departure + entryNotes}
    ${r.status == null ? D.fallbackLinks.map(srcLink).join("") : ""}
    ${item.documents ? `<p style="margin-top:12px"><b>챙길 서류</b>: ${item.documents.join(", ")}</p>` : ""}
    <div class="footnote">최종 판단은 이용 항공사 안내를 확인하세요.${isMed ? " 의료 조언이 아닌 챙길 것 안내예요. 복용은 의사·약사와 상담하세요." : ""}</div>
    <p style="margin-top:14px"><button class="full" data-act="add">가방에 추가</button></p></div>
  ${sourcesFoot([item.sources, r.rules.map((x) => x.source)])}`;
}

// 기본 항목 + 여행 국가 항목 (입국 금지 규정, 공식 안내에 어댑터가 필요하다고 나온 나라)
function checklist() {
  const c = country();
  const extra = c.rules.filter((r) => r.level === "banned").flatMap((r) => r.items.map((id) =>
    ({ id: `${state.trip.country}_no_${id}`, cat: `${c.name} 주의`, text: `${itemById(id).name} 넣지 않기`, item: id })));
  if (c.info.adapter) extra.unshift({ id: `${state.trip.country}_adapter`, cat: `${c.name} 주의`, text: `여행용 어댑터 (${c.info.plug.split(" — ")[0]})` });
  // 내가 직접 적은 물건: 이름이 규정표 물건과 맞으면 규정 보기도 붙임
  const own = (state.checklist_own || []).map((x) => ({ ...x, cat: "내가 추가한 것", own: true, item: x.item || search(x.text)[0]?.id,
    verdict: x.answers && judge(itemById(x.item), x.answers).bucket }));
  return [...D.checklist, ...extra, ...own];
}

function checklistView() {
  const list = checklist();
  const done = state.checklist_done || [];
  const n = list.filter((x) => done.includes(x.id)).length;
  const cats = [...new Set(list.map((x) => x.cat))];
  return `<div class="sheet checklist"><div class="col-head"><div><h3>챙길 것</h3><p class="muted">${n === list.length ? "다 챙겼어요." : "가방에 넣었으면 체크하세요."}</p></div>
    <div class="count" aria-label="${list.length}개 중 ${n}개 챙김"><b>${two(n)}</b><span>/ ${list.length}</span></div></div>
    <div class="groups">${cats.map((cat) => {
      // 물건 확인처럼 카테고리를 접고 펼침 (펼친 상태는 view.open에 "ck-이름"으로 유지)
      const items = list.filter((x) => x.cat === cat), k = items.filter((x) => done.includes(x.id)).length;
      return `<details class="grp" data-grp="ck-${esc(cat)}" ${view.open?.includes(`ck-${cat}`) ? "open" : ""}><summary><span class="gname">${esc(cat)}</span>
      <span class="gmeta">${k === items.length ? "다 챙김" : `${k} / ${items.length}`}</span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>
      <ul class="todos">${items.map((x) =>
      `<li><label><input type="checkbox" data-check="${x.id}" ${done.includes(x.id) ? "checked" : ""}><span>${esc(x.text)}${x.verdict
        ? `<small class="vtag v-${x.verdict}">${BUCKET[x.verdict]}</small>` : ""}</span></label>${x.item
        ? `<button class="link" data-tab="items" data-item="${x.item}">규정 보기</button>` : ""}${x.own
        ? `<button class="link del" data-act="own-del" data-own="${x.id}" aria-label="${esc(x.text)} 지우기">지우기</button>` : ""}</li>`).join("")}</ul></details>`;
    }).join("")}</div>
    <div class="own-add"><label for="own">직접 추가</label><div class="row"><input id="own" maxlength="40" placeholder="예: 우산, 선글라스" autocomplete="off"><button data-act="own-add">추가</button></div></div></div>`;
}

function bagView() {
  const head = `<h2>가방 <span class="muted">${country().name} 기준</span></h2>${checklistView()}`;
  // 출처: 챙길 것(규정 보기 붙은 물건·나라 주의)과 판정한 물건의 근거를 맨 아래에 모음
  const c = country();
  const ids = new Set(checklist().map((x) => x.item).filter(Boolean));
  const foot = sourcesFoot([[...ids].map((id) => itemById(id).sources), c.rules.filter((r) => r.items.some((id) => ids.has(id))).map((r) => r.source), c.info.adapter ? c.info.source : null]);
  return head + foot;
}

// 입력칸 바로 아래에 오류를 보여주고 화면 낭독기와 연결
function showErr(id, msg) {
  const el = document.getElementById(id);
  el.setAttribute("aria-invalid", "true");
  el.setAttribute("aria-describedby", `${id}-err`);
  let p = document.getElementById(`${id}-err`);
  if (!p) {
    p = Object.assign(document.createElement("p"), { id: `${id}-err`, className: "err" });
    p.setAttribute("role", "alert");
    (el.closest(".row") || el).after(p);
  }
  p.textContent = msg;
  el.focus();
}

function stampFx(s) {
  const el = document.createElement("div");
  el.className = "stampfx";
  el.setAttribute("role", "status");
  el.innerHTML = `<div>${icon(s.id)}STAMP<small>${esc(s.title)} 완료</small></div>`;
  document.body.appendChild(el);
  // 도장과 컨페티는 같은 시각(1.1초)부터 같이 흐려져 1.5초에 함께 사라짐
  const HIT = 280, FADE = 1100, END = 1500;
  // 도장이 찍히는 순간(0.3초) 작은 도장·종잇조각이 사방으로 튀었다가 떨어짐. 움직임 줄이기 설정이면 생략
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const colors = [...INKS, "var(--gold)"];
    for (let i = 0; i < 32; i++) {
      const b = document.createElement("i");
      b.className = `bit ${["ring", "dot", "paper"][i % 3]}`;
      b.style.setProperty("--c", colors[i % colors.length]);
      const a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 130, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.8 - 40, rot = (Math.random() - .5) * 540;
      b.animate([
        { transform: "translate(-50%, -50%) scale(.2)", opacity: 1 },
        { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) rotate(${rot / 2}deg)`, opacity: 1, offset: .4 },
        { transform: `translate(calc(-50% + ${x * 1.15}px), calc(-50% + ${y + 180}px)) rotate(${rot}deg)`, opacity: 1 },
      ], { duration: END - HIT, delay: HIT, easing: "cubic-bezier(.2, .7, .4, 1)" }); // 흐려지는 건 아래 전체 페이드가 맡음. 기다리는 동안엔 CSS의 opacity: 0
      el.appendChild(b);
    }
  }
  // 도장·배경·컨페티를 한꺼번에 흐리게 한 뒤 치움
  el.animate([{ opacity: 1 }, { opacity: 0 }], { delay: FADE, duration: END - FADE, easing: "ease-in", fill: "forwards" }).finished.then(() => el.remove(), () => el.remove());
}

// ---------- 이벤트 ----------
document.addEventListener("click", (e) => {
  // 메뉴 바깥을 누르면 메뉴 닫기
  const menu = document.querySelector(".menu[open]");
  if (menu && !menu.contains(e.target)) menu.open = false;
  // 여행 기간 달력: 바깥을 누르면 닫힘, 달력 안 버튼은 달력만 다시 그림
  const cal = document.getElementById("cal");
  // 창 바깥 어두운 배경을 누르면 닫힘 (배경을 눌러도 대상은 dialog 자체라 위치로 구분, 창 안쪽 여백은 그대로)
  if (cal?.open && e.target === cal) {
    const r = cal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return calUpdate(false);
  }
  const t = e.target.closest("[data-tab],[data-act],[data-step],[data-item],[data-del]");
  if (!t) return;
  const d = t.dataset;
  if (d.act === "cal") return calUpdate(!cal.open);
  if (d.act === "cal-move") {
    const [y, m] = cal.querySelector("[data-ym]").dataset.ym.split("-").map(Number);
    pick.m = ymd(new Date(y, m - 1 + Number(d.n), 1)).slice(0, 7);
    return calUpdate(true, `[data-n="${d.n}"]:not(:disabled)`);
  }
  if (d.act === "day") {
    if (!pick.a || pick.b || d.date < pick.a) Object.assign(pick, { a: d.date, b: "" });
    else pick.b = d.date;
    pick.m = d.date.slice(0, 7);
    return calUpdate(true, `[data-date="${d.date}"]`);
  }
  if (d.tab) Object.assign(view, { tab: d.tab, step: null, item: null, photo: null, from: d.from || null });
  if (d.act === "photo-clear") view.photo = null;
  if (d.act === "all-cats") view.allCats = !view.allCats;
  if (d.act === "manual-open") { view.photo.manual = {}; render(); return document.getElementById("mname").focus(); }
  if (d.act === "manual-check") return checkManual();
  if (d.act === "own-add") {
    const text = document.getElementById("own").value.trim();
    if (!text) return showErr("own", "챙길 물건 이름을 적어 주세요.");
    (state.checklist_own ||= []).push({ id: `own_${Date.now()}`, text });
    view.open = [...new Set([...(view.open || []), "ck-내가 추가한 것"])]; // 추가한 물건이 바로 보이게 펼침
    save(); render();
    return document.getElementById("own").focus(); // 이어서 더 적을 수 있게
  }
  if (d.act === "own-del") {
    state.checklist_own = state.checklist_own.filter((x) => x.id !== d.own);
    state.checklist_done = (state.checklist_done || []).filter((id) => id !== d.own);
    save(); render();
    return document.getElementById("own").focus();
  }
  if (d.step) Object.assign(view, { tab: "road", step: d.step });
  if (d.item) Object.assign(view, { item: d.item, answers: {} });
  if (d.act === "back") Object.assign(view, { step: null, item: null });
  if (d.act === "reset") {
    state = {}; pick = { a: "", b: "", m: "" }; save();
  }
  if (d.act === "start") {
    const { a: date, b: back } = pick;
    if (!back) return showErr("period-btn", date ? "달력에서 오는 날을 눌러 주세요." : "달력에서 가는 날과 오는 날을 차례로 눌러 주세요.");
    // 새 여행은 빈 상태로 시작 (예전 여행의 체크·도장이 남지 않게)
    state = { trip: { country: document.getElementById("c").value, departure_date: date, return_date: back } };
    view = { tab: "stamps", step: null, item: null, query: "" };
    save();
  }
  if (d.act === "search") return runSearch(d.q ?? document.getElementById("q").value.trim());
  if (d.act === "gate") {
    const typed = document.getElementById("gate").value, g = Number(typed);
    if (!Number.isInteger(g) || !gateBuilding(g)) {
      delete state.gate; // 예전 결과가 오류 문구 아래 남지 않게, 입력한 숫자는 그대로 둠
      save();
      render();
      document.getElementById("gate").value = typed;
      return showErr("gate", "1~50, 101~132, 208~290번 중에서 입력해 주세요.");
    }
    state.gate = g;
    save();
    render();
    return document.querySelector(".gate-where")?.focus(); // 화면 낭독기가 결과부터 읽게
  }
  if (d.act === "answer") {
    const v = parseFloat(document.getElementById("v").value);
    if (!(v > 0)) return showErr("v", "0보다 큰 숫자로 입력해 주세요.");
    const item = itemById(view.item);
    const unit = document.getElementById("u")?.value;
    view.answers = { [item.rule.field]: unit === "mAh" ? (v / 1000) * 3.7 : v };
  }
  if (d.act === "add") {
    addOwn(view.item, view.answers);
    view.open = [...new Set([...(view.open || []), "ck-내가 추가한 것"])]; // 담은 물건이 바로 보이게 펼침
    save();
    Object.assign(view, { tab: "bag", item: null, photo: null });
  }
  const navigated = d.tab || d.step || d.item || d.act === "back" || d.act === "add" || d.act === "start" || d.act === "reset";
  if (!navigated) return render();
  // 화면이 바뀌면 새 화면을 부드럽게 넘기고, 포커스를 본문 처음으로 옮겨 키보드·화면 낭독기 사용자가 길을 잃지 않게 함
  swap(() => { render(); app.focus(); window.scrollTo(0, 0); });
});

// View Transitions를 지원하는 브라우저에서만 화면 전환 효과, 아니면 바로 바꿈 (움직임은 index.html CSS)
function swap(update) {
  if (!document.startViewTransition || document.hidden) return update();
  // 전환이 중간에 취소돼도(다른 탭으로 가는 등) 화면은 바뀜, 콘솔 오류만 막음
  document.startViewTransition(update).ready.catch(() => {});
}

document.addEventListener("change", (e) => {
  if (e.target.id === "photo" || e.target.id === "photo-pick") return e.target.files[0] && identifyPhoto(e.target.files[0]);
  if (e.target.id === "ap") {
    state.airport = e.target.value;
    save();
    render();
    return document.getElementById("ap").focus(); // 다시 그려도 포커스 유지
  }
  if (e.target.dataset.check) {
    const done = new Set(state.checklist_done || []);
    e.target.checked ? done.add(e.target.dataset.check) : done.delete(e.target.dataset.check);
    state.checklist_done = [...done];
    save();
    render(); // 개수 다시 그리기, 키보드 사용자를 위해 같은 칸에 포커스 유지
    return document.querySelector(`[data-check="${e.target.dataset.check}"]`)?.focus();
  }
  if (e.target.dataset.todo == null) return;
  const s = D.steps.find((x) => x.id === currentStepId());
  const done = new Set(state.steps_done?.[s.id] || []);
  const i = +e.target.dataset.todo;
  e.target.checked ? done.add(i) : done.delete(i);
  const before = stepDone(s);
  (state.steps_done ||= {})[s.id] = [...done];
  // 다시 그리지 않고 막대만 바꿈 (늘어나는 움직임이 보이게)
  const prog = document.querySelector(".todo-prog");
  prog.querySelector("i").style.width = `${done.size / stepTodos(s).length * 100}%`;
  prog.setAttribute("aria-valuenow", done.size);
  if (!before && stepDone(s)) {
    (state.stamped ||= {})[s.id] = new Date().toISOString().slice(0, 10);
    stampFx(s);
    // 도장 연출이 끝나면 다음에 할 단계로 넘어감 (그 사이 다른 화면으로 갔거나 체크를 풀었으면 그대로)
    const shown = view.step;
    setTimeout(() => {
      if (view.tab !== "road" || view.step !== shown || !stepDone(s)) return;
      view.step = null;
      swap(() => { render(); app.focus(); window.scrollTo(0, 0); });
    }, 800);
  }
  save();
});

// details의 toggle은 위로 전달되지 않아 capture로 받음
document.addEventListener("toggle", (e) => {
  const id = e.target.dataset?.grp;
  if (!id) return;
  const open = new Set(view.open || []);
  e.target.open ? open.add(id) : open.delete(id);
  view.open = [...open];
}, true);

// 이름으로 찾기: 적을 때마다 자동완성 목록만 바꿈 (화면 전체를 다시 그리면 입력 중인 글자가 끊김)
document.addEventListener("input", (e) => {
  if (e.target.id === "q") document.getElementById("q-suggest").innerHTML = suggestView(e.target.value);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "q") runSearch(e.target.value.trim());
  if (e.isComposing) return; // 한글 입력 중 엔터는 글자 확정용이라 무시 (마지막 글자가 두 번 들어가지 않게)
  if (e.key === "Enter" && e.target.id === "mname") checkManual();
  if (e.key === "Enter" && e.target.id === "own") document.querySelector('[data-act="own-add"]').click();
  if (e.key === "Enter" && e.target.id === "gate") document.querySelector('[data-act="gate"]').click();
  const menu = document.querySelector(".menu[open]");
  const cal = document.getElementById("cal");
  if (e.key === "Escape" && cal?.open) { e.preventDefault(); calUpdate(false); document.getElementById("period-btn").focus(); }
  if (e.key === "Escape" && menu) { menu.open = false; menu.querySelector("summary").focus(); }
});

// 예전에 "판정한 물건"으로 따로 담아 둔 것은 내가 추가한 것 목록으로 옮김
if (state.bag?.length) { state.bag.forEach((b) => itemById(b.item_id) && addOwn(b.item_id, b.answers)); delete state.bag; save(); }
render();
