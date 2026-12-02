/* 화면 제어: 학교급·기본정보·서식 선택·미리보기·서명·인쇄 */
(function () {
  const STORE = 'school-attendance-forms-v1';
  const $ = s => document.querySelector(s);
  const { esc } = U;

  const S = {
    level: 'elementary',
    form: 'absence',
    remember: true,
    basic: { grade: '', cls: '', num: '', name: '', gender: '', address: '', phone: '', guardian: '' },
    forms: {},   // { formId: data }
    signs: {}    // { formId: { key: dataURL } }  — 저장하지 않음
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
    } catch (e) { /* 무시 */ }
  }
  function save() {
    try {
      if (S.remember) localStorage.setItem(STORE, JSON.stringify({ level: S.level, form: S.form, remember: true, basic: S.basic, forms: S.forms }));
      else localStorage.setItem(STORE, JSON.stringify({ remember: false }));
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
    return { level: L, school: L.school, rules: L.rules, basic: S.basic, signs: S.signs[S.form], allForms: S.forms };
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
    $('#remember').onchange = e => { S.remember = e.target.checked; save(); };
    $('#clearAll').onclick = () => {
      if (!confirm('이 기기에 저장된 기본정보와 작성 중인 서식을 모두 지울까요?')) return;
      localStorage.removeItem(STORE);
      Object.keys(S.basic).forEach(k => S.basic[k] = '');
      S.forms = {}; S.signs = {};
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
      S.form = b.dataset.form; renderFormTabs(); renderEditor(); update(); save();
    });
  }

  /* ---------- 서식 입력 ---------- */
  function renderEditor() {
    const f = form(), d = data();
    $('#formTitle').textContent = `[${f.no}] ${f.title} 작성`;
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
        if (!S.forms.fieldApply || !S.forms.fieldApply.start) { alert('먼저 교외체험학습 신청서를 작성해 주세요.'); return; }
        f.copyApply(d, ctx());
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
    if (!/^image\//.test(file.type)) { alert('이미지 파일만 올릴 수 있습니다.'); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { uploaded = img; drawUploaded(); URL.revokeObjectURL(url); };
    img.onerror = () => { alert('이미지를 읽을 수 없습니다. JPG 또는 PNG 파일을 올려 주세요.'); URL.revokeObjectURL(url); };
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
  /* 밝은 배경을 투명하게: 밝기 기준으로 알파를 부드럽게 줄인다 */
  function removeWhite() {
    const im = g.getImageData(0, 0, cv.width, cv.height), p = im.data;
    for (let i = 0; i < p.length; i += 4) {
      const lum = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      const sat = Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]);
      if (sat > 60) continue;                       // 붉은 도장 등 색이 진한 부분은 유지
      if (lum > 200) p[i + 3] = 0;
      else if (lum > 150) p[i + 3] = Math.round(p[i + 3] * (200 - lum) / 50);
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
  $('#resetForm').onclick = () => {
    if (!confirm(`${form().title}에 입력한 내용을 모두 지울까요? (기본정보는 유지됩니다)`)) return;
    delete S.forms[S.form]; S.signs[S.form] = {};
    renderEditor(); update(); save();
  };
  document.querySelectorAll('.mobile-switch button').forEach(b => b.onclick = () => {
    document.querySelectorAll('.mobile-switch button').forEach(x => x.classList.toggle('active', x === b));
    document.body.dataset.pane = b.dataset.pane;
    window.scrollTo(0, 0);
    scalePreview();
  });

  function renderAll() {
    renderLevels(); renderBasic(); renderFormTabs(); renderEditor(); update();
  }

  load();
  if (!level() || !level().ready) S.level = 'elementary';
  if (!level().forms.includes(S.form)) S.form = level().forms[0];
  document.body.dataset.pane = 'editor';
  renderAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
})();
