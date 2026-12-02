/* 화면 제어: 학교급·기본정보·서식 선택·미리보기·서명·인쇄 */
(function () {
  const STORE = 'school-attendance-forms-v1';
  const STORE_LIST = 'school-attendance-list-v1';
  const $ = s => document.querySelector(s);
  const { esc } = U;

  const S = {
    level: 'elementary',
    form: 'absence',
    remember: true,
    basic: { grade: '', cls: '', num: '', name: '', gender: '', address: '', phone: '', guardian: '' },
    forms: {},   // { formId: data }
    signs: {},   // { formId: { key: dataURL } }  — 저장하지 않음
    records: [], // 작성 목록 [{ id, level, formId, savedAt, basic, data }]
    editing: {}  // { formId: 목록에서 열어 수정 중인 기록 id }
  };

  /* ---------- 저장/불러오기 ---------- */
  function load() {
    try {
      const raw = localStorage.getItem(STORE);
      if (!raw) return;
      const o = JSON.parse(raw);
      Object.assign(S.basic, o.basic || {});
      S.forms = o.forms || {};
      S.level = o.level || S.level;
      S.form = o.form || S.form;
      S.remember = o.remember !== false;
      S.editing = o.editing || {};
      const list = JSON.parse(localStorage.getItem(STORE_LIST) || '[]');
      S.records = Array.isArray(list) ? list : [];
    } catch (e) { /* 무시 */ }
  }
  function save() {
    try {
      if (S.remember) {
        localStorage.setItem(STORE, JSON.stringify({ level: S.level, form: S.form, remember: true, basic: S.basic, forms: S.forms, editing: S.editing }));
        localStorage.setItem(STORE_LIST, JSON.stringify(S.records));
      } else {
        localStorage.setItem(STORE, JSON.stringify({ remember: false }));
        localStorage.removeItem(STORE_LIST);
      }
    } catch (e) { /* 무시 */ }
  }

  const level = () => SCHOOL_LEVELS.find(l => l.id === S.level);
  const form = () => FORMS[S.form];
  function data() {
    const f = form();
    const cur = S.forms[f.id];
    if (!cur) S.forms[f.id] = f.defaults(ctx());
    else if (!cur.__merged) {   // 저장된 데이터에 새 항목 기본값을 한 번만 채운다
      const def = f.defaults(ctx());
      Object.keys(def).forEach(k => { if (!(k in cur)) cur[k] = def[k]; });
    }
    Object.defineProperty(S.forms[f.id], '__merged', { value: true, enumerable: false, configurable: true });
    return S.forms[f.id];
  }
  function ctx() {
    const L = level();
    if (!S.signs[S.form]) S.signs[S.form] = {};
    return {
      level: L, school: L.school, rules: L.rules, basic: S.basic, signs: S.signs[S.form], allForms: S.forms,
      records: S.records, tripUsed: tripUsed(), applyChoices: applyChoices()
    };
  }
  /* 학년도: 3월~다음해 2월 */
  function schoolYear(iso) {
    const p = U.parts(iso);
    return p ? (p.m >= 3 ? p.y : p.y - 1) : null;
  }
  /* 작성 목록의 신청서 중 같은 학생·같은 학년도 일수 합계(지금 수정 중인 기록 제외) */
  function tripUsed() {
    const cur = S.forms.fieldApply, name = (S.basic.name || '').trim();
    const year = schoolYear(cur && cur.start) || schoolYear(U.today());
    let days = 0, count = 0;
    if (!name) return { days, count };
    S.records.forEach(r => {
      if (r.formId !== 'fieldApply' || r.id === S.editing.fieldApply) return;
      if ((r.basic.name || '').trim() !== name || schoolYear(r.data.start) !== year) return;
      days += Number(r.data.days) || 0; count++;
    });
    return { days, count };
  }
  function applyChoices() {
    const out = [];
    const cur = S.forms.fieldApply;
    if (cur && cur.start && !S.editing.fieldApply) out.push({ id: '', label: `작성 중인 신청서 (${periodText(cur)})` });
    S.records.filter(r => r.formId === 'fieldApply' && (!S.basic.name || r.basic.name === S.basic.name))
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
      .forEach(r => out.push({ id: r.id, label: `${periodText(r.data)} ${r.data.place || ''}`.trim() }));
    return out;
  }
  function periodText(d) {
    const f = iso => { const p = U.parts(iso); return p ? `${p.y}.${U.p2(p.m)}.${U.p2(p.d)}` : ''; };
    if (!d.start) return '기간 미입력';
    const e = d.end && d.end !== d.start ? `~${f(d.end).slice(5)}` : '';
    return `${f(d.start)}${e}${d.days ? ` (${d.days}일)` : ''}`;
  }

  /* ---------- 학교급 탭 ---------- */
  function renderLevels() {
    $('#levelTabs').innerHTML = SCHOOL_LEVELS.map(l =>
      `<button type="button" data-level="${l.id}" class="${l.id === S.level ? 'active' : ''}" ${l.ready ? '' : 'disabled title="준비 중"'}>
        ${esc(l.label)}${l.ready ? '' : '<small>준비중</small>'}</button>`).join('');
    $('#levelTabs').querySelectorAll('button[data-level]').forEach(b => b.onclick = () => {
      S.level = b.dataset.level;
      if (!level().forms.includes(S.form)) S.form = level().forms[0];
      renderAll(); save();
    });
  }

  /* ---------- 기본정보 ---------- */
  function renderBasic() {
    const b = S.basic, L = level();
    const opt = (n, v) => `<option value="${n}" ${String(v) === String(n) ? 'selected' : ''}>${n}</option>`;
    $('#basicBody').innerHTML = `
      <div class="school-name">학교: <b>${esc(L.school.name)}</b></div>
      <div class="grid3">
        <label class="field"><span class="lbl">학년</span><select data-b="grade"><option value="">선택</option>${[1, 2, 3, 4, 5, 6].map(n => opt(n, b.grade)).join('')}</select></label>
        <label class="field"><span class="lbl">반</span><input type="number" min="1" inputmode="numeric" data-b="cls" value="${esc(b.cls)}"></label>
        <label class="field"><span class="lbl">번호</span><input type="number" min="1" inputmode="numeric" data-b="num" value="${esc(b.num)}"></label>
      </div>
      <div class="grid2">
        <label class="field"><span class="lbl">학생 성명</span><input type="text" data-b="name" value="${esc(b.name)}" autocomplete="off"></label>
        <div class="field"><span class="lbl">성별</span><div class="row">
          <label class="chk"><input type="radio" name="b_gender" data-b="gender" value="남" ${b.gender === '남' ? 'checked' : ''}> <span>남</span></label>
          <label class="chk"><input type="radio" name="b_gender" data-b="gender" value="여" ${b.gender === '여' ? 'checked' : ''}> <span>여</span></label></div></div>
      </div>
      <label class="field"><span class="lbl">주소</span><input type="text" data-b="address" value="${esc(b.address)}" placeholder="교외체험학습 서식에 들어갑니다"></label>
      <div class="grid2">
        <label class="field"><span class="lbl">전화번호</span><input type="tel" data-b="phone" value="${esc(b.phone)}" placeholder="010-0000-0000"></label>
        <label class="field"><span class="lbl">보호자(학부모) 성명</span><input type="text" data-b="guardian" value="${esc(b.guardian)}" autocomplete="off"></label>
      </div>
      <div class="row between">
        <label class="chk"><input type="checkbox" id="remember" ${S.remember ? 'checked' : ''}> <span>이 기기에 입력 내용 저장</span></label>
        <button type="button" class="btn-link danger" id="clearAll">저장된 정보 모두 지우기</button>
      </div>`;
    bindBasic($('#basicBody'));
    $('#remember').onchange = e => { S.remember = e.target.checked; save(); renderList(); };
    $('#clearAll').onclick = () => {
      if (!confirm('이 기기에 저장된 기본정보, 작성 중인 서식, 작성 목록을 모두 지울까요?')) return;
      localStorage.removeItem(STORE); localStorage.removeItem(STORE_LIST);
      Object.keys(S.basic).forEach(k => S.basic[k] = '');
      S.forms = {}; S.signs = {}; S.records = []; S.editing = {};
      renderAll();
    };
  }
  function bindBasic(root) {
    root.querySelectorAll('[data-b]').forEach(el => {
      const ev = el.tagName === 'SELECT' || el.type === 'radio' ? 'change' : 'input';
      el.addEventListener(ev, () => {
        if (el.type === 'radio' && !el.checked) return;
        S.basic[el.dataset.b] = el.value;
        // 같은 항목을 보여주는 다른 입력칸 동기화
        document.querySelectorAll(`[data-b="${el.dataset.b}"]`).forEach(o => { if (o !== el && o.type !== 'radio') o.value = el.value; });
        update(); save();
      });
    });
  }

  /* ---------- 서식 탭 ---------- */
  function renderFormTabs() {
    $('#formTabs').innerHTML = level().forms.map(id => {
      const f = FORMS[id];
      return `<button type="button" data-form="${id}" class="${id === S.form ? 'active' : ''}">
        <small>[${esc(f.no)}]</small><b>${esc(f.title)}</b><span>${esc(f.desc)}</span></button>`;
    }).join('');
    $('#formTabs').querySelectorAll('button').forEach(b => b.onclick = () => {
      S.form = b.dataset.form; renderFormTabs(); renderEditor(); update(); renderList(); save();
    });
  }

  /* ---------- 서식 입력 ---------- */
  function renderEditor() {
    const f = form(), d = data();
    $('#formTitle').textContent = `[${f.no}] ${f.title} 작성`;
    const rec = S.records.find(r => r.id === S.editing[f.id]);
    $('#editState').innerHTML = rec
      ? `<span class="tag">목록에서 불러옴</span> ${esc(recordLabel(rec))} 기록을 수정 중입니다. 저장하면 이 기록이 고쳐집니다.`
      : `<span class="tag new">새 서식</span> 저장하면 작성 목록에 새로 추가됩니다.`;
    const root = $('#formBody');
    root.innerHTML = f.editor(d, ctx());
    root.querySelectorAll('[data-k]').forEach(el => {
      const ev = el.type === 'checkbox' || el.type === 'radio' || el.type === 'date' || el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(ev, () => {
        const k = el.dataset.k;
        if (el.type === 'checkbox') d[k] = el.checked;
        else if (el.type === 'radio') { if (!el.checked) return; d[k] = el.value; }
        else d[k] = el.value;
        const again = f.onChange ? f.onChange(k, d, ctx()) : false;
        if (again) {
          const pos = window.scrollY;
          renderEditor();
          window.scrollTo(0, pos);
        }
        update(); save();
      });
    });
    bindBasic(root);
    root.querySelectorAll('[data-sign]').forEach(b => b.onclick = () => openSign(b.dataset.sign, b.textContent.replace(/서명.*$/, '').replace('✔', '').trim()));
    root.querySelectorAll('[data-unsign]').forEach(b => b.onclick = () => { delete ctx().signs[b.dataset.unsign]; renderEditor(); update(); });
    root.querySelectorAll('[data-action]').forEach(b => b.onclick = () => {
      const a = b.dataset.action;
      if (a === 'example') {
        const has = (d.plan || d.content || d.place || '').trim();
        if (has && !confirm('지금 입력한 장소와 내용이 예시로 바뀝니다. 계속할까요?')) return;
        f.example(d);
      } else if (a === 'copyApply') {
        const pick = document.getElementById('applyPick');
        const choices = applyChoices();
        const id = pick ? pick.value : (choices[0] && choices[0].id);
        const src = id ? (S.records.find(r => r.id === id) || {}).data : S.forms.fieldApply;
        if (!choices.length || !src || !src.start) { alert('먼저 교외체험학습 신청서를 작성해 주세요.'); return; }
        f.copyApply(d, ctx(), src);
      }
      renderEditor(); update(); save();
    });
  }

  /* ---------- 미리보기 / 경고 ---------- */
  function update() {
    const f = form(), d = data(), c = ctx();
    const sheet = $('#sheet');
    sheet.className = `sheet sheet-${f.id}`;
    sheet.innerHTML = f.sheet(d, c);
    fitSheet();
    scalePreview();
    const ws = f.warnings ? f.warnings(d, c) : [];
    $('#warnings').innerHTML = ws.map(([t, m]) => `<div class="w w-${t}">${esc(m)}</div>`).join('');
    renderListStatus();
    const cc = document.getElementById('charCount');
    if (cc && d.content != null) cc.textContent = `(현재 ${d.content.length}자)`;
  }
  /* 내용이 많아 A4를 넘으면 본문 글자 크기를 줄인다 */
  function fitSheet() {
    const sheet = $('#sheet');
    const grow = sheet.querySelector('td.grow');
    const inner = sheet.querySelector('.grow-inner');
    const reason = sheet.querySelector('.reason .txt');
    const A4 = Math.floor(mm(297)) - 2;
    const targets = [inner, reason].filter(Boolean);
    targets.forEach(t => { t.style.fontSize = ''; t.style.lineHeight = ''; });
    if (grow) grow.style.height = '';
    sheet.style.minHeight = '0';
    // 넘치면 본문 글자 크기를 줄인다
    let size = 11;
    while (sheet.scrollHeight > A4 && size > 7 && targets.length) {
      size -= 0.25;
      targets.forEach(t => { t.style.fontSize = size + 'pt'; t.style.lineHeight = '1.45'; });
    }
    // 남으면 본문 칸을 늘려 한 장을 채운다
    if (grow) {
      const extra = A4 - sheet.scrollHeight;
      if (extra > 0) grow.style.height = (grow.offsetHeight + extra) + 'px';
    }
    sheet.classList.toggle('overflow', sheet.scrollHeight > A4 + 2);
    sheet.style.minHeight = '';
  }
  function mm(v) { return v * 96 / 25.4; }
  function scalePreview() {
    const stage = $('#previewStage'), wrap = $('#previewScale'), sheet = $('#sheet');
    const w = stage.clientWidth - 24;
    const s = Math.min(1, w / mm(210));
    wrap.style.transform = `scale(${s})`;
    wrap.style.height = (sheet.offsetHeight * s) + 'px';
    wrap.style.width = (mm(210) * s) + 'px';
    wrap.dataset.scale = s;
  }
  window.addEventListener('resize', scalePreview);

  /* ---------- 작성 목록 ---------- */
  const clone = o => JSON.parse(JSON.stringify(o));
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const shortTitle = f => f.title.replace('교외체험학습 ', '체험학습 ');
  function recordLabel(r) {
    const f = FORMS[r.formId];
    return `${f ? f.title : r.formId} ${periodText(r.data)}`;
  }
  function isDirty() {
    const f = form(), d = data();
    const rec = S.records.find(r => r.id === S.editing[f.id]);
    if (rec) return JSON.stringify(rec.data) !== JSON.stringify(d) || JSON.stringify(rec.basic) !== JSON.stringify(S.basic);
    const def = f.defaults(ctx());
    return Object.keys(def).some(k => k !== 'submit' && JSON.stringify(def[k]) !== JSON.stringify(d[k]));
  }
  function saveRecord(silent) {
    const f = form(), d = data();
    let rec = S.records.find(r => r.id === S.editing[f.id]);
    if (rec) { rec.data = clone(d); rec.basic = clone(S.basic); rec.savedAt = new Date().toISOString(); }
    else {
      rec = { id: newId(), level: S.level, formId: f.id, savedAt: new Date().toISOString(), basic: clone(S.basic), data: clone(d) };
      S.records.push(rec);
      S.editing[f.id] = rec.id;
    }
    save(); renderEditor(); update(); renderList();
    if (!silent) toast('작성 목록에 저장했습니다.');
  }
  function scrollToForm() {
    document.querySelector('#formBody').closest('.card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function loadInto(rec, asCopy) {
    S.level = rec.level || S.level;
    S.form = rec.formId;
    S.forms[rec.formId] = clone(rec.data);
    Object.assign(S.basic, clone(rec.basic));
    S.signs[rec.formId] = {};
    if (asCopy) { delete S.editing[rec.formId]; S.forms[rec.formId].submit = U.today(); }
    else S.editing[rec.formId] = rec.id;
    renderAll(); save(); scrollToForm();
  }
  function guard(msg) {
    return !isDirty() || confirm(msg || '지금 작성 중인 내용이 목록에 저장되지 않았습니다. 저장하지 않고 계속할까요?');
  }
  function renderListStatus() {
    const el = document.getElementById('listStatus');
    if (!el) return;
    const dirty = isDirty();
    el.textContent = dirty ? '저장하지 않은 변경 내용이 있습니다.' : (S.editing[S.form] ? '목록에 저장된 상태입니다.' : '');
    el.className = 'list-status' + (dirty ? ' dirty' : '');
  }
  function renderList() {
    const filter = S.listFilter || 'all';
    const forms = level().forms;
    const items = S.records.filter(r => filter === 'all' || r.formId === filter)
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    const fmtTime = iso => { const t = new Date(iso); return `${t.getMonth() + 1}.${t.getDate()} ${U.p2(t.getHours())}:${U.p2(t.getMinutes())}`; };
    $('#listCount').textContent = S.records.length ? `${S.records.length}건` : '';
    $('#listBody').innerHTML = `
      <div class="row list-actions">
        <button type="button" class="btn primary small" id="saveRec">현재 서식 목록에 저장</button>
        <button type="button" class="btn small" id="newRec">새로 작성</button>
        <span id="listStatus" class="list-status"></span>
      </div>
      <p class="hint">인쇄 / PDF 저장을 누르면 자동으로 목록에 저장됩니다. 목록은 이 기기에만 저장되며, 서명은 저장되지 않으니 다시 열면 새로 서명해 주세요.
      ${S.remember ? '' : '<br><b class="danger-text">"이 기기에 입력 내용 저장"이 꺼져 있어 새로고침하면 목록이 사라집니다.</b>'}</p>
      ${S.records.length ? `<div class="list-filter">
        <button type="button" data-filter="all" class="${filter === 'all' ? 'on' : ''}">전체</button>
        ${forms.map(id => `<button type="button" data-filter="${id}" class="${filter === id ? 'on' : ''}">${esc(shortTitle(FORMS[id]))}</button>`).join('')}
      </div>` : ''}
      <div class="rec-list">${items.length ? items.map(r => {
        const f = FORMS[r.formId]; if (!f) return '';
        const b = r.basic || {}, sum = f.summary ? f.summary(r.data) : '';
        const on = S.editing[r.formId] === r.id && S.form === r.formId;
        return `<div class="rec ${on ? 'on' : ''}">
          <div class="rec-main">
            <div><span class="badge b-${r.formId}">${esc(shortTitle(f))}</span>
              <b>${esc(b.name || '이름 없음')}</b> <small>${b.grade ? esc(b.grade) + '학년 ' + esc(b.cls || '') + '반' : ''}</small></div>
            <div class="rec-period">${esc(periodText(r.data))}${sum ? ' · ' + esc(sum) : ''}</div>
            <div class="rec-time">저장 ${fmtTime(r.savedAt)}${on ? ' · <b>수정 중</b>' : ''}</div>
          </div>
          <div class="rec-actions">
            <button type="button" class="btn small" data-open="${r.id}">열기</button>
            <button type="button" class="btn small" data-copy="${r.id}">복사</button>
            ${r.formId === 'fieldApply' && forms.includes('fieldReport') ? `<button type="button" class="btn small" data-report="${r.id}">보고서 쓰기</button>` : ''}
            <button type="button" class="btn-link danger" data-del="${r.id}">삭제</button>
          </div></div>`;
      }).join('') : `<p class="empty">${S.records.length ? '이 서식으로 저장한 기록이 없습니다.' : '아직 저장한 서식이 없습니다.'}</p>`}</div>`;
    renderListStatus();
    $('#saveRec').onclick = () => saveRecord(false);
    $('#newRec').onclick = () => {
      if (!guard()) return;
      delete S.forms[S.form]; delete S.editing[S.form]; S.signs[S.form] = {};
      renderEditor(); update(); renderList(); save();
    };
    const find = id => S.records.find(r => r.id === id);
    const L = $('#listBody');
    L.querySelectorAll('[data-filter]').forEach(b => b.onclick = () => { S.listFilter = b.dataset.filter; renderList(); });
    L.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { if (guard()) loadInto(find(b.dataset.open), false); });
    L.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => {
      if (!guard()) return;
      loadInto(find(b.dataset.copy), true);
      toast('복사본을 만들었습니다. 저장하면 새 기록으로 추가됩니다.');
    });
    L.querySelectorAll('[data-report]').forEach(b => b.onclick = () => {
      const ap = find(b.dataset.report);
      const prev = S.form;
      S.form = 'fieldReport';
      if (!guard('작성 중인 보고서가 목록에 저장되지 않았습니다. 새 보고서로 바꿀까요?')) { S.form = prev; return; }
      const d = FORMS.fieldReport.defaults(ctx());
      FORMS.fieldReport.copyApply(d, ctx(), ap.data);
      S.forms.fieldReport = d; delete S.editing.fieldReport; S.signs.fieldReport = {};
      Object.assign(S.basic, clone(ap.basic));
      renderAll(); save(); scrollToForm();
      toast('신청서의 기간과 장소를 넣은 새 보고서입니다.');
    });
    L.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      const r = find(b.dataset.del);
      if (!confirm(`"${recordLabel(r)}" 기록을 목록에서 삭제할까요? 삭제하면 되돌릴 수 없습니다.`)) return;
      S.records = S.records.filter(x => x.id !== r.id);
      if (S.editing[r.formId] === r.id) delete S.editing[r.formId];
      save(); renderEditor(); update(); renderList();
    });
  }
  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
  }

  /* ---------- 서명 패드 ---------- */
  let signKey = null;
  const cv = $('#signCanvas'), g = cv.getContext('2d');
  let drawing = false, drawn = false;
  function pos(e) {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height];
  }
  cv.addEventListener('pointerdown', e => { drawing = true; drawn = true; cv.setPointerCapture(e.pointerId); const [x, y] = pos(e); g.beginPath(); g.moveTo(x, y); });
  cv.addEventListener('pointermove', e => { if (!drawing) return; const [x, y] = pos(e); g.lineTo(x, y); g.stroke(); });
  ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => { drawing = false; }));
  function openSign(key, label) {
    signKey = key; drawn = false; uploaded = null;
    $('#signTitle').textContent = `${label} 서명`;
    g.clearRect(0, 0, cv.width, cv.height);
    g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#111';
    $('#signModal').hidden = false;
  }
  $('#signClear').onclick = () => { g.clearRect(0, 0, cv.width, cv.height); drawn = false; uploaded = null; };
  $('#signCancel').onclick = () => { $('#signModal').hidden = true; };

  /* 서명·도장 이미지 파일 올리기 */
  let uploaded = null;   // 원본 이미지(배경 지우기 옵션을 바꿀 때 다시 그리기 위해 보관)
  $('#signFile').onchange = e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    // 일부 PC는 .jpg 파일의 형식 정보를 비워서 보내므로 확장자도 함께 확인한다
    if (!/^image\//.test(file.type) && !/\.(jpe?g|jfif|png|gif|webp|bmp|heic|heif)$/i.test(file.name)) { alert('이미지 파일(JPG, PNG 등)만 올릴 수 있습니다.'); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { uploaded = img; drawUploaded(); URL.revokeObjectURL(url); };
    img.onerror = () => { alert('이미지를 읽을 수 없습니다. JPG 또는 PNG 파일을 올려 주세요. (아이폰 HEIC 사진은 사진 앱에서 JPG로 내보내거나 화면을 캡처해 올려 주세요.)'); URL.revokeObjectURL(url); };
    img.src = url;
  };
  $('#signRemoveBg').onchange = () => { if (uploaded) drawUploaded(); };
  function drawUploaded() {
    const img = uploaded, pad = 10;
    const s = Math.min((cv.width - pad * 2) / img.width, (cv.height - pad * 2) / img.height);
    const w = img.width * s, h = img.height * s;
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(img, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
    if ($('#signRemoveBg').checked) removeWhite();
    drawn = true;
  }
  /* 종이 배경을 투명하게: 사진마다 종이 밝기가 달라서(실내 사진은 회색) 이미지의 가장 흔한 밝기를 종이로 보고 그보다 충분히 어두운 부분만 남긴다 */
  function removeWhite() {
    const im = g.getImageData(0, 0, cv.width, cv.height), p = im.data;
    const lumOf = i => 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    const hist = new Array(256).fill(0); let total = 0;
    for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 0) { hist[Math.round(lumOf(i))]++; total++; }
    let acc = 0, bg = 255;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= total * 0.5) { bg = v; break; } }  // 중앙값 = 종이 밝기
    const hi = bg - 25, lo = Math.max(20, bg - 85);      // hi보다 밝으면 투명, lo보다 어두우면 그대로
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] === 0) continue;
      const lum = lumOf(i);
      const sat = Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]);
      if (lum >= hi) { p[i + 3] = 0; continue; }
      const a = lum <= lo ? 1 : (hi - lum) / (hi - lo);
      p[i + 3] = Math.round(p[i + 3] * a);
      if (sat <= 60) { p[i] = p[i + 1] = p[i + 2] = 25; }   // 회색으로 찍힌 글씨는 진한 색으로(붉은 도장은 색 유지)
    }
    g.putImageData(im, 0, 0);
  }
  /* 서명 둘레의 빈 공간을 잘라 서식 칸에 크게 들어가게 한다 */
  function trimmed() {
    const im = g.getImageData(0, 0, cv.width, cv.height), p = im.data;
    let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
      if (p[(y * cv.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) return null;
    const m = 6; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(cv.width - 1, x1 + m); y1 = Math.min(cv.height - 1, y1 + m);
    const out = document.createElement('canvas');
    out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
    out.getContext('2d').drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }
  $('#signSave').onclick = () => {
    if (drawn) { const url = trimmed(); if (url) ctx().signs[signKey] = url; }
    $('#signModal').hidden = true;
    renderEditor(); update();
  };

  /* ---------- 인쇄 ---------- */
  $('#printBtn').onclick = () => {
    if (isDirty() || !S.editing[S.form]) saveRecord(true);
    const f = form();
    const old = document.title;
    document.title = (f.fileName ? f.fileName(data(), ctx()) : f.title).replace(/[\\/:*?"<>|]/g, '');
    window.print();
    setTimeout(() => { document.title = old; }, 500);
  };
  window.addEventListener('beforeprint', () => { $('#previewScale').style.transform = 'none'; });
  window.addEventListener('afterprint', scalePreview);

  /* ---------- 기타 ---------- */
  $('#toggleBasic').onclick = e => {
    const body = $('#basicBody');
    body.hidden = !body.hidden;
    e.target.textContent = body.hidden ? '펼치기' : '접기';
  };
  $('#resetForm').onclick = () => { $('#newRec').click(); };
  document.querySelectorAll('.mobile-switch button').forEach(b => b.onclick = () => {
    document.querySelectorAll('.mobile-switch button').forEach(x => x.classList.toggle('active', x === b));
    document.body.dataset.pane = b.dataset.pane;
    window.scrollTo(0, 0);
    scalePreview();
  });

  function renderAll() {
    renderLevels(); renderBasic(); renderFormTabs(); renderEditor(); update(); renderList();
  }

  load();
  if (!level() || !level().ready) S.level = 'elementary';
  if (!level().forms.includes(S.form)) S.form = level().forms[0];
  document.body.dataset.pane = 'editor';
  renderAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
})();
