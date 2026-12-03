// 자동 생성 파일입니다. 직접 고치지 말고 logic.mjs를 고친 뒤 build-logic-js.mjs를 실행하세요.
(function () {
'use strict';
const localDate = (key) => {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
};

const dateKey = (date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');

const categories = ['엔터테인먼트', '음악', '쇼핑', '음식', '생산성', '기타'];

function validItem(item) {
  return Boolean(item && typeof item.id === 'string' && item.id.length > 0 && item.id.length <= 100
    && typeof item.name === 'string' && item.name.trim() && item.name.length <= 40
    && typeof item.plan === 'string' && item.plan.length <= 40 && categories.includes(item.category)
    && Number.isInteger(item.amount) && item.amount > 0 && item.amount <= 999999999
    && ['monthly', 'yearly'].includes(item.cycle) && ['active', 'canceled'].includes(item.status)
    && typeof item.nextDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.nextDate)
    && Number(item.nextDate.slice(0, 4)) >= 2000 && Number(item.nextDate.slice(0, 4)) <= 2200
    && dateKey(localDate(item.nextDate)) === item.nextDate);
}

function readBackup(text) {
  const parsed = JSON.parse(text);
  const list = Array.isArray(parsed) ? parsed : [1, 2].includes(parsed?.version) ? parsed.items : null;
  if (!Array.isArray(list) || list.length > 2000 || !list.every(validItem)
    || new Set(list.map(item => item.id)).size !== list.length) throw new Error('올바른 모아 백업 파일이 아니에요.');
  return list.map(({ id, name, plan, category, amount, cycle, nextDate, status, ...rest }) => ({ id, name, plan, category, amount, cycle, nextDate, status, ...cleanExtras(rest) }));
}

const services = [
  { name: '넷플릭스', match: /netflix|넷플릭스/i, category: '엔터테인먼트' },
  { name: '유튜브 프리미엄', match: /youtube\s*(premium)?|유튜브/i, category: '엔터테인먼트' },
  { name: '멜론', match: /melon|멜론/i, category: '음악' },
  { name: '쿠팡 와우', match: /coupang|쿠팡/i, category: '쇼핑' },
  { name: '배민클럽', match: /배민클럽|배달의민족/i, category: '음식' },
  { name: '디즈니+', match: /disney|디즈니/i, category: '엔터테인먼트' },
  { name: '웨이브', match: /wavve|웨이브/i, category: '엔터테인먼트' },
  { name: 'Notion', match: /\bnotion\b|노션/i, category: '생산성' },
  { name: 'ChatGPT', match: /chatgpt|openai/i, category: '생산성' },
  { name: 'Apple iCloud+', match: /icloud/i, category: '생산성' },
  { name: 'Adobe', match: /adobe|어도비/i, category: '생산성' },
  { name: '티빙', match: /tving|티빙/i, category: '엔터테인먼트' },
];

// ponytail: 인식 가능한 서비스와 원화만 추출합니다. 더 많은 양식은 실제 영수증 예제로 확장하세요.
function parseReceipt(text, receivedDate = dateKey(new Date())) {
  if (typeof text !== 'string' || text.length > 200000 || !/^\d{4}-\d{2}-\d{2}$/.test(receivedDate)
    || dateKey(localDate(receivedDate)) !== receivedDate) return null;
  if (!/영수증|결제\s*(완료|금액|내역)|정기\s*결제|receipt|payment\s*(received|successful|receipt)|charged|invoice/i.test(text)
    || /결제\s*실패|승인\s*취소|환불\s*완료|payment\s*(failed|declined)|refund(ed)?|subscription\s*cancell?ed/i.test(text)) return null;
  const service = services.find(service => service.match.test(text));
  if (!service) return null;
  const amounts = [...text.matchAll(/(?:₩|KRW)\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.00)?(?![\d.,])|(?<![\d.,])(\d{1,3}(?:,\d{3})+|\d+)(?:\.00)?\s*(?:원|KRW)/gi)]
    .map(match => Number((match[1] || match[2]).replaceAll(',', ''))).filter(amount => Number.isInteger(amount) && amount > 0 && amount <= 999999999);
  const unique = [...new Set(amounts)];
  const yearly = /연간|연\s*결제|annual|yearly|per year/i.test(text);
  const date = localDate(receivedDate);
  const next = clampedDate(date.getFullYear() + (yearly ? 1 : 0), date.getMonth() + (yearly ? 0 : 1), date.getDate());
  return { name: service.name, category: service.category, plan: '', amount: unique.length === 1 && !/[$€¥]|\b(?:USD|EUR|JPY)\b/i.test(text) ? unique[0] : null,
    cycle: yearly ? 'yearly' : 'monthly', nextDate: dateKey(next), status: 'active', receivedDate };
}

const clampedDate = (year, month, day) => new Date(year, month, Math.min(day, new Date(year, month + 1, 0).getDate()), 12);

function monthlyEquivalent(item) {
  return item.cycle === 'yearly' ? item.amount / 12 : item.amount;
}

function nextOccurrence(item, from = new Date()) {
  const start = localDate(item.nextDate);
  const target = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  let date;

  if (item.cycle === 'yearly') {
    let year = Math.max(start.getFullYear(), target.getFullYear());
    date = clampedDate(year, start.getMonth(), start.getDate());
    if (date < start || date < target) date = clampedDate(++year, start.getMonth(), start.getDate());
  } else {
    let month = Math.max(0, (target.getFullYear() - start.getFullYear()) * 12 + target.getMonth() - start.getMonth());
    date = clampedDate(start.getFullYear(), start.getMonth() + month, start.getDate());
    if (date < start || date < target) date = clampedDate(start.getFullYear(), start.getMonth() + ++month, start.getDate());
  }

  return { date, key: dateKey(date) };
}

function paymentsInMonth(items, year, month) {
  const first = new Date(year, month - 1, 1, 12);
  return items
    .filter((item) => item.status === 'active')
    .map((item) => ({ item, ...nextOccurrence(item, first) }))
    .filter(({ date }) => date.getFullYear() === year && date.getMonth() === month - 1)
    .sort((a, b) => a.date - b.date || a.item.name.localeCompare(b.item.name));
}

function summarize(items) {
  const active = items.filter((item) => item.status === 'active');
  const monthlyTotal = active.reduce((sum, item) => sum + monthlyEquivalent(item), 0);
  return {
    activeCount: active.length,
    monthlyTotal,
    yearlyTotal: monthlyTotal * 12,
    canceledSavings: items.filter((item) => item.status === 'canceled').reduce((sum, item) => sum + monthlyEquivalent(item), 0),
  };
}

// ── 선택 항목(2026-11-08): 사용 빈도, 공유 인원, 무료 체험 종료일, 가격 변경 기록
const usageLevels = ['often', 'sometimes', 'rarely'];
const isDateKey = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && dateKey(localDate(value)) === value;
function cleanExtras(source = {}) {
  const extras = {};
  const u = source.usageStats;
  if (u && ['netflix','youtube','text'].includes(u.kind) && Number.isInteger(u.count) && u.count >= 0 && u.count <= 1000000 && Number.isInteger(u.days) && u.days >= 0 && u.days <= 30 && u.days <= u.count && isDateKey(u.start) && isDateKey(u.end) && u.start <= u.end) extras.usageStats = { kind:u.kind, count:u.count, days:u.days, start:u.start, end:u.end };
  if (usageLevels.includes(source.usage)) extras.usage = source.usage;
  if (Number.isInteger(source.shared) && source.shared >= 2 && source.shared <= 20) extras.shared = source.shared;
  if (isDateKey(source.trialEnd)) extras.trialEnd = source.trialEnd;
  if (Array.isArray(source.priceHistory)) {
    const history = source.priceHistory.filter(entry => entry && Number.isInteger(entry.amount) && entry.amount > 0 && entry.amount <= 999999999 && isDateKey(entry.date)).slice(-20).map(({ amount, date, cycle }) => (['monthly', 'yearly'].includes(cycle) ? { amount, date, cycle } : { amount, date }));
    if (history.length) extras.priceHistory = history;
  }
  return extras;
}
const monthKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
// 원본 기록은 저장하지 않고 최근 30일 집계만 남깁니다.
function analyzeUsage(text, kind, now = new Date()) {
  if (typeof text !== 'string' || text.length > 10000000) throw new Error('10MB 이하의 기록을 사용해 주세요.');
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const start = new Date(end); start.setDate(start.getDate() - 29);
  const dates = [];
  const add = raw => {
    let key = String(raw).trim(), m;
    if ((m = key.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/))) key = String(m[3].length === 2 ? 2000 + Number(m[3]) : m[3]) + '-' + m[1].padStart(2,'0') + '-' + m[2].padStart(2,'0');
    else if ((m = key.match(/^(\d{4})[.년\/-]\s*(\d{1,2})[.월\/-]\s*(\d{1,2})/))) key = m[1] + '-' + m[2].padStart(2,'0') + '-' + m[3].padStart(2,'0');
    else return;
    if (isDateKey(key)) { const d = localDate(key); if (d >= start && d <= end) dates.push(key); }
  };
  if (kind === 'netflix') {
    // RFC4180 방식: 따옴표 안의 쉼표와 줄바꿈을 보존합니다.
    const rows=[]; let row=[], cell='', quoted=false;
    for(let i=0;i<text.length;i++){ const c=text[i]; if(c==='"'){ if(quoted && text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted; }else if(c===',' && !quoted){row.push(cell);cell='';}else if(c==='\n' && !quoted){row.push(cell.replace(/\r$/,''));rows.push(row);row=[];cell='';}else cell+=c; }
    if(quoted) throw new Error('CSV 따옴표 형식을 확인해 주세요.');
    row.push(cell.replace(/\r$/,'')); if(row.some(Boolean))rows.push(row);
    const header=rows.shift() || []; const col=header.findIndex(v=>/^(date|날짜|시청 날짜)$/i.test(v.replace(/^\uFEFF/,'').trim()));
    if(col<0 || !header.some(v=>/^(title|제목)$/i.test(v.replace(/^\uFEFF/,'').trim())))throw new Error('Title, Date 열이 있는 시청 기록 CSV를 사용해 주세요.');
    rows.forEach(r=>add(r[col] || ''));
  } else if(kind === 'youtube') {
    let rows; try { rows=JSON.parse(text); } catch { throw new Error('유튜브 시청 기록 JSON을 사용해 주세요.'); }
    if(!Array.isArray(rows) || !rows.some(r=>r && typeof r.time==='string' && typeof r.titleUrl==='string' && /^https:\/\/(www\.)?youtube\.com\/watch\?/.test(r.titleUrl)))throw new Error('유튜브 시청 기록 형식이 아니에요.');
    rows.forEach(r=>{ if(r && /^https:\/\/(www\.)?youtube\.com\/watch\?/.test(r.titleUrl || '') && !r.details?.some(d=>/ad|광고/i.test(d.name || ''))) { const d=new Date(r.time); if(Number.isFinite(+d))add(dateKey(d)); } });
  } else if(kind === 'text') {
    const matches=text.match(/\d{4}[.년\/-]\s*\d{1,2}[.월\/-]\s*\d{1,2}/g) || [];
    if(!matches.length) throw new Error('2026-11-08처럼 연도가 있는 날짜를 포함해 주세요.');
    matches.forEach(add);
  } else throw new Error('지원하지 않는 기록 형식이에요.');
  return { kind, count: kind === 'text' ? new Set(dates).size : dates.length, days: new Set(dates).size, start: dateKey(start), end: dateKey(end) };
}

// v1/배열 백업은 항목 추가, v2는 설정과 월별 기록을 포함한 전체 복원입니다.
function readWorkspaceBackup(text) {
  const raw = JSON.parse(text), items = readBackup(text);
  if (raw?.version !== 2) return { version:1, items };
  if (!Number.isInteger(raw.budget) || raw.budget < 1 || raw.budget > 999999999 || !['personal','demo'].includes(raw.mode)
      || !raw.history || typeof raw.history !== 'object' || Array.isArray(raw.history)) throw new Error('백업의 예산·보기 모드·월별 기록을 확인해 주세요.');
  const entries=Object.entries(raw.history);
  if(entries.length>24 || entries.some(([key,value])=>!/^\d{4}-(0[1-9]|1[0-2])$/.test(key) || Number(key.slice(0,4))<2000 || Number(key.slice(0,4))>2200 || !Number.isFinite(value) || value<0 || value>1999999998000)) throw new Error('백업의 월별 기록 형식이 올바르지 않아요.');
  return {version:2,items,budget:raw.budget,mode:raw.mode,history:Object.fromEntries(entries.sort(([a],[b])=>a.localeCompare(b)))};
}
window.MoaLogic = Object.freeze({ dateKey, categories, validItem, readBackup, services, parseReceipt, monthlyEquivalent, nextOccurrence, paymentsInMonth, summarize, usageLevels, cleanExtras, monthKey, analyzeUsage, readWorkspaceBackup });
})();
