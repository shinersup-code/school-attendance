/* 공통 유틸리티 */
window.U = (function () {
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function parse(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  function iso(dt) {
    const p = n => String(n).padStart(2, '0');
    return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
  }
  function today() { return iso(new Date()); }
  function holidayName(dt) {
    const k = iso(dt);
    return (window.HOLIDAYS && window.HOLIDAYS[k]) || (window.DISCRETIONARY_HOLIDAYS && window.DISCRETIONARY_HOLIDAYS[k]) || '';
  }
  function isSchoolDay(dt) {
    const w = dt.getDay();
    return w !== 0 && w !== 6 && !holidayName(dt);
  }
  /* 시작~종료(포함) 사이 수업일(토·일·공휴일 제외) 수 */
  function schoolDays(a, b) {
    const s = parse(a), e = parse(b);
    if (!s || !e || e < s) return 0;
    let n = 0;
    for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) if (isSchoolDay(d)) n++;
    return n;
  }
  /* a 다음날부터 b까지(포함) 수업일 수 */
  function schoolDaysAfter(a, b) {
    const s = parse(a), e = parse(b);
    if (!s || !e || e <= s) return 0;
    const n = new Date(s); n.setDate(n.getDate() + 1);
    return schoolDays(iso(n), b);
  }
  function calDiff(a, b) {
    const s = parse(a), e = parse(b);
    if (!s || !e) return null;
    return Math.round((e - s) / 86400000);
  }
  /* 기간 안에 포함된 공휴일 목록 */
  function holidaysIn(a, b) {
    const s = parse(a), e = parse(b), out = [];
    if (!s || !e || e < s) return out;
    for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
      const h = holidayName(d);
      if (h) out.push(`${d.getMonth() + 1}/${d.getDate()} ${h}`);
    }
    return out;
  }
  function parts(isoStr) {
    const d = parse(isoStr);
    if (!d) return null;
    return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), w: DOW[d.getDay()] };
  }
  const p2 = n => String(n).padStart(2, '0');
  /* 2026년 06월 01일 */
  function ymd(isoStr, pad = true) {
    const p = parts(isoStr);
    if (!p) return '20&nbsp;&nbsp;&nbsp;년&nbsp;&nbsp;&nbsp;&nbsp;월&nbsp;&nbsp;&nbsp;&nbsp;일';
    return `${p.y}년 ${pad ? p2(p.m) : p.m}월 ${pad ? p2(p.d) : p.d}일`;
  }
  function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }
  function fmtDays(n) {
    if (n === '' || n == null || isNaN(n)) return '';
    const v = Number(n);
    return Number.isInteger(v) ? String(v) : String(v);
  }
  /* 이름 글자 사이 띄우기: 홍길동 → 홍 길 동 */
  function spaced(name) {
    const s = String(name || '').trim();
    return /^[가-힣]{2,4}$/.test(s) ? s.split('').join(' ') : s;
  }
  return { esc, parse, iso, today, schoolDays, schoolDaysAfter, calDiff, holidaysIn, parts, ymd, nl2br, fmtDays, spaced, DOW, p2 };
})();
