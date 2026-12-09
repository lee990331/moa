'use strict';
// 일반 스크립트로 불러옵니다(index.html을 더블클릭해 file://로 열어도 동작하도록). 계산 함수는 logic.js가 window.MoaLogic에 넣어 둡니다.
const { monthlyEquivalent, nextOccurrence, paymentsInMonth, summarize, categories, dateKey, validItem, parseReceipt, readBackup, services, cleanExtras, monthKey, readWorkspaceBackup } = window.MoaLogic;

const STORAGE = 'moa-subscriptions-v1';
const colors = { 엔터테인먼트: '#2257d6', 음악: '#6aa3f8', 쇼핑: '#f5a524', 음식: '#f97066', 생산성: '#14b8a6', 기타: '#a3aec2' }; // 지출 분석 그래프 색(대표 파랑 기준)
const brands = {
  넷플릭스: ['N', '#191919', '#f3464d'], '유튜브 프리미엄': ['▶', '#fff0ef', '#ec3e38'],
  '쿠팡 와우': ['C', '#fff0f0', '#e53935'], 배민클럽: ['배', '#e4f5ef', '#15876e'],
  '디즈니+': ['D+', '#eaf0fa', '#325194'],
  웨이브: ['W', '#ededfa', '#5550a4'], Notion: ['N', '#f1f1ef', '#242823'], 멜론: ['M', '#e8f6ef', '#16a06a'], ChatGPT: ['✳', '#e7f0ea', '#205848'],
  'Apple iCloud+': ['iC', '#e6f1fc', '#377bbb'], Adobe: ['A', '#fbe9e7', '#db453e'], 티빙: ['T', '#fcebea', '#e64148'],
};
// 서비스별 해지 안내(2026-12-08 재확인). url은 공식 해지·구독 관리 화면, home은 해지 화면 주소가 공개되지 않아 공식 사이트와 메뉴 경로를 함께 안내해요.
const cancelGuides = [
  { keys: ['넷플릭스', 'netflix'], url: 'https://www.netflix.com/account', steps: '계정 → 멤버십 → 멤버십 해지', help: 'https://help.netflix.com/ko/node/407' },
  { keys: ['유튜브', 'youtube'], url: 'https://www.youtube.com/paid_memberships', steps: '멤버십 관리 → 비활성화 → 취소 사유 선택 → 예, 취소합니다', help: 'https://support.google.com/youtube/answer/6308278?hl=ko' },
  { keys: ['디즈니', 'disney'], url: 'https://www.disneyplus.com/account', steps: '계정 → 구독 → 이용 중인 플랜 → 구독 취소', help: 'https://www.disneyplus.com/en-kr/welcome/cancellation-and-refund-policy' },
  { keys: ['notion', '노션'], url: 'https://www.notion.so/', steps: '설정 → 결제(Billing) → 플랜 변경 → 무료로 다운그레이드', help: 'https://www.notion.com/help/plan-downgrade' },
  { keys: ['chatgpt', '챗gpt', '챗지피티'], url: 'https://chatgpt.com/', steps: '프로필 → 설정 → 결제 → 플랜 취소(다음 결제 24시간 전까지)', help: 'https://help.openai.com/en/articles/7232927' },
  { keys: ['icloud', '아이클라우드', 'apple'], url: 'https://apps.apple.com/account/subscriptions', steps: 'iPhone: 설정 → 내 이름 → 구독(또는 iCloud → 저장 공간 관리 → 요금제 변경 → 무료 5GB)', help: 'https://support.apple.com/121290' },
  { keys: ['adobe', '어도비'], url: 'https://account.adobe.com/plans', steps: '플랜 관리 → 플랜 취소(14일 이후 해지는 위약금이 있을 수 있어요)', help: 'https://helpx.adobe.com/manage-account/using/cancel-subscription.html' },
  { keys: ['쿠팡', 'coupang', '와우'], home: 'https://www.coupang.com/', steps: '마이쿠팡 → 설정 → 와우 멤버십 → 해지하기 → 해지 신청 완료하기', app: true },
  { keys: ['배민', '배달의민족', 'baemin'], steps: '배달의민족 앱 → 마이배민 → 배민클럽 → 아래 해지하기 → 사유 선택 → 배민클럽 해지하기', app: true },
  { keys: ['티빙', 'tving'], home: 'https://www.tving.com/', steps: '로그인 → MY → 이용권/캐시 내역 → 변경/해지 → 정기결제 해지', app: true },
  { keys: ['멜론', 'melon'], home: 'https://accounts.melon.com/myinfo/main', steps: '내정보 → 이용권/쿠폰/캐시 → 멜론이용권 → 이용권 해지 신청', app: true },
  { keys: ['웨이브', 'wavve'], home: 'https://www.wavve.com/', steps: '로그인 → 마이페이지 → 이용권 관리 → 해지', app: true },
];
const storeLinks = { apple: 'https://apps.apple.com/account/subscriptions', google: 'https://play.google.com/store/account/subscriptions' };
const cancelGuide = item => { const name = item.name.toLowerCase().replace(/\s+/g, ''); return cancelGuides.find(guide => guide.keys.some(key => name.includes(key.toLowerCase().replace(/\s+/g, '')))) || null; };
const outLink = (href, label, className = 'text-link') => `<a class="${className}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label} ${icon('arrow-up-right')}</a>`;
function cancelSection(item) {
  const guide = cancelGuide(item);
  const steps = guide ? `<ol class="cancel-steps">${guide.steps.split(' → ').map(step => `<li>${esc(step)}</li>`).join('')}</ol>` : `<p class="cancel-unknown">${esc(item.name)}의 해지 페이지는 아직 몰라요. 서비스의 계정·구독 메뉴를 확인해 주세요.</p>`;
  const note = guide?.app ? '<p class="cancel-note">해지 화면 주소가 따로 공개되지 않아, 공식 사이트(또는 앱)에서 위 순서로 해지해요. 메뉴 이름은 바뀔 수 있어요.</p>' : '';
  const main = guide?.url ? outLink(guide.url, `${esc(item.name)} 해지 페이지 열기`, 'button button-primary')
    : guide?.home ? outLink(guide.home, `${esc(item.name)} 공식 사이트 열기`, 'button button-primary')
    : outLink(`https://www.google.com/search?q=${encodeURIComponent(`${item.name} 구독 해지 방법`)}`, '해지 방법 검색', 'button button-white');
  return `<section class="cancel-section"><h3>해지하러 가기</h3><div class="cancel-box">${steps}${note}</div><div class="cancel-actions">${main}${guide?.help ? outLink(guide.help, '공식 해지 안내') : ''}</div><div class="store-box"><span>앱스토어·구글 플레이로 결제했다면 스토어에서 해지해요.</span><div class="store-links">${outLink(storeLinks.apple, 'App Store 구독 관리')}${outLink(storeLinks.google, 'Google Play 구독 관리')}</div></div></section>`;
}
const usageLabel = { often: '자주 씀', sometimes: '가끔 씀', rarely: '거의 안 씀' };
const cancelTarget = item => { const guide = cancelGuide(item); return guide?.url ? { href: guide.url, label: '해지 페이지 열기', direct: true, steps: guide.steps } : guide?.home ? { href: guide.home, label: '공식 사이트 열기', direct: false, steps: guide.steps } : { href: `https://www.google.com/search?q=${encodeURIComponent(`${item.name} 구독 해지 방법`)}`, label: '해지 방법 찾기', direct: false, steps: '' }; };
function unusedPanel() {
  const active = items.filter(item => item.status === 'active'); if (!active.length) return '';
  const rare = active.filter(item => item.usage === 'rarely'), monthly = rare.reduce((sum, item) => sum + monthlyEquivalent(item), 0);
  const rows = rare.map(item => { const target = cancelTarget(item); return `<div class="unused-row">${brand(item, 'small')}<div class="unused-info"><strong>${esc(item.name)}<span class="usage-tag">거의 안 씀</span></strong><span>월 ${money(monthlyEquivalent(item))} · ${target.direct ? '해지 화면으로 바로 이동' : esc(target.steps || '공식 사이트에서 해지')}</span></div><div class="unused-actions"><a class="button button-primary unused-cancel" href="${esc(target.href)}" target="_blank" rel="noopener noreferrer">${target.label} ${icon('arrow-up-right')}</a><button type="button" class="text-link" data-action="toggle" data-id="${esc(item.id)}">해지 완료 표시</button></div></div>`; }).join('');
  return `<section class="panel unused-panel"><div class="panel-title"><div><h2>잘 안 쓰는 구독 <span class="count-label">${rare.length}</span></h2><p>${rare.length ? `해지하면 한 달 <strong>${money(monthly)}</strong>, 1년 <strong>${money(monthly * 12)}</strong>을 아낄 수 있어요.` : '구독 수정에서 사용 빈도를 ‘거의 안 씀’으로 고르면 여기에 모여요.'}</p></div></div>${rare.length ? `<div class="unused-list">${rows}</div><p class="unused-note">버튼을 누르면 각 서비스의 공식 해지 화면(또는 공식 사이트)이 새 탭으로 열려요. 해지를 마친 뒤 ‘해지 완료 표시’를 누르면 아낀 금액에 반영돼요.</p>` : ''}</section>`;
}
const names = { dashboard: '대시보드', subscriptions: '내 구독', calendar: '결제 캘린더', insights: '지출 분석', connections: '구독 불러오기' };
const $ = selector => document.querySelector(selector);
const icon = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const money = amount => `${Math.round(amount).toLocaleString('ko-KR')}원`;
const num = amount => Math.round(amount).toLocaleString('ko-KR');
const today = () => new Date();
const fromKey = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const offsetDate = offset => { const date = today(); date.setDate(date.getDate() + offset); return dateKey(date); };
const distance = date => Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(today().getFullYear(), today().getMonth(), today().getDate())) / 86400000);
const shortDate = date => `${date.getMonth() + 1}.${String(date.getDate()).padStart(2, '0')}`;
const due = date => distance(date) === 0 ? '오늘' : distance(date) === 1 ? '내일' : `D-${distance(date)}`;
const dayLabel = date => `${date.getMonth() + 1}월 ${date.getDate()}일`;
const manwon = amount => amount >= 10000 ? `${(amount / 10000).toFixed(1).replace(/\.0$/, '')}만` : num(amount);
const perPerson = item => Math.round(monthlyEquivalent(item) / (item.shared || 1));
const trialLeft = item => item.trialEnd && item.status === 'active' ? distance(fromKey(item.trialEnd)) : null;
const priceText = (amount, cycle) => `${cycle === 'yearly' ? '연' : '월'} ${money(amount)}`;
function lastChange(item) { const last = item.priceHistory?.at(-1); if (!last) return null; const before = monthlyEquivalent({ amount: last.amount, cycle: last.cycle || item.cycle }), after = monthlyEquivalent(item), diff = Math.round(after - before), date = fromKey(last.date); return { before, after, diff, date, fromText: priceText(last.amount, last.cycle || item.cycle), toText: priceText(item.amount, item.cycle), cycleChanged: Boolean(last.cycle && last.cycle !== item.cycle) }; }
function lastRaise(item) { const change = lastChange(item); return change && change.diff > 0 && distance(change.date) <= 0 && -distance(change.date) <= 90 ? change : null; }

function demoItems() {
  return [
    ['넷플릭스', '스탠다드', '엔터테인먼트', 13500, 2], ['유튜브 프리미엄', '개인 멤버십', '엔터테인먼트', 14900, 4],
    ['티빙', '스탠다드', '엔터테인먼트', 11990, 7], ['쿠팡 와우', '와우 멤버십', '쇼핑', 7890, 10],
    ['멜론', '스트리밍', '음악', 12000, 15], ['배민클럽', '멤버십', '음식', 3990, 20],
  ].map(([name, plan, category, amount, offset], index) => ({ id: `demo-${index}`, name, plan, category, amount, cycle: 'monthly', nextDate: offsetDate(offset), status: 'active', ...[{ shared: 2, usage: 'often', priceHistory: [{ amount: 12000, cycle: 'monthly', date: offsetDate(-40) }] }, { usage: 'rarely' }, { trialEnd: offsetDate(7), usage: 'sometimes' }, { usage: 'sometimes' }, { usage: 'rarely' }, { usage: 'sometimes' }][index] }));
}
let storedItems = [], storageError = '', demo = true, budget = 100000;
try {
  const raw = localStorage.getItem(STORAGE);
  if (raw !== null) storedItems = readBackup(raw);
  const mode = localStorage.getItem('moa-mode');
  demo = mode === 'demo' || (mode !== 'personal' && storedItems.length === 0);
  const savedBudget = Number(localStorage.getItem('moa-budget'));
  if (Number.isInteger(savedBudget) && savedBudget > 0 && savedBudget <= 999999999) budget = savedBudget;
} catch { storageError = '저장된 기록을 읽지 못했어요. 데이터 및 설정에서 기존 원본을 먼저 백업해 주세요.'; }
let demoData = demoItems(), items = demo ? demoData : storedItems;
let currentView = names[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard';
let filter = 'all', query = '', sort = 'date', editingId = null, timer;
let insightCategory = ''; // 지출 분석에서 고른 카테고리(빈 값 = 전체)
const HISTORY = 'moa-history'; // 월별 구독료 기록 { 'YYYY-MM': 금액 }
let spendHistory = {};
let renderedDay = dateKey(today());
let calendarMonth = new Date(today().getFullYear(), today().getMonth(), 1), selectedDay = 0;
let account = { configured: {}, connections: {} }, serverAvailable = false;
let candidates = [], scanMessage = '', scanning = false;
spendHistory = readHistory();
const view = $('#view'), dialog = $('#subscriptionDialog'), form = $('#subscriptionForm'), utility = $('#utilityDialog');

function notify(message) { $('#toast').textContent = message; $('#toast').classList.add('is-visible'); clearTimeout(timer); timer = setTimeout(() => $('#toast').classList.remove('is-visible'), 5000); }
function save(next, personal = false) {
  if (demo && !personal) { demoData = next; items = next; return true; }
  if (storageError) { notify(storageError); return false; }
  try { localStorage.setItem(STORAGE, JSON.stringify(next)); }
  catch { notify('저장하지 못했어요. 브라우저 저장 공간과 권한을 확인해 주세요.'); return false; }
  storedItems = next; items = next; demo = false;
  try { localStorage.setItem('moa-mode', 'personal'); } catch { /* 구독 본문은 위에서 저장했습니다. */ }
  return true;
}
function switchMode() { demo = !demo; items = demo ? demoData : storedItems; try { localStorage.setItem('moa-mode', demo ? 'demo' : 'personal'); } catch { notify('보기 설정을 저장하지 못했어요.'); } render(); }
function brand(item, small = '') {
  const [mark, bg, fg] = brands[item.name] || [Array.from(item.name)[0], '#e8f0fe', '#2257d6'];
  const brandClass = { '넷플릭스': 'brand-netflix', '유튜브 프리미엄': 'brand-youtube', 멜론: 'brand-melon', 티빙: 'brand-tving', '쿠팡 와우': 'brand-coupang', 배민클럽: 'brand-baemin' }[item.name] || '';
  const assetPath = { 'brand-netflix': './brands/netflix.png', 'brand-youtube': './brands/youtube.png', 'brand-melon': './brands/melon.png', 'brand-tving': './brands/tving.png', 'brand-coupang': './brands/coupang.svg' }[brandClass];
  const logo = assetPath ? `<img class="brand-logo" src="${assetPath}" alt="" />` : esc(mark);
  return `<span class="service-icon ${small} ${brandClass}" style="--brand-bg:${bg};--brand-fg:${fg}" aria-hidden="true">${logo}</span>`;
}
function upcoming() { return items.filter(item => item.status === 'active').map(item => ({ item, ...nextOccurrence(item) })).sort((a, b) => a.date - b.date); }
function totals() { return categories.map(name => ({ name, amount: items.filter(item => item.status === 'active' && item.category === name).reduce((sum, item) => sum + monthlyEquivalent(item), 0) })).filter(item => item.amount > 0).sort((a, b) => b.amount - a.amount); }
function heading(kicker, title, subtitle, actions = true) { return `<div class="page-heading"><div><div class="page-kicker">${kicker}</div><h1>${title}</h1><p>${subtitle}</p></div>${actions ? `<div class="heading-actions"><button class="button button-primary" data-action="add">${icon('plus')} 구독 추가</button></div>` : ''}</div>`; }
function empty(text = '아직 모아둔 구독이 없어요.', action = true) { return `<div class="empty-state">${icon('layers')}<strong>${text}</strong>${action ? '<p>첫 구독을 추가하면 이곳에서 함께 볼 수 있어요.</p><button class="button button-primary" data-action="add">첫 구독 추가</button>' : ''}</div>`; }
function row(item) {
  const active = item.status === 'active', date = nextOccurrence(item).date;
  const sub = [item.plan || item.category, item.shared ? `${item.shared}명 공유` : ''].filter(Boolean).join(' · ');
  return `<div class="service-row ${active ? '' : 'is-canceled'}"><button type="button" class="service-main" data-action="detail" data-id="${esc(item.id)}" aria-label="${esc(item.name)} 자세히 보기">${brand(item)}<div><strong>${esc(item.name)}${tags(item)}</strong><span>${esc(sub)}</span></div></button><div class="service-schedule"><span>${active ? shortDate(date) : '결제 중단'}</span><small class="${active && distance(date) <= 3 ? 'soon' : ''}">${active ? due(date) : '해지 표시'}</small></div><div class="service-amount"><strong>${money(item.amount)}</strong><span class="billing-cycle">${item.cycle === 'yearly' ? '/년' : '/월'}</span></div><button class="icon-button" data-action="edit" data-id="${esc(item.id)}" aria-label="${esc(item.name)} 수정">${icon('edit')}</button></div>`;
}
function categoryBar() {
  const data = totals(), total = summarize(items).monthlyTotal;
  return `<div class="mix-bar" aria-label="카테고리별 월 구독료 비중">${data.map(item => `<span style="width:${item.amount / total * 100}%;background:${colors[item.name]}" title="${item.name} ${money(item.amount)}"></span>`).join('')}</div><div class="mix-legend">${data.map(item => `<div><span><i style="background:${colors[item.name]}"></i>${item.name}</span><strong>${money(item.amount)}</strong></div>`).join('') || '<p class="muted">구독을 추가하면 지출 비중이 보여요.</p>'}</div>`;
}
function dashboard() {
  const summary = summarize(items), list = upcoming(), soon = list.filter(({ date }) => distance(date) < 7);
  const percentage = Math.round(summary.monthlyTotal / budget * 100), month = today().getMonth() + 1;
  const weekTotal = soon.reduce((sum, { item }) => sum + item.amount, 0), data = totals(), largest = data[0], todo = alerts();
  return `${heading(`${today().getFullYear()}년 ${month}월`, `${month}월 구독`, summary.activeCount ? `${summary.activeCount}개 이용 중 · 7일 안에 결제 ${soon.length}건${todo.length ? ` · 확인할 일 ${todo.length}건` : ''}` : '첫 구독을 등록하면 비용과 결제일이 여기에 보여요.')}
    ${demo ? `<div class="demo-banner"><span><span class="status-dot"></span> 예시 구독 6개를 보고 있어요.</span><button data-action="switch-mode">내 구독으로 시작 ${icon('arrow-right')}</button></div>` : ''}
    <div class="summary-grid dashboard-summary"><section class="spend-card"><div class="spend-top"><span>한 달에 쓰는 구독료</span><span class="light-pill">월 환산</span></div><div class="spend-number">${num(summary.monthlyTotal)}<small>원</small></div><p>지금 구독을 유지하면 1년 <strong>${money(summary.yearlyTotal)}</strong></p><div class="budget-line"><span>월 예산 ${money(budget)}</span><button data-action="budget">${icon('edit')} 예산 변경</button></div><div class="budget-track"><span style="width:${Math.min(100, percentage)}%" class="${percentage > 100 ? 'over-budget' : ''}"></span></div><div class="budget-caption"><span>${percentage > 100 ? `${money(summary.monthlyTotal - budget)} 초과` : `${money(budget - summary.monthlyTotal)} 남음`}</span><strong>${percentage}%</strong></div></section>
    <section class="upcoming-summary"><div class="section-label">앞으로 7일</div><div class="upcoming-total">${money(weekTotal)}</div><p>${soon.length ? `${soon.length}건의 결제가 예정돼 있어요.` : '예정된 결제가 없어요.'}</p><div class="mini-week">${Array.from({ length: 7 }, (_, index) => { const date = fromKey(offsetDate(index)), count = soon.filter(payment => dateKey(payment.date) === dateKey(date)).length; return `<div class="${index === 0 ? 'today' : ''} ${count ? 'payment-day' : ''}" aria-label="${dayLabel(date)}, 결제 ${count}건"><span>${['일', '월', '화', '수', '목', '금', '토'][date.getDay()]}</span><b>${date.getDate()}</b><i class="${count ? 'has-due' : ''}"></i></div>`; }).join('')}</div><a class="text-link" href="#calendar">날짜별 결제 보기 ${icon('arrow-right')}</a></section></div>
    <div class="dashboard-grid"><div class="dashboard-main">${unusedPanel()}<section class="panel subscription-overview"><div class="panel-title"><div><h2>결제 예정</h2><p>다음 결제일이 빠른 순서 · 최대 5개</p></div><a class="text-link" href="#subscriptions">전체 ${summary.activeCount}개 보기 ${icon('chevron-right')}</a></div><div class="table-head"><span>서비스</span><span>다음 결제일</span><span>구독료</span><span></span></div><div class="service-list">${list.length ? list.slice(0, 5).map(({ item }) => row(item)).join('') : empty()}</div></section></div>
    <aside class="dashboard-rail"><section class="panel todo-panel"><div class="panel-title"><div><h2>확인할 일</h2><p>${todo.length ? `${todo.length}건 · 체험 종료, 요금 인상, 예산 초과` : '지금은 확인할 일이 없어요.'}</p></div></div><div class="alert-list">${todo.slice(0, 4).map(alertRow).join('') || `<p class="todo-empty">${icon('check')} 무료 체험 종료, 요금 인상, 예산 초과가 생기면 여기서 알려 드려요.</p>`}</div></section><section class="mix-panel spending-breakdown"><div class="panel-title"><div><h2>어디에 쓰고 있나요?</h2><p>${largest ? `${esc(largest.name)} ${Math.round(largest.amount / summary.monthlyTotal * 100)}% · 월 ${money(largest.amount)}` : '구독을 등록하면 지출 비중이 보여요.'}</p></div></div>${categoryBar()}<a class="text-link" href="#insights">지출 분석 ${icon('arrow-right')}</a></section><div class="import-prompt"><span>빠뜨린 구독이 있나요?</span><a class="text-link" href="#connections">영수증에서 불러오기 ${icon('arrow-up-right')}</a></div></aside></div>`;
}
function filtered() {
  return items.filter(item => (filter === 'all' || item.status === filter) && `${item.name} ${item.plan} ${item.category}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => (a.status === 'canceled') - (b.status === 'canceled') || (sort === 'amount' ? monthlyEquivalent(b) - monthlyEquivalent(a) : sort === 'name' ? a.name.localeCompare(b.name, 'ko') : nextOccurrence(a).date - nextOccurrence(b).date));
}
function updateRows() { const list = filtered(); $('#subscriptionRows').innerHTML = list.map(row).join('') || empty(query || filter !== 'all' ? '조건에 맞는 구독이 없어요.' : undefined, !query && filter === 'all'); $('#resultCount').textContent = `${list.length}개 구독`; }
function subscriptions() {
  const summary = summarize(items);
  return `${heading('내 구독', '구독 목록', '등록한 구독과 결제 상태를 확인하세요.')}<div class="list-summary"><span><i class="status-dot"></i>이용 중 <strong>${summary.activeCount}개</strong></span><span>월 환산 <strong>${money(summary.monthlyTotal)}</strong></span><button class="text-link" data-action="export">${icon('download')} 백업</button></div><section class="panel"><div class="list-toolbar"><div class="filter-tabs" role="group" aria-label="구독 상태">${[['all', '전체'], ['active', '이용 중'], ['canceled', '해지 표시']].map(([value, label]) => `<button data-action="filter" data-filter="${value}" class="${filter === value ? 'is-active' : ''}" aria-pressed="${filter === value}">${label}</button>`).join('')}</div><div class="list-controls"><label class="search-field">${icon('search')}<input id="searchInput" aria-label="구독 검색" type="search" value="${esc(query)}" placeholder="서비스 검색" /></label><select id="sortSelect" aria-label="구독 정렬">${[['date', '결제일순'], ['amount', '금액순'], ['name', '이름순']].map(([value, label]) => `<option value="${value}" ${sort === value ? 'selected' : ''}>${label}</option>`).join('')}</select></div></div><div class="list-subtitle" id="resultCount"></div><div class="table-head"><span>서비스</span><span>다음 결제일</span><span>구독료</span><span></span></div><div id="subscriptionRows" class="service-list"></div></section><p class="footnote">해지 표시는 모아의 기록만 바꿔요. 실제 해지는 해당 서비스에서 진행해 주세요.</p>`;
}
function calendar() {
  const year = calendarMonth.getFullYear(), month = calendarMonth.getMonth() + 1, payments = paymentsInMonth(items, year, month), total = payments.reduce((sum, { item }) => sum + item.amount, 0);
  const offset = (new Date(year, month - 1, 1).getDay() + 6) % 7, days = new Date(year, month, 0).getDate(), cells = Array.from({ length: offset }, () => '<div class="calendar-cell is-blank"></div>');
  for (let day = 1; day <= days; day++) {
    const onDay = payments.filter(({ date }) => date.getDate() === day), isToday = dateKey(new Date(year, month - 1, day)) === dateKey(today());
    cells.push(`<button class="calendar-cell ${isToday ? 'is-today' : ''} ${selectedDay === day ? 'is-selected' : ''} ${onDay.length ? 'has-pay' : ''}" data-action="day" data-day="${day}" aria-pressed="${selectedDay === day}" aria-label="${month}월 ${day}일, 결제 ${onDay.length}건"><span class="day-number">${day}</span><span class="calendar-brands">${onDay.slice(0, 2).map(({ item }) => brand(item, 'tiny')).join('')}</span>${onDay.length ? `<small>${money(onDay.reduce((sum, { item }) => sum + item.amount, 0))}</small>` : ''}</button>`);
  }
  const shown = selectedDay ? payments.filter(({ date }) => date.getDate() === selectedDay) : payments;
  return `${heading('결제 캘린더', '결제 일정', '예정된 결제일을 확인하세요.')}<div class="calendar-layout"><section class="panel calendar-panel"><div class="calendar-top"><h2>${year}년 ${month}월</h2><div class="calendar-controls"><button class="icon-button" data-action="prev-month" aria-label="이전 달">${icon('chevron-left')}</button><button class="button button-ghost" data-action="this-month">이번 달</button><button class="icon-button" data-action="next-month" aria-label="다음 달">${icon('chevron-right')}</button></div></div><div class="calendar-weekdays">${['월', '화', '수', '목', '금', '토', '일'].map(day => `<span>${day}</span>`).join('')}</div><div class="calendar-grid">${cells.join('')}</div></section><aside><div class="calendar-total"><span>${month}월 결제 예정</span><strong>${money(total)}</strong><small>총 ${payments.length}건</small></div><section class="panel calendar-details"><div class="panel-title"><h2>${selectedDay ? `${month}월 ${selectedDay}일` : '이달의 결제'}</h2>${selectedDay ? '<button class="text-link" data-action="all-days">전체</button>' : ''}</div>${shown.map(({ item, date }) => `<div class="calendar-payment">${brand(item, 'small')}<div><strong>${esc(item.name)}</strong><span>${month}월 ${date.getDate()}일</span></div><b>${money(item.amount)}</b></div>`).join('') || empty('예정된 결제가 없어요.', false)}</section></aside></div><p class="footnote">등록한 결제일을 기준으로 다음 일정을 계산해요.</p>`;
}
function insights() {
  const summary = summarize(items), data = totals(), total = summary.monthlyTotal, now = today();
  const active = items.filter(item => item.status === 'active').sort((a, b) => monthlyEquivalent(b) - monthlyEquivalent(a));
  if (insightCategory && !data.some(entry => entry.name === insightCategory)) insightCategory = '';
  const pct = amount => total ? Math.round(amount / total * 100) : 0;
  // 도넛: 조각 사이 흰 틈, 카테고리를 고르면 나머지는 흐리게
  const gap = data.length > 1 ? .7 : 0, tone = name => !insightCategory || insightCategory === name ? colors[name] : `${colors[name]}40`;
  let running = 0;
  const gradient = data.length ? `conic-gradient(${data.map(({ name, amount }) => { const start = running; running += amount / total * 100; return `var(--surface) ${start}% ${start + gap}%,${tone(name)} ${start + gap}% ${running}%`; }).join(',')})` : 'var(--line)';
  // 예산 사용률 · 해지로 아낀 금액
  const used = budget ? Math.round(total / budget * 100) : 0, over = total > budget, saved = summary.canceledSavings;
  // 지난 6개월 구독료(월별 기록) · 지난달 대비
  const hist = monthHistory(), pastMonths = Array.from({ length: 6 }, (_, index) => { const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1); const key = monthKey(date); return { label: `${date.getMonth() + 1}월`, amount: hist[key] ?? null }; });
  const prev = pastMonths[4].amount, diff = prev === null ? null : total - prev;
  const deltaText = diff === null ? '기록이 쌓이면 지난달과 비교해 드려요' : diff === 0 ? '지난달과 같아요' : `지난달보다 ${money(Math.abs(diff))} ${diff > 0 ? '늘었어요' : '줄었어요'}`;
  const maxPast = Math.max(1, ...pastMonths.map(month => month.amount || 0));
  // 순위 목록(카테고리 필터 반영)
  const list = insightCategory ? active.filter(item => item.category === insightCategory) : active;
  // 아낄 수 있는 곳: 같은 분야 겹침 → 예산 초과 → 가장 큰 지출
  const sumOf = group => group.reduce((sum, item) => sum + monthlyEquivalent(item), 0);
  const dup = categories.map(name => ({ name, list: active.filter(item => item.category === name) })).filter(group => group.list.length > 1).sort((a, b) => b.list.length - a.list.length || sumOf(b.list) - sumOf(a.list))[0];
  const tips = [];
  if (dup) tips.push({ title: `${dup.name} 구독이 ${dup.list.length}개 겹쳐 있어요.`, text: `${dup.list.map(item => esc(item.name)).join(' · ')} 중 하나를 정리하면 한 달 최대 ${money(monthlyEquivalent(dup.list[0]))}, 1년이면 ${money(monthlyEquivalent(dup.list[0]) * 12)}을 아낄 수 있어요.`, button: '' });
  if (active[0] && over) tips.push({ title: `월 예산을 ${money(total - budget)} 넘었어요.`, text: `가장 큰 지출: ${esc(active[0].name)} ${money(monthlyEquivalent(active[0]))}.`, button: `<button type="button" class="button button-white" data-action="budget">예산 바꾸기 ${icon('arrow-right')}</button>` });
  if (!tips.length && active[0]) tips.push({ title: `가장 큰 지출: ${esc(active[0].name)}`, text: `전체 구독료의 ${pct(monthlyEquivalent(active[0]))}%예요. 예산까지 ${money(budget - total)} 남았어요.`, button: '' });
  if (!tips.length) tips.push({ title: '구독을 추가해 보세요.', text: '구독을 추가하면 아낄 수 있는 곳을 찾아 드려요.', button: '' });
  const legend = data.map(({ name, amount }) => `<button type="button" class="${insightCategory === name ? 'is-selected' : ''}${insightCategory && insightCategory !== name ? ' is-dim' : ''}" data-action="insight-category" data-category="${name}" aria-pressed="${insightCategory === name}"><span><i style="background:${colors[name]}"></i>${name}</span><em>${money(amount)}</em><b>${pct(amount)}%</b></button>`).join('');
  const ranking = list.map((item, index) => { const amount = monthlyEquivalent(item); return `<div class="ranking-item"><span class="rank">${index + 1}</span>${brand(item, 'small')}<button type="button" class="ranking-name" data-action="detail" data-id="${esc(item.id)}" aria-label="${esc(item.name)} 월 환산 ${money(amount)}, 자세히 보기"><div class="ranking-line"><strong>${esc(item.name)}</strong><span class="ranking-amount">${money(amount)}</span></div></button></div>`; }).join('');
  const bar = (month, max, current) => `<div class="${current ? 'is-current' : ''}"><em>${month.amount === null ? '-' : manwon(month.amount)}</em><i style="height:${month.amount ? Math.max(4, month.amount / max * 100) : 0}%"></i><span>${month.label}</span></div>`;
  return `${heading('지출 분석', '구독 지출 분석', '월 환산 금액 기준으로 카테고리와 구독을 비교해 보세요.')}<div class="insight-stat-grid"><div class="insight-stat dark"><span>월 구독료 · 등록 금액 기준</span><strong>${money(total)}</strong><small>${deltaText}${demo && diff !== null ? ' (예시 기록)' : ''}</small><small>예산 ${money(budget)} 중 ${used}% 사용${over ? ' · 초과' : ''}</small><div class="insight-budget${over ? ' is-over' : ''}" role="img" aria-label="예산 사용 ${used}%"><i style="width:${Math.min(used, 100)}%"></i></div></div><div class="insight-stat"><span>연간 예상 금액</span><strong>${money(summary.yearlyTotal)}</strong><small>지금 구독을 1년 유지하면</small></div><div class="insight-stat${saved ? '' : ' is-empty'}"><span>해지로 아낀 금액</span><strong>${money(saved)}</strong><small>${saved ? `한 달 기준 · 1년이면 ${money(saved * 12)}` : '아직 해지 표시한 구독이 없어요'}</small></div></div>`
    + `<div class="insights-grid"><section class="panel"><div class="panel-title"><h2>카테고리별 지출</h2>${insightCategory ? '<button type="button" class="text-link" data-action="insight-category" data-category="">전체 보기</button>' : data.length > 1 ? '<span class="muted">자세히 보기</span>' : ''}</div><div class="donut-content"><div class="donut" role="img" aria-label="월 구독료 ${money(total)}: ${data.map(({ name, amount }) => `${name} ${pct(amount)}%`).join(', ')}" style="background:${gradient}"><div><span>${insightCategory || '월 구독료'}</span><strong>${num(insightCategory ? data.find(entry => entry.name === insightCategory).amount : total)}<small>원</small></strong><em>${insightCategory ? `${list.length}개 구독` : `${summary.activeCount}개 구독`}</em></div></div><div class="donut-legend">${legend || '<p class="muted">구독을 추가해 주세요.</p>'}</div></div></section>`
    + `<section class="panel"><div class="panel-title"><div><h2>${insightCategory ? `${insightCategory} 구독` : '금액이 큰 구독'}</h2><p class="ranking-basis">월 환산 금액 기준</p></div><span class="muted">${list.length}개</span></div><div class="ranking-list">${ranking || empty(undefined, false)}</div></section></div>`
    + `<div class="month-grid"><section class="panel month-panel"><div class="panel-title"><div><h2>지난 6개월 구독료</h2><p class="data-basis">등록 금액 기준 · 실제 납부 내역이 아니에요.</p><p>${deltaText}${demo && diff !== null ? ' · 예시 기록' : ''}</p></div><span class="muted">단위: 원</span></div><div class="month-bars is-past" role="img" aria-label="${pastMonths.map(month => `${month.label} ${month.amount === null ? '기록 없음' : money(month.amount)}`).join(', ')}">${pastMonths.some(month => month.amount > 0) ? pastMonths.map((month, index) => bar(month, maxPast, index === 5)).join('') : '<p class="month-empty">구독을 추가하면 달마다 기록이 쌓여요.</p>'}</div></section>`
    + '</div>'
    + `<section class="panel insight-bottom"><span class="eyebrow">아낄 수 있는 곳</span>${tips.slice(0, 2).map(tip => `<div class="tip"><div><h2>${tip.title}</h2><p>${tip.text}</p></div>${tip.button}</div>`).join('')}</section>`;
}

function connections() {
  const google = account.connections.google, kakao = account.connections.kakao, live = value => value && value.expires > Date.now();
  return `${heading('구독 불러오기', '영수증에서 구독 찾기', '영수증이나 결제 안내문에서 구독 정보를 찾아 추가해 보세요.', false)}<div class="connection-intro"><span class="connection-step"><b>1</b> 계정 연결</span><span class="step-line"></span><span class="connection-step"><b>2</b> 영수증 확인</span><span class="step-line"></span><span class="connection-step"><b>3</b> 구독 추가</span></div><div class="connection-grid"><section class="panel provider-card"><div class="provider-top"><span class="provider-logo google-g">G</span><span class="connection-status ${live(google) ? 'connected' : ''}">${live(google) ? '연결됨' : google ? '다시 연결 필요' : '연결 전'}</span></div><h2>Google</h2><p>Gmail 결제 영수증에서<br>구독 정보를 찾아요.</p>${live(google) ? `<div class="account-detail">${esc(google.name)}<small>${esc(google.email)}</small></div>` : '<div class="provider-detail">최근 90일 영수증 · 읽기 전용</div>'}<button class="button button-white provider-button" data-action="google">${icon('mail')} ${live(google) ? 'Google 계정 변경' : 'Google 계정 연결'} ${icon('arrow-up-right')}</button>${live(google) ? `<button class="button button-primary provider-button" data-action="scan" ${scanning ? 'disabled' : ''}>${icon('search')} ${scanning ? '영수증 확인 중…' : google.canScan ? '영수증에서 구독 찾기' : 'Gmail 읽기 허용하고 찾기'}</button>` : ''}</section><section class="panel provider-card"><div class="provider-top"><span class="provider-logo kakao-bubble">●</span><span class="connection-status ${live(kakao) ? 'connected' : ''}">${live(kakao) ? '연결됨' : kakao ? '다시 연결 필요' : '연결 전'}</span></div><h2>카카오</h2><p>결제 안내문을 붙여넣어<br>구독 정보를 추가해요.</p>${live(kakao) ? `<div class="account-detail">${esc(kakao.name)}<small>카카오 계정 연결 완료</small></div>` : '<div class="provider-detail">결제 안내문을 직접 확인해 추가해요.</div>'}<button class="button button-kakao provider-button" data-action="kakao">${live(kakao) ? '카카오 계정 변경' : '카카오 로그인'} ${icon('arrow-up-right')}</button><button class="text-link receipt-link" data-action="paste">결제 안내문 붙여넣기 ${icon('arrow-right')}</button></section></div>
    <section class="panel import-panel" aria-busy="${scanning}"><div class="panel-title"><div><h2>발견한 구독 <span class="count-label">${candidates.length}</span></h2><p>금액과 다음 결제일을 확인한 항목만 추가하세요.</p></div><button class="text-link" data-action="paste">${icon('plus')} 직접 붙여넣기</button></div>${scanMessage ? `<p class="scan-message" role="status">${esc(scanMessage)}</p>` : ''}${candidates.length ? `<form id="importForm"><div class="import-list">${candidates.map((item, index) => { const exists = storedItems.some(saved => saved.name.toLowerCase() === item.name.toLowerCase()); return `<div class="import-row"><label class="import-select"><input type="checkbox" name="select" value="${index}" ${exists ? 'disabled' : 'checked'} aria-label="${esc(item.name)} 선택" />${brand(item, 'small')}<span><strong>${esc(item.name)}</strong><small>${exists ? '이미 등록됨' : `${item.receivedDate} 영수증 · 결제일 추정`}</small></span></label><label class="form-field"><span>금액 (원)</span><input name="amount-${index}" type="number" min="1" max="999999999" step="1" value="${item.amount ?? ''}" placeholder="직접 확인" ${exists ? 'disabled' : ''}/></label><label class="form-field"><span>주기</span><select name="cycle-${index}" ${exists ? 'disabled' : ''}><option value="monthly" ${item.cycle === 'monthly' ? 'selected' : ''}>매월</option><option value="yearly" ${item.cycle === 'yearly' ? 'selected' : ''}>매년</option></select></label><label class="form-field"><span>다음 결제일</span><input name="date-${index}" type="date" min="2000-01-01" max="2200-12-31" value="${item.nextDate}" ${exists ? 'disabled' : ''}/></label></div>`; }).join('')}</div><div class="import-footer"><span>이미 등록한 서비스는 중복 추가하지 않아요.</span><button type="submit" class="button button-primary">선택한 구독 추가</button></div></form>` : `<div class="import-empty">${icon('mail')}<h3>${scanning ? '영수증을 살펴보고 있어요' : '아직 발견한 구독이 없어요'}</h3><p>Google 계정을 연결하거나<br>결제 안내문을 붙여넣어 보세요.</p><button class="text-link" data-action="sample-import">예시 영수증으로 체험하기 ${icon('arrow-right')}</button></div>`}</section><div class="connection-footnote"><span>${icon('shield')} 추가한 구독은 이 브라우저에만 저장돼요. 다른 기기와 동기화하지 않아요.</span>${Object.keys(account.connections).length ? '<button class="text-link" data-action="logout">연결 세션 종료</button>' : ''}</div>`;
}

// ── 2·3단계 기능(2026-11-08): 확인할 일, 상세 화면, 이용 기록 분석, 월별 기록
function tags(item) {
  const left = trialLeft(item);
  return `${left !== null && left >= 0 ? '<em class="tag">체험 중</em>' : ''}${lastRaise(item) ? '<em class="tag tag-warn">요금 인상</em>' : ''}`;
}
function alerts() {
  const active = items.filter(item => item.status === 'active'), list = [];
  for (const item of active) { const left = trialLeft(item); if (left !== null && left >= 0 && left <= 7) list.push({ tone: 'warn', item, title: `${item.name} 무료 체험 종료`, text: `${dayLabel(fromKey(item.trialEnd))} · ${left === 0 ? '오늘 종료' : `${left}일 남음`}` }); }
  for (const item of active) { const raise = lastRaise(item); if (raise) list.push({ tone: 'warn', item, title: `${item.name} 요금 인상`, text: `월 환산 ${money(raise.diff)} 증가 · ${dayLabel(raise.date)} 변경` }); }
  const total = summarize(items).monthlyTotal;
  if (total > budget) list.push({ tone: 'warn', action: 'budget', title: '월 구독 예산 초과', text: `${money(total - budget)} 초과 · 예산 ${money(budget)}` });
  return list;
}
function alertRow(alert) {
  const target = alert.action ? `data-action="${alert.action}"` : `data-action="detail" data-id="${esc(alert.item.id)}"`;
  return `<button type="button" class="alert-row tone-${alert.tone}" ${target}>${alert.item ? brand(alert.item, 'small') : `<span class="alert-icon">${icon(alert.action === 'budget' ? 'wallet' : 'check')}</span>`}<span><strong>${esc(alert.title)}</strong><small>${esc(alert.text)}</small></span>${icon('chevron-right')}</button>`;
}
function detail(item) {
  if (!item) return;
  const active = item.status === 'active', next = nextOccurrence(item).date, monthly = monthlyEquivalent(item), left = trialLeft(item);
  const meta = [item.plan, item.category, item.cycle === 'yearly' ? '매년 결제' : '매달 결제', usageLabel[item.usage] || '', active ? '' : '해지 표시됨'].filter(Boolean).join(' · ');
  const trial = left === null ? '' : `<div class="notice-box detail-notice">${left >= 0 ? `무료 체험이 ${left === 0 ? '오늘' : `${left}일 뒤(${dayLabel(fromKey(item.trialEnd))})`} 끝나요.` : `무료 체험이 ${dayLabel(fromKey(item.trialEnd))}에 끝났어요.`}</div>`;
  utilityOpen(`${brand(item, 'small')}<span>${esc(item.name)}</span>`, `<div class="detail-meta"><p class="dialog-intro">${esc(meta)}</p><button type="button" class="button detail-edit" data-action="edit" data-id="${esc(item.id)}">${icon('edit')} 수정</button></div>
    <div class="detail-grid"><div><span>결제 금액</span><strong>${money(item.amount)}</strong><small>${item.cycle === 'yearly' ? '1년마다' : '매달'}</small></div><div><span>다음 결제일</span><strong>${active ? dayLabel(next) : '-'}</strong><small>${active ? due(next) : '결제 중단'}</small></div><div><span>월 환산</span><strong>${money(monthly)}</strong><small>1년 ${money(monthly * 12)}</small></div><div><span>${item.shared ? `${item.shared}명이 함께 써요` : '혼자 써요'}</span><strong>${money(perPerson(item))}</strong><small>1인 월 부담</small></div></div>${trial}${active ? cancelSection(item) : '<p class="cancel-note">모아에 해지로 표시된 구독이에요.</p>'}
    ${active ? '' : `<div class="dialog-actions"><button type="button" class="text-link" data-action="toggle" data-id="${esc(item.id)}">이용 중으로 바꾸기</button></div>`}`);
}
function readHistory() {
  try { const raw = JSON.parse(localStorage.getItem(HISTORY) || '{}'); return Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? raw : {}).filter(([key, value]) => /^\d{4}-\d{2}$/.test(key) && Number.isFinite(value) && value >= 0)); } catch { return {}; }
}
function demoHistory() { const now = today(), values = [52280, 52280, 60270, 60270, 62270]; return Object.fromEntries(values.map((value, index) => [monthKey(new Date(now.getFullYear(), now.getMonth() - 5 + index, 1)), value])); }
function monthHistory() { return { ...(demo ? demoHistory() : spendHistory), [monthKey(today())]: summarize(items).monthlyTotal }; }
function recordHistory() {
  if (demo || storageError) return;
  const key = monthKey(today()), total = summarize(items).monthlyTotal; if (spendHistory[key] === total) return;
  spendHistory = Object.fromEntries(Object.entries({ ...spendHistory, [key]: total }).sort().slice(-24));
  try { localStorage.setItem(HISTORY, JSON.stringify(spendHistory)); } catch { /* 기록 저장 실패는 화면에 영향 없음 */ }
}

function render() {
  renderedDay = dateKey(today());
  recordHistory();
  $('#breadcrumbTitle').textContent = names[currentView]; document.title = `${names[currentView]} · moa`;
  $('.profile-avatar').textContent = Array.from(account.connections.google?.name || account.connections.kakao?.name || 'M')[0];
  $('#modeButton').innerHTML = `<span class="status-dot"></span>${demo ? '예시 데이터' : '내 구독'}`;
  $('#modeButton').setAttribute('aria-label', demo ? '내 구독으로 전환' : '예시 데이터로 전환'); $('#navCount').textContent = summarize(items).activeCount;
  document.querySelectorAll('.nav-item').forEach(link => { const active = link.dataset.view === currentView; link.classList.toggle('is-active', active); active ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current'); });
  view.innerHTML = (storageError ? `<div class="error-banner">${esc(storageError)}</div>` : '') + ({ dashboard, subscriptions, calendar, insights, connections })[currentView]();
  if (currentView === 'subscriptions') updateRows();
}
function setView(name) { if (currentView === name) render(); else location.hash = name; }
window.addEventListener('hashchange', () => { currentView = names[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard'; render(); window.scrollTo(0, 0); view.focus({ preventScroll: true }); });
function openDialog(item) {
  utility.close(); form.reset(); editingId = item?.id || null; $('#dialogTitle').textContent = item ? '구독 수정' : '새로운 구독 추가';
  $('#deleteSubscription').hidden = !item; $('#formError').textContent = '';
  for (const key of ['name', 'plan', 'category', 'amount', 'cycle', 'nextDate']) form.elements[key].value = item?.[key] || ({ category: '엔터테인먼트', cycle: 'monthly', nextDate: offsetDate(1) })[key] || '';
  form.elements.shared.value = item?.shared || ''; form.elements.usage.value = item?.usage || ''; form.elements.trialEnd.value = item?.trialEnd || '';
  $('#servicePresets').innerHTML = item ? `<button type="button" class="status-control" data-action="toggle" data-id="${esc(item.id)}"><i class="status-dot"></i>${item.status === 'active' ? '이용 중 · 해지 상태로 변경' : '해지 표시 · 이용 중으로 변경'}</button>` : services.slice(0, 4).map(service => `<button type="button" data-action="preset" data-name="${esc(service.name)}">${brand(service, 'tiny')} ${esc(service.name.replace(' 프리미엄', ''))}</button>`).join('');
  dialog.showModal(); form.elements.name.focus();
}
function utilityOpen(title, content) { $('#utilityContent').innerHTML = `<div class="dialog-top"><h2 id="utilityTitle">${title}</h2><button type="button" class="icon-button" data-close aria-label="닫기">${icon('x')}</button></div>${content}`; if (!utility.open) utility.showModal(); }
function settings() { utilityOpen('데이터 및 설정', `<p class="dialog-intro">구독 기록은 현재 브라우저에 저장돼요.<br>다른 기기로 옮기기 전에 백업을 내려받으세요.</p><div class="settings-list"><button data-action="export">${icon('download')} ${storageError ? '기존 저장 원본 다운로드' : '내 구독 전체 백업'} ${icon('chevron-right')}</button><button data-action="restore">${icon('upload')} 백업 파일에서 가져오기 ${icon('chevron-right')}</button><button data-action="budget">${icon('wallet')} 월 구독 예산 설정 ${icon('chevron-right')}</button><button data-action="switch-mode">${icon('grid')} ${demo ? '내 구독 공간으로 전환' : '예시 데이터 둘러보기'} ${icon('chevron-right')}</button></div><p class="form-note">전체 백업에는 내 구독·예산·월별 기록·보기 설정이 포함돼요. 예시 구독은 제외해요.<br>새 백업은 전체 복원, 예전 백업은 구독 추가로 가져와요.</p>`); }
function workspaceBackup() {
  return {version:2,exportedAt:today().toISOString(),items:storedItems,budget,history:{...spendHistory},mode:demo?'demo':'personal'};
}
function restoreWorkspace(backup) {
  if(backup.version!==2)throw new Error('전체 복원 형식이 아니에요.');
  const entries=[[STORAGE,JSON.stringify(backup.items)],['moa-budget',String(backup.budget)],[HISTORY,JSON.stringify(backup.history)],['moa-mode',backup.mode]];
  const previous=entries.map(([key])=>[key,localStorage.getItem(key)]);
  try { for(const [key,value] of entries)localStorage.setItem(key,value); }
  catch { for(const [key,value] of previous){try{value===null?localStorage.removeItem(key):localStorage.setItem(key,value);}catch{}} throw new Error('저장 공간이 부족해 복원하지 못했어요. 기존 기록을 확인해 주세요.'); }
  storedItems=backup.items;budget=backup.budget;spendHistory={...backup.history};demo=backup.mode==='demo';items=demo?demoData:storedItems;storageError='';
}
function download() {
  let data; try { data = storageError ? localStorage.getItem(STORAGE) : JSON.stringify(workspaceBackup(), null, 2); } catch { notify('브라우저 저장 공간을 읽을 수 없어요.'); return; }
  if (data === null) { notify('내려받을 기록이 없어요.'); return; }
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' })), link = document.createElement('a');
  link.href = url; link.download = `moa-${demo ? 'demo-' : ''}${dateKey(today())}.json`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function fetchSession() {
  try { const response = await fetch('/api/session', { cache: 'no-store' }); if (!response.ok) throw new Error(); const result = await response.json(); if (!result.connections || !result.configured) throw new Error(); account = result; serverAvailable = true; } catch { serverAvailable = false; }
  if (currentView === 'connections') render();
}
function authorize(provider, gmail = false) {
  if (!serverAvailable || !account.configured[provider]) { utilityOpen('계정 연결 준비 중', `<p class="dialog-intro">이 미리보기에는 ${provider === 'google' ? 'Google' : '카카오'} 연결 정보가 아직 설정되지 않았어요. 설정하면 실제 계정으로 연결할 수 있어요.</p><div class="notice-box">지금은 예시 영수증으로 가져오기를 체험하거나, 결제 안내문을 직접 붙여넣을 수 있어요.</div><button class="button button-primary full-width" data-action="sample-import">예시 영수증으로 체험하기</button>`); return; }
  location.assign(`/auth/${provider}${gmail ? '?gmail=1' : ''}`);
}
async function scan() {
  if (scanning) return;
  if (!account.connections.google?.canScan || account.connections.google.expires < Date.now()) return authorize('google', true);
  scanning = true; scanMessage = ''; render();
  try {
    const response = await fetch('/api/gmail/scan', { method: 'POST' }), result = await response.json(); if (!response.ok) throw new Error(result.error || '영수증을 불러오지 못했어요.');
    candidates = result.candidates.map(item => ({ ...item, nextDate: nextOccurrence(item).key }));
    scanMessage = `최근 90일 검색 결과 ${result.scanned}건에서 구독 후보 ${candidates.length}개를 찾았어요.${result.limited ? ' 검색 결과 중 최신 100건을 확인했어요.' : ''}${result.failed ? ` ${result.failed}건은 읽지 못했어요. 잠시 후 다시 시도해 주세요.` : ''} 금액·주기·날짜는 직접 확인해 주세요.`;
  } catch (error) { scanMessage = error.message; } finally { scanning = false; if (currentView === 'connections') render(); }
}
function paste() { utilityOpen('결제 안내문 붙여넣기', `<p class="dialog-intro">카카오톡 결제 알림이나 이메일 영수증 내용을 붙여넣으세요. 인식은 브라우저 안에서만 진행돼요.</p><form id="pasteForm"><label class="form-field"><span>결제 안내 내용</span><textarea name="receipt" maxlength="200000" rows="7" required placeholder="예: Netflix 결제 완료. 결제 금액 13,500원. 월간 멤버십"></textarea></label><label class="form-field receipt-date"><span>안내문을 받은 날짜</span><input name="received" type="date" value="${dateKey(today())}" min="2000-01-01" max="${dateKey(today())}" required /></label><p class="form-note">넷플릭스, 유튜브, 멜론, 쿠팡, 배민, 디즈니+, 웨이브, Notion, ChatGPT, iCloud, Adobe, 티빙을 알아볼 수 있어요. 금액이 여러 개거나 외화이면 직접 확인이 필요해요.</p><p id="pasteError" class="form-error" role="alert"></p><button class="button button-primary full-width" type="submit">구독 정보 찾기</button></form>`); }

document.addEventListener('click', async event => {
  if (event.target.closest('[data-close]')) { event.target.closest('dialog').close(); return; }
  const button = event.target.closest('[data-action]'); if (!button) return; const action = button.dataset.action;
  if (action.startsWith('view-')) { setView(action.slice(5)); return; }
  if (action === 'add') openDialog();
  if (action === 'edit') openDialog(items.find(item => item.id === button.dataset.id));
  if (action === 'preset') { const service = services.find(item => item.name === button.dataset.name); form.elements.name.value = service.name; form.elements.category.value = service.category; form.elements.amount.focus(); }
  if (action === 'toggle') {
    const item = items.find(item => item.id === button.dataset.id); if (!item) return;
    if (item.status === 'active' && !confirm(`${item.name} 해지를 마쳤나요? 모아에 해지로 기록할게요. 실제 해지는 해당 서비스에서 완료돼야 해요.`)) return;
    if (save(items.map(entry => entry.id === item.id ? { ...entry, status: entry.status === 'active' ? 'canceled' : 'active' } : entry))) { dialog.close(); utility.close(); render(); notify('이용 상태를 변경했어요.'); }
  }
  if (action === 'filter') { filter = button.dataset.filter; render(); }
  if (action === 'detail') detail(items.find(item => item.id === button.dataset.id));
  if (action === 'switch-mode') { utility.close(); switchMode(); }
  if (action === 'settings') settings();
  if (action === 'budget') { utility.close(); utilityOpen('월 구독 예산', `<p class="dialog-intro">매달 구독에 쓸 금액을 정해 보세요.</p><form id="budgetForm"><label class="form-field"><span>월 예산 (원)</span><input name="budget" type="number" min="1" max="999999999" step="1" value="${budget}" required /></label><p id="budgetError" class="form-error" role="alert"></p><button type="submit" class="button button-primary full-width">예산 저장</button></form>`); }
  if (action === 'export') download();
  if (action === 'restore') $('#backupInput').click();
  if (action === 'prev-month' || action === 'next-month') { calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + (action === 'prev-month' ? -1 : 1), 1); selectedDay = 0; render(); }
  if (action === 'this-month') { calendarMonth = new Date(today().getFullYear(), today().getMonth(), 1); selectedDay = 0; render(); }
  if (action === 'day') { selectedDay = Number(button.dataset.day); render(); }
  if (action === 'all-days') { selectedDay = 0; render(); }
  if (action === 'insight-category') { const picked = button.dataset.category; insightCategory = !picked || insightCategory === picked ? '' : picked; render(); (document.querySelector(`.donut-legend [data-category="${picked}"]`) || document.querySelector('.donut-legend button'))?.focus(); }
  if (action === 'google' || action === 'kakao') authorize(action);
  if (action === 'scan') await scan();
  if (action === 'paste') paste();
  if (action === 'sample-import') { utility.close(); candidates = ['Netflix 결제 완료. 13,500원 월간 멤버십', '티빙 결제 완료. 11,990원 월간 멤버십', '멜론 결제 완료. 12,000원 월간 멤버십'].map(text => parseReceipt(text)); scanMessage = '예시 영수증 3건이에요. 실제 계정이나 결제 내역이 아니에요. 추가하면 내 구독 공간에 예시 항목이 저장돼요.'; setView('connections'); }
  if (action === 'logout') {
    try { const response = await fetch('/api/logout', { method: 'POST' }); if (!response.ok) throw new Error(); account.connections = {}; candidates = []; scanMessage = ''; render(); notify('연결 세션을 종료했어요. 저장한 구독은 그대로 남아요.'); } catch { notify('연결 세션을 종료하지 못했어요. 다시 시도해 주세요.'); }
  }
  if (action === 'privacy') utilityOpen('개인정보 안내', `<div class="privacy-copy"><h3>구독 기록은 내 브라우저에</h3><p>서비스 이름, 요금, 결제일은 이 기기의 브라우저에 저장돼요. 브라우저 데이터를 지우면 기록도 사라지므로 데이터 및 설정에서 백업해 주세요.</p><h3>계정 연결과 영수증 검색</h3><p>계정 이름과 인증 토큰은 연결 세션 동안 서버 메모리에만 머물고, 1시간 뒤 만료돼요. Gmail 읽기 권한은 영수증을 찾을 때 따로 받아요. 최근 90일 검색 결과 중 최대 100건을 확인하고, 이메일 본문은 저장하지 않아요.</p><h3>연결 관리</h3><p>구독 불러오기 화면에서 세션을 종료할 수 있어요. 앱에 허용한 권한 자체는 Google 또는 카카오 계정 설정에서 철회할 수 있어요. 결제 안내문 붙여넣기는 기기 안에서만 처리해요.</p></div>`);
});
view.addEventListener('input', event => { if (event.target.id === 'searchInput') { query = event.target.value; updateRows(); } });
view.addEventListener('change', event => { if (event.target.id === 'sortSelect') { sort = event.target.value; updateRows(); } });
form.addEventListener('submit', event => {
  event.preventDefault(); if (!form.reportValidity()) return; const previous = items.find(item => item.id === editingId);
  const amount = Number(form.elements.amount.value), cycle = form.elements.cycle.value, priceHistory = previous ? [...(previous.priceHistory || []), ...(previous.amount !== amount || previous.cycle !== cycle ? [{ amount: previous.amount, cycle: previous.cycle, date: dateKey(today()) }] : [])] : [];
  const item = { id: previous?.id || crypto.randomUUID(), name: form.elements.name.value.trim(), plan: form.elements.plan.value.trim(), category: form.elements.category.value, amount, cycle: form.elements.cycle.value, nextDate: form.elements.nextDate.value, status: previous?.status || 'active', ...cleanExtras({ usageStats: previous?.usageStats, usage: form.elements.usage.value, shared: Number(form.elements.shared.value), trialEnd: form.elements.trialEnd.value, priceHistory }) };
  if (!validItem(item)) { $('#formError').textContent = '이름, 금액과 결제일을 다시 확인해 주세요.'; return; }
  const next = previous ? items.map(entry => entry.id === previous.id ? item : entry) : [...(demo ? storedItems : items), item];
  if (!save(next, !previous)) { $('#formError').textContent = '입력한 내용은 아직 저장되지 않았어요. 저장 공간을 확인해 주세요.'; return; }
  dialog.close(); render(); notify(`${item.name} 구독을 저장했어요.`);
});
$('#deleteSubscription').addEventListener('click', () => { const item = items.find(item => item.id === editingId); if (!item || !confirm(`${item.name}을(를) 삭제할까요?`)) return; if (save(items.filter(entry => entry.id !== item.id))) { dialog.close(); render(); notify('구독을 삭제했어요.'); } });
document.addEventListener('submit', event => {
  if (event.target.id === 'budgetForm') {
    event.preventDefault(); const value = Number(event.target.elements.budget.value); if (!Number.isInteger(value) || value < 1 || value > 999999999) return;
    try { localStorage.setItem('moa-budget', value); budget = value; utility.close(); render(); notify('월 예산을 저장했어요.'); } catch { $('#budgetError').textContent = '예산을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.'; }
  }
  if (event.target.id === 'pasteForm') {
    event.preventDefault(); const candidate = parseReceipt(event.target.elements.receipt.value, event.target.elements.received.value);
    if (!candidate) { $('#pasteError').textContent = '인식 가능한 결제 내역이 없어요. 서비스명과 결제 완료 문구를 확인하거나 직접 구독을 추가해 주세요.'; return; }
    candidates = [{ ...candidate, nextDate: nextOccurrence(candidate).key }]; scanMessage = '안내문에서 구독 후보를 찾았어요. 결제 주기와 다음 결제일은 추정값이므로 확인해 주세요.'; utility.close(); setView('connections');
  }
  if (event.target.id === 'importForm') {
    event.preventDefault(); const importForm = event.target, checked = [...importForm.querySelectorAll('input[name="select"]:checked:not(:disabled)')];
    if (!checked.length) { notify('추가할 구독을 선택해 주세요.'); return; }
    const picked = checked.map(input => { const index = Number(input.value), { name, category } = candidates[index]; return { id: crypto.randomUUID(), name, category, plan: '', status: 'active', amount: Number(importForm.elements[`amount-${index}`].value), cycle: importForm.elements[`cycle-${index}`].value, nextDate: importForm.elements[`date-${index}`].value }; });
    if (!picked.every(validItem)) { notify('선택한 구독의 원화 금액과 다음 결제일을 확인해 주세요.'); return; }
    const newItems = picked.filter(item => !storedItems.some(saved => saved.name.toLowerCase() === item.name.toLowerCase()));
    if (save([...storedItems, ...newItems], true)) { candidates = []; scanMessage = ''; setView('subscriptions'); notify(`${newItems.length}개 구독을 추가했어요.`); }
  }
});
$('#backupInput').addEventListener('change', async event => {
  const file = event.target.files[0]; event.target.value = ''; if (!file) return;
  try {
    if (file.size > 2000000) throw new Error('2MB 이하의 모아 백업 파일을 선택해 주세요.');
    const backup = readWorkspaceBackup(await file.text());
    if(backup.version===2){
      if(!confirm('내 구독 '+backup.items.length+'개와 예산·월별 기록·보기 설정을 백업 내용으로 전체 복원할까요? 현재 내 기록을 바꿔요.'))return;
      restoreWorkspace(backup);utility.close();render();notify('내 구독과 설정을 전체 복원했어요.');
    }else{
      const additions=backup.items.filter(item=>!storedItems.some(saved=>saved.id===item.id||saved.name.toLowerCase()===item.name.toLowerCase()));
      if(!confirm('예전 백업이에요. 기존 기록을 유지하고 '+additions.length+'개 구독을 추가할까요?'))return;
      if(save([...storedItems,...additions],true)){utility.close();render();notify(additions.length+'개 구독을 가져왔어요.');}
    }
  } catch (error) { notify(error instanceof SyntaxError ? '읽을 수 없는 JSON 파일이에요.' : error.message); }
});
window.addEventListener('storage', event => { if (event.key !== STORAGE) return; try { storedItems = event.newValue === null ? [] : readBackup(event.newValue); if (!demo) { items = storedItems; render(); notify('다른 창에서 변경한 기록을 반영했어요.'); } } catch { notify('다른 창의 기록을 읽지 못했어요. 지금 기록은 그대로 둘게요.'); } });
function refreshDate() {
  const now = today(), key = dateKey(now);
  if (key === renderedDay) return;
  const previous = fromKey(renderedDay);
  if (calendarMonth.getFullYear() === previous.getFullYear() && calendarMonth.getMonth() === previous.getMonth()) {
    calendarMonth = new Date(now.getFullYear(), now.getMonth(), 1); selectedDay = 0;
  }
  render();
}
window.addEventListener('focus', refreshDate);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshDate(); });
setInterval(() => { if (!document.hidden) refreshDate(); }, 60000);
render(); fetchSession();
const params = new URLSearchParams(location.search);
if (params.has('error') || params.has('connected')) {
  const messages = { configuration: '계정 연결 설정이 필요해요. 프로젝트 README의 설정 안내를 확인해 주세요.', state: '연결 요청이 만료되었어요. 다시 연결해 주세요.', denied: '계정 연결이 취소되었어요.', provider: '계정 연결을 완료하지 못했어요. 앱 설정을 확인하고 다시 시도해 주세요.' };
  notify(params.has('connected') ? '계정 연결을 완료했어요.' : messages[params.get('error')] || '연결하지 못했어요. 다시 시도해 주세요.'); history.replaceState(null, '', `${location.pathname}${location.hash}`);
}
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
