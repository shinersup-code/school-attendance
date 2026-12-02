/* =========================================================
 * 초등학교 서식: [서식 1] 결석신고서, [서식 2] 교외체험학습 신청서, [서식 3] 보고서
 *  각 서식은 다음 형태로 FORMS 에 등록한다.
 *   { id, level, no, title, defaults(ctx), editor(d,ctx), onChange(k,d,ctx),
 *     sheet(d,ctx), warnings(d,ctx), signs:[{key,label}], fileName(d,ctx) }
 * ========================================================= */
window.FORMS = window.FORMS || {};

(function () {
  const { esc, ymd, parts, nl2br, schoolDays, schoolDaysAfter, calDiff, holidaysIn, fmtDays, spaced, today } = U;

  /* ---------- 편집기 입력 도우미 ---------- */
  const val = v => esc(v == null ? '' : v);
  const field = (label, html, hint, cls = '') =>
    `<label class="field ${cls}"><span class="lbl">${label}</span>${html}${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;
  const inp = (k, d, type = 'text', attrs = '') =>
    `<input type="${type}" data-k="${k}" value="${val(d[k])}" ${attrs}>`;
  const area = (k, d, rows, ph = '') =>
    `<textarea data-k="${k}" rows="${rows}" placeholder="${esc(ph)}">${val(d[k])}</textarea>`;
  const chk = (k, d, label) =>
    `<label class="chk"><input type="checkbox" data-k="${k}" ${d[k] ? 'checked' : ''}> <span>${label}</span></label>`;
  const radio = (k, d, v, label) =>
    `<label class="chk"><input type="radio" name="r_${k}" data-k="${k}" value="${v}" ${d[k] === v ? 'checked' : ''}> <span>${label}</span></label>`;
  const signBtns = (ctx, list) => `<div class="sign-row">${list.map(s =>
    `<button type="button" class="btn small" data-sign="${s.key}">${ctx.signs[s.key] ? '✔ ' : ''}${s.label} 서명${ctx.signs[s.key] ? ' 다시하기' : '하기'}</button>` +
    (ctx.signs[s.key] ? `<button type="button" class="btn-link" data-unsign="${s.key}">삭제</button>` : '')).join('')}</div>
    <p class="hint">서명하지 않으면 인쇄 후 직접 서명하거나 도장을 찍으면 됩니다.</p>`;

  /* ---------- 서식 출력 도우미 ---------- */
  const cb = on => `<span class="cb${on ? ' on' : ''}"></span>`;
  const approve = (two = true) => `
    <table class="approve"><tr><th rowspan="2" class="v">결<br>재</th><th>담임교사</th><th>${two ? '학년부장<br>(전결)' : '학년부장(전결)'}</th></tr>
    <tr><td></td><td></td></tr></table>`;
  const signSpot = (label, name, sig) => `
    <div class="sign-line"><span class="sign-label">${label}</span><span class="sign-name">${esc(spaced(name))}</span>
    <span class="sign-slot">${sig ? `<img src="${sig}" alt="서명">` : ''}<span class="sign-ph">(서명 또는 인)</span></span></div>`;
  const blankDate = year => `${year}년&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;월&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;일`;
  const submitDate = (iso, year) => {
    const p = parts(iso);
    return p ? `${p.y}년&nbsp;&nbsp;${U.p2(p.m)}월&nbsp;&nbsp;${U.p2(p.d)}일` : blankDate(year);
  };
  const gender = g => `(<span class="${g === '남' ? 'circ' : ''}">남</span>,<span class="${g === '여' ? 'circ' : ''}">여</span>)`;
  const sp = n => '&nbsp;'.repeat(n);

  /* 기간 입력 공통 처리 */
  function periodChange(k, d, halfKey) {
    if (k === 'start' && d.start && (!d.end || d.end < d.start)) d.end = d.start;
    if (k === 'end' && d.end && d.start && d.end < d.start) d.start = d.end;
    if (['start', 'end', halfKey].includes(k)) {
      let n = schoolDays(d.start, d.end);
      if (halfKey && d[halfKey] && d.start && d.start === d.end) n = 0.5;
      d.days = n ? String(n) : '';
      return true;
    }
    return false;
  }
  function periodEditor(d, opts = {}) {
    const hs = holidaysIn(d.start, d.end);
    return `<div class="grid3">
      ${field('시작일', inp('start', d, 'date'))}
      ${field('종료일', inp('end', d, 'date'))}
      ${field('일수', inp('days', d, 'number', 'min="0" step="0.5" inputmode="decimal"'), '자동 계산(수정 가능)')}
    </div>
    ${opts.half ? chk('halfDay', d, '반일(1/2) 체험학습 — 시작일과 종료일이 같은 날일 때 0.5일') : ''}
    <p class="hint">${opts.note || '토·일요일과 공휴일을 뺀 일수가 자동으로 들어갑니다. 학교 재량휴업일이 있으면 직접 고쳐 주세요.'}
    ${hs.length ? `<br>기간 중 공휴일: ${esc(hs.join(', '))}` : ''}</p>`;
  }

  /* =========================================================
   * [서식 1] 결석신고서
   * ========================================================= */
  const EVENT = [
    ['marry', '결혼(형제, 자매, 부, 모) 1일', 1],
    ['adopt', '입양(학생 본인) 20일: 입양사실확인서 제출', 20],
    ['death5', '사망(부모, 조부모, 외조부모) 5일', 5],
    ['death3a', '사망(증/외증조부모, 진외/외외증조부모, 형제·자매 및 그의 배우자) 3일', 3],
    ['death3b', '사망(부모의 형제, 자매 및 그의 배우자) 3일', 3]
  ];
  const TYPES = [
    ['sick', '질병 결석', '병으로 학교에 오지 못한 경우'],
    ['event', '경조사', '출석인정 결석'],
    ['disease', '법정 감염병', '수두, 홍역, 독감 등 · 출석인정'],
    ['athlete', '학생선수', '대회·훈련 참가 · 출석인정'],
    ['etcRec', '기타 출석인정', '생리통, 천재지변'],
    ['unexcused', '미인정 결석', ''],
    ['other', '기타 결석', '가족 봉양·간병 등 부득이한 사정']
  ];

  FORMS.absence = {
    id: 'absence', level: 'elementary', no: '서식 1', title: '결석신고서',
    desc: '결석한 날로부터 5일 이내 제출',
    signs: [{ key: 'guardian', label: '보호자' }],
    defaults: () => ({
      start: '', end: '', days: '', reason: '', type: 'sick', sickSub: '2',
      sickOpinion: true, sickRx: false, sickDoc: true,
      eventKind: '', diseaseName: '', athDoc: false, athPlan: false, athEtc: false, athSupp: false,
      etcKind: 'period', disasterDoc: '', unexDoc: false, otherKind: 'family', submit: today()
    }),
    onChange(k, d) {
      const r = periodChange(k, d);
      if (['start', 'end', 'days'].includes(k)) {
        const n = Number(d.days);
        if (n) d.sickSub = n >= 3 ? '3' : '2';
      }
      return r || k === 'type' || k === 'sickSub' || k === 'etcKind';
    },
    editor(d, ctx) {
      let sub = '';
      switch (d.type) {
        case 'sick':
          sub = `<div class="sub-box">
            <div class="row">${radio('sickSub', d, '2', '2일 이내 결석')} ${radio('sickSub', d, '3', '3일 이상 결석')}</div>
            ${d.sickSub === '2'
              ? `${chk('sickOpinion', d, '학부모 의견서(결석사유 칸에 병명 또는 결석 사유 작성)')}
                 ${chk('sickRx', d, '병원처방전(또는 투약봉투) 첨부 — 제출 가능한 경우만')}
                 <p class="hint">담임교사 확인란은 선생님이 작성합니다.</p>`
              : `${chk('sickDoc', d, '의사진단서 또는 의견서(소견서·진료확인서 등 병명, 진료기간이 기록된 서류) 첨부')}
                 <p class="hint">3일 이상 결석은 증빙서류를 반드시 첨부해야 합니다.</p>`}
          </div>`; break;
        case 'event':
          sub = `<div class="sub-box">${EVENT.map(e => radio('eventKind', d, e[0], e[1])).join('')}
            <p class="hint">경조사 일수에 재량휴업일, 공휴일, 토요일은 들어가지 않습니다. 가능하면 청첩장·부고장 등 증빙자료를 첨부하세요.</p></div>`; break;
        case 'disease':
          sub = `<div class="sub-box">${field('병명', inp('diseaseName', d, 'text', 'placeholder="예: 인플루엔자"'))}
            <p class="hint">법정감염병이 표시된 진료확인서, 소견서, 진단서 중 1가지를 반드시 제출합니다.</p></div>`; break;
        case 'athlete':
          sub = `<div class="sub-box">${chk('athDoc', d, '관련 공문')}${chk('athPlan', d, '훈련계획서, 결과보고서')}
            ${chk('athEtc', d, '기타 확인 서류')}${chk('athSupp', d, '보충학습 결과물')}
            <p class="hint">학교장의 허가를 받아 대회·훈련에 참가한 경우 연간 20일까지 출석인정됩니다.</p></div>`; break;
        case 'etcRec':
          sub = `<div class="sub-box">${radio('etcKind', d, 'period', '생리통 결석(월 1일)')}${radio('etcKind', d, 'disaster', '천재지변')}
            ${d.etcKind === 'disaster' ? field('증빙서류', inp('disasterDoc', d)) : ''}</div>`; break;
        case 'unexcused':
          sub = `<div class="sub-box">${chk('unexDoc', d, '관련 증빙자료 첨부(없으면 신고서만 제출)')}
            <p class="hint">담임교사 확인란은 선생님이 작성합니다.</p></div>`; break;
        case 'other':
          sub = `<div class="sub-box">${radio('otherKind', d, 'family', '부모·가족 봉양, 가사 조력, 간병 등 부득이한 개인 사정')}
            ${radio('otherKind', d, 'etc', '기타 합당한 사유')}
            <p class="hint">기타 결석은 사전에 신청하고 학교장 승인을 받은 뒤 실시합니다.</p></div>`; break;
      }
      return `
        <h3 class="sec">결석 기간</h3>
        ${periodEditor(d, { note: '공휴일을 뺀 실제 결석한 일수를 입력합니다(자동 계산, 수정 가능).' })}
        <h3 class="sec">결석 사유</h3>
        ${area('reason', d, 3, '보호자가 결석 사유를 구체적으로 작성합니다. 예) 3월 4일 밤부터 38도 고열과 기침이 있어 병원 진료 후 가정에서 안정을 취함')}
        <h3 class="sec">결석 구분</h3>
        <div class="type-grid">${TYPES.map(t =>
          `<label class="type-card ${d.type === t[0] ? 'on' : ''}"><input type="radio" name="r_type" data-k="type" value="${t[0]}" ${d.type === t[0] ? 'checked' : ''}>
           <b>${t[1]}</b><small>${t[2]}</small></label>`).join('')}</div>
        ${sub}
        <h3 class="sec">제출</h3>
        <div class="grid2">${field('제출일', inp('submit', d, 'date'))}
        ${field('보호자 성명', `<input type="text" value="${val(ctx.basic.guardian)}" data-b="guardian">`, '기본정보와 함께 바뀝니다')}</div>
        ${signBtns(ctx, this.signs)}`;
    },
    warnings(d, ctx) {
      const w = [], R = ctx.rules, n = Number(d.days);
      if (!d.start) w.push(['info', '결석 기간을 입력하세요.']);
      if (!d.reason.trim()) w.push(['info', '결석 사유를 구체적으로 작성하세요.']);
      if (d.type === 'sick' && d.sickSub === '2' && n >= 3) w.push(['warn', '결석이 3일 이상이면 "3일 이상 결석"을 선택하고 진단서 등 증빙서류를 첨부해야 합니다.']);
      if (d.type === 'sick' && d.sickSub === '3' && !d.sickDoc) w.push(['warn', '3일 이상 질병 결석은 병명·진료기간이 적힌 증빙서류가 반드시 필요합니다.']);
      if (d.type === 'event') {
        const e = EVENT.find(x => x[0] === d.eventKind);
        if (!e) w.push(['info', '경조사 종류를 선택하세요.']);
        else if (n > e[2]) w.push(['warn', `선택한 경조사의 출석인정 일수는 ${e[2]}일입니다. 초과한 날은 출석인정이 되지 않을 수 있습니다.`]);
      }
      if (d.type === 'disease' && !d.diseaseName.trim()) w.push(['info', '법정 감염병의 병명을 입력하세요.']);
      if (d.type === 'etcRec' && d.etcKind === 'period' && n > 1) w.push(['warn', '생리통 결석은 월 1일까지 가능합니다.']);
      if (d.type === 'other') w.push(['info', '기타 결석은 사전 신청 및 승인 후 실시합니다.']);
      if (d.end && d.submit) {
        const late = schoolDaysAfter(d.end, d.submit);
        if (late > R.absenceWithinDays) w.push(['warn', `결석한 날로부터 ${R.absenceWithinDays}일 이내 제출해야 합니다(현재 수업일 기준 ${late}일 경과). 기한이 지나면 미인정 결석으로 처리될 수 있습니다.`]);
      }
      return w;
    },
    sheet(d, ctx) {
      const b = ctx.basic, s = ctx.school, n = d.days;
      const ps = parts(d.start), pe = parts(d.end);
      const dt = p => p ? `${p.y}년 ${p.m}월 ${p.d}일(${p.w})요일` : `20${sp(4)}년${sp(5)}월${sp(5)}일(${sp(4)})요일`;
      const T = d.type;
      const sick2 = T === 'sick' && d.sickSub === '2', sick3 = T === 'sick' && d.sickSub === '3';
      const ev = k => T === 'event' && d.eventKind === k;
      return `
      <div class="sheet-head">
        <div><div class="form-no">[서식 1]</div><div class="title spaced">결 석 신 고 서</div></div>
        ${approve(true)}
      </div>
      <table class="f">
        <colgroup><col style="width:24%"><col style="width:25%"><col style="width:26%"><col style="width:25%"></colgroup>
        <tr><th>학교</th><th>학년 반</th><th>출석번호</th><th>성명</th></tr>
        <tr class="c"><td>${esc(s.name)}</td><td>${esc(b.grade) || sp(4)}학년${sp(3)}${esc(b.cls) || sp(4)}반</td><td>${esc(b.num)}</td><td>${esc(spaced(b.name))}</td></tr>
      </table>
      <table class="f">
        <colgroup><col style="width:14%"><col></colgroup>
        <tr><th>결석기간</th><td><div class="period-line">${dt(ps)} ~ ${dt(pe)} (${sp(2)}${fmtDays(n) || sp(3)}${sp(2)})일간</div>
          ${n ? '' : `<div class="note r">※ (${sp(4)})일간에는 공휴일 제외한 실제 결석한 기간 입력</div>`}</td></tr>
        <tr><th>결석사유</th><td class="reason">${d.reason.trim() ? '' : '<div class="note">※ 보호자가 결석 사유를 구체적으로 작성</div>'}<div class="txt">${nl2br(d.reason)}</div></td></tr>
      </table>
      <table class="f list">
        <colgroup><col style="width:6.5%"><col style="width:15.5%"><col></colgroup>
        <tr><th rowspan="2">질병<br>결석</th><th class="sub">2일 이내 결석</th><td>
          <div>${cb(sick2 && d.sickOpinion)} 학부모 의견서(아래에 병명 또는 결석 사유 작성)</div>
          <div>${cb(sick2 && d.sickRx)} 병원처방전(또는 투약봉투): 제출 가능한 경우만</div>
          <div>${cb(false)} 담임교사 확인(확인방법: ${cb(false)}전화${sp(2)}${cb(false)}문자${sp(2)}${cb(false)}기타(${sp(24)})</div>
          <div class="ind">담임교사 확인:${sp(40)}서명:${sp(18)}(인)</div></td></tr>
        <tr><th class="sub">3일 이상 결석</th><td><div class="hang">${cb(sick3 && d.sickDoc)} 의사진단서 또는 의견서(의사소견서 또는 진료확인서 등으로 병명, 진료기간 등이 기록된 증빙서류) 반드시 첨부</div></td></tr>
        <tr><th rowspan="5">출석<br>인정<br>결석</th><th class="sub">경조사</th><td>
          ${EVENT.map(e => `<div>${cb(ev(e[0]))} ${e[1]}</div>`).join('')}</td></tr>
        <tr><th class="sub">법정 감염병</th><td><div>${cb(T === 'disease')} 법정 감염병(병명: <span class="u">${T === 'disease' ? esc(d.diseaseName) : ''}</span>): 진료확인서, 소견서, 진단서 택1 제출</div></td></tr>
        <tr><th class="sub" rowspan="2">학생선수</th><td><div>${cb(T === 'athlete' && d.athDoc)} 관련 공문${sp(3)}${cb(T === 'athlete' && d.athPlan)} 훈련계획서, 결과보고서${sp(3)}${cb(T === 'athlete' && d.athEtc)} 기타 확인 서류</div></td></tr>
        <tr><td><div>${cb(T === 'athlete' && d.athSupp)} 보충학습 결과물</div></td></tr>
        <tr><th class="sub">기타<br>출석인정결석</th><td>
          <div>${cb(T === 'etcRec' && d.etcKind === 'period')} 생리통 결석</div>
          <div>${cb(T === 'etcRec' && d.etcKind === 'disaster')} 천재지변(증빙서류: <span class="u">${T === 'etcRec' && d.etcKind === 'disaster' ? esc(d.disasterDoc) : ''}</span>)</div></td></tr>
      </table>
      <table class="f list">
        <colgroup><col style="width:22%"><col></colgroup>
        <tr><th>미인정 결석</th><td>
          <div>${cb(T === 'unexcused' && d.unexDoc)} 관련 증빙자료(증빙 자료가 없는 경우 본 신고서만 제출)</div>
          <div>${cb(false)} 담임교사 확인(확인방법: ${cb(false)}전화${sp(2)}${cb(false)}문자${sp(2)}${cb(false)}기타(${sp(24)})</div>
          <div class="ind">담임교사 확인:${sp(40)}서명:${sp(18)}(인)</div></td></tr>
        <tr><th>기타 결석</th><td>
          <div class="hang">${cb(T === 'other' && d.otherKind === 'family')} 부모・가족 봉양, 가사 조력, 간병 등 부득이한 개인사정에 의한 결석임을 학교장이 인정하는 경우</div>
          <div>${cb(T === 'other' && d.otherKind === 'etc')} 기타 합당한 사유에 의한 결석임을 학교장이 인정하는 경우</div></td></tr>
        <tr><th>안내사항</th><td class="small">
          <div class="hang">※ 해당 칸에 ∨표시를 한 후 결석신고서와 증빙서류는 결석한 날로부터 5일 이내에 제출합니다.<br>(증빙자료를 포함하여 5일 이내 제출하지 않은 경우 미인정 결석처리됩니다)</div>
          <div>※ 수정이 불가능한 펜류로 작성하시기 바랍니다.(연필 등 지워지는 필기류 작성 불가)</div>
          <div>※ 수정액(화이트 등)을 이용하여 수정하는 것을 삼가주시기 바랍니다</div></td></tr>
        <tr><td colspan="2" class="closing">
          <div class="closing-msg">위와 같이 결석신고서를 제출합니다.</div>
          <div class="closing-row"><span>${submitDate(d.submit, s.year)}</span>${signSpot('보호자', b.guardian, ctx.signs.guardian)}</div>
          <div class="to">${esc(s.head)} 귀하</div></td></tr>
      </table>`;
    },
    summary(d) {
      const t = TYPES.find(x => x[0] === d.type);
      let label = t ? t[1] : '';
      if (d.type === 'sick') label += d.sickSub === '3' ? '(3일 이상)' : '(2일 이내)';
      return [label, (d.reason || '').trim().slice(0, 30)].filter(Boolean).join(' · ');
    },
    fileName: (d, ctx) => `결석신고서_${ctx.basic.grade || ''}학년${ctx.basic.cls || ''}반_${ctx.basic.name || ''}`
  };

  /* =========================================================
   * [서식 2] 교외체험학습 신청서 / [서식 3] 보고서 공통
   * ========================================================= */
  const EXAMPLE = {
    place: '일본 – 오사카, 교토',
    plan: '일본의 역사적 중심지인 교토와 현대 문화·경제의 중심지인 오사카를 방문하여, 이웃 나라의 역사, 전통문화, 첨단 과학 기술을 직접 체험하고자 함.\n한국과 일본의 역사적 연관성을 이해하고, 서로 다른 문화적 특징을 존중하며 글로벌 시민 역량을 기르고자 함.',
    content: `[1일차: 오사카성 방문]
성 주위에 '해자'라는 커다란 연못이 깊게 파여 있어서 무척 신기했다. 평지에 지어진 오사카성은 성벽이 훨씬 높고 해자도 엄청나게 커서 우리나라 산성들과는 다른 느낌이었다. 다른 나라의 성을 보면서 옛날 사람들의 방어 지혜를 비교해 볼 수 있어서 재미있었다.
[2일차: 오사카 시내 관광]
가이유칸 수족관에서 태평양에 사는 커다란 고래상어와 다양한 바다 생물들을 보았다. 과학 시간에 배운 동물의 특징을 직접 관찰할 수 있어서 유익했고, 자연을 소중히 지켜야겠다고 생각했다. 이어서 덴포잔 관람차를 타고 오사카 항구를 내려다보며 배와 트럭이 물건을 옮기는 모습을 보았다. 도톤보리에서는 화려한 간판과 활기찬 거리를 구경하며 일본의 독특한 도시 문화를 느낄 수 있었다.
[3일차: 교토 역사 탐방]
우리나라 경주처럼 옛날 건물이 많은 교토에 갔다. 청수사라는 절을 구경했는데, 못을 하나도 쓰지 않고 나무를 끼워 맞춰서 지었다고 해서 깜짝 놀랐다. 옛날 건물을 소중하게 잘 보관한 모습을 보면서, 나도 우리 동네의 문화재를 더 아끼고 사랑해야겠다고 다짐했다.
[4일차: 유니버셜 스튜디오 방문]
내가 좋아하는 캐릭터들이 가득한 유니버셜 스튜디오에 갔다. 신기한 놀이기구들을 타면서 컴퓨터 그래픽과 가상현실(VR) 같은 과학 기술이 숨어있다는 것을 알게 되었다. 우리가 상상하는 것들이 과학 기술로 진짜처럼 만들어지는 게 놀라웠고, 앞으로 과학 공부를 더 열심히 하고 싶어졌다.
[종합 느낀 점]
책에서만 보던 일본을 직접 와서 보니까 정말 신나고 배운 점이 많았다. 처음에는 조금 낯설었지만, 직접 길을 찾고 대중교통을 타보면서 자신감이 생겼다. 다른 나라의 문화를 존중하는 마음을 가질 수 있었던 보람찬 여행이었다.`
  };

  function tripTable(d, ctx, kind) {
    const b = ctx.basic, s = ctx.school, isApply = kind === 'apply';
    const period = `${ymd(d.start)} ~<br>${ymd(d.end)}<br>(${sp(3)}${fmtDays(d.days) || sp(4)}${sp(2)}일간)`;
    const notes = isApply
      ? `<div>∘(${sp(5)}일간)에는 휴무토요일, 공휴일 제외한 기간 입력</div>
         <div>∘교외체험학습 <b>실시 3일전까지</b> 담임교사에게 제출</div>
         <div>∘총 19일 사용 가능, 연속해서는 10일 이내 사용 가능</div>`
      : `<div>∘교외체험학습 종료 후 공휴일 제외 5일 이내 제출</div>`;
    let body = isApply ? d.plan : d.content;
    let bodyHtml;
    if (isApply && d.bullets) {
      bodyHtml = body.split('\n').filter(x => x.trim()).map(x => `<div class="bl"><span>✓</span><div>${esc(x.replace(/^\s*[✓✔\-•]\s*/, ''))}</div></div>`).join('');
    } else bodyHtml = `<div class="pre">${nl2br(body)}</div>`;
    const pledge = isApply
      ? `<div class="hang2">∘학생 안전 확보를 위하여 반드시 <b>보호자</b>(친권자 및 후견인, 사실상의 보호자) <b>및 친족 성인과 함께 동행</b>하여 위와 같이 체험학습을 신청합니다.</div>
         <div class="hang2">∘<b>연속 5일 이상 체험학습(자율휴업일, 토요일, 공휴일 제외)</b>을 신청한 경우 내실있는 운영과 학생 안전 확인을 위해 체험학습 기간 중 <b>학생이 담임교사에게 1회 이상 연락</b>하겠습니다.</div>`
      : `<div class="hang2">∘위와 같이 교외체험학습을 하였습니다.</div>`;
    return `
      <div class="form-no">[서식 ${isApply ? 2 : 3}]</div>
      <div class="sheet-head right">${approve(false)}</div>
      <div class="title big">교외체험학습 ${isApply ? '신청서' : '보고서'}</div>
      <table class="f trip">
        <colgroup><col style="width:9.7%"><col style="width:29%"><col style="width:17.5%"><col style="width:14%"><col></colgroup>
        <tr><th>소속</th><td colspan="2" class="c">${esc(b.grade) || sp(4)}학년${sp(4)}${esc(b.cls) || sp(4)}반${sp(4)}${esc(b.num) || sp(4)}번</td>
            <th>성명</th><td class="name-cell"><span class="nm">${esc(spaced(b.name))}</span><span class="gd">${gender(b.gender)}</span></td></tr>
        <tr><th>주소</th><td colspan="2" class="addr">${esc(b.address)}</td><th>전화번호</th><td class="c">${esc(b.phone)}</td></tr>
        <tr><th>기간</th><td class="c period">${period}</td><td colspan="3" class="notes">${notes}</td></tr>
        <tr><th>장소</th><td colspan="4" class="c">${esc(d.place)}</td></tr>
        <tr><th>체험<br>학습<br>${isApply ? '계획' : '내용'}</th><td colspan="4" class="grow ${isApply ? 'plan' : 'content'}">
          ${!isApply && !body.trim() ? '<div class="note">※ 교과와 관련하여 배운 점, 생각한 점, 느낀 점 등을 자세하게 기록합니다.</div>' : ''}
          <div class="grow-inner">${bodyHtml}</div></td></tr>
        <tr><td colspan="5" class="closing">
          ${pledge}
          <div class="closing-date">${submitDate(d.submit, s.year)}</div>
          <div class="signs">${signSpot('학&nbsp;&nbsp;생', b.name, ctx.signs.student)}${signSpot('학부모', b.guardian, ctx.signs.guardian)}</div>
          <div class="to">${esc(s.head)} 귀하</div></td></tr>
      </table>`;
  }

  function tripWarnStart(d, w) {
    if (d.start) {
      const sd = U.parse(d.start).getDay();
      if (sd === 0 || sd === 6 || U.holidaysIn(d.start, d.start).length) w.push(['info', '시작일이 주말 또는 공휴일입니다. 일수에는 수업일만 들어갑니다.']);
    }
  }

  FORMS.fieldApply = {
    id: 'fieldApply', level: 'elementary', no: '서식 2', title: '교외체험학습 신청서',
    desc: '체험학습 시작 3일 전까지 제출',
    signs: [{ key: 'student', label: '학생' }, { key: 'guardian', label: '학부모' }],
    defaults: () => ({ start: '', end: '', days: '', halfDay: false, place: '', plan: '', bullets: true, used: '', submit: today() }),
    onChange(k, d) { return periodChange(k, d, 'halfDay'); },
    editor(d, ctx) {
      return `
        <div class="tip">체험학습 계획에는 <b>어디에서 무엇을 보고 체험하며 무엇을 배우려는지</b> 교육적 목적을 적습니다.
          <button type="button" class="btn-link" data-action="example">작성 예시 불러오기</button></div>
        <h3 class="sec">체험학습 기간</h3>
        ${periodEditor(d, { half: true, note: '휴무토요일·공휴일을 뺀 일수가 자동으로 들어갑니다. 학교 재량휴업일이 있으면 직접 고쳐 주세요.' })}
        ${field('이번 학년도에 이미 사용한 교외체험학습 일수(선택)', inp('used', d, 'number', `min="0" step="0.5" inputmode="decimal" placeholder="${ctx.tripUsed.days ? ctx.tripUsed.days : 0}"`),
          `연간 ${ctx.rules.fieldTripMaxDays}일(가정학습 포함)까지 사용할 수 있습니다.` +
          (ctx.tripUsed.count ? `<br>작성 목록 기준 이번 학년도 신청: <b>${ctx.tripUsed.days}일</b>(${ctx.tripUsed.count}건) — 비워 두면 이 값으로 계산합니다.` : ''))}
        <h3 class="sec">장소</h3>
        ${inp('place', d, 'text', 'placeholder="예: 경주 – 불국사, 석굴암, 국립경주박물관"')}
        <h3 class="sec">체험학습 계획</h3>
        ${area('plan', d, 6, '예) 신라의 수도였던 경주의 문화유산을 직접 둘러보며 사회 시간에 배운 삼국시대 역사를 깊이 이해하고자 함.')}
        ${chk('bullets', d, '줄마다 ✓ 표시 붙이기')}
        <h3 class="sec">제출</h3>
        <div class="grid2">${field('신청일', inp('submit', d, 'date'))}
        ${field('학부모 성명', `<input type="text" value="${val(ctx.basic.guardian)}" data-b="guardian">`, '기본정보와 함께 바뀝니다')}</div>
        ${signBtns(ctx, this.signs)}`;
    },
    warnings(d, ctx) {
      const w = [], R = ctx.rules, n = Number(d.days) || 0;
      if (!d.start) w.push(['info', '체험학습 기간을 입력하세요.']);
      if (!d.place.trim()) w.push(['info', '장소를 입력하세요.']);
      if (!d.plan.trim()) w.push(['info', '체험학습 계획을 입력하세요.']);
      if (n > R.fieldTripMaxConsecutive) w.push(['error', `연속 사용은 ${R.fieldTripMaxConsecutive}일 이내만 가능합니다(현재 ${n}일). 초과하면 미인정 결석으로 처리됩니다.`]);
      const fromList = d.used === '' && ctx.tripUsed.count > 0;
      const used = d.used !== '' ? (Number(d.used) || 0) : ctx.tripUsed.days;
      const src = fromList ? '작성 목록 기준 ' : '';
      if (used + n > R.fieldTripMaxDays) w.push(['error', `연간 허용일수 ${R.fieldTripMaxDays}일을 넘습니다(${src}사용 ${used}일 + 신청 ${n}일 = ${used + n}일).`]);
      else if ((d.used !== '' || fromList) && n) w.push(['ok', `${src}이번 신청 후 남는 일수: ${R.fieldTripMaxDays - used - n}일`]);
      if (n > R.fieldTripContactOver) w.push(['info', `연속 ${R.fieldTripContactOver}일을 넘으므로 체험학습 기간 중 학생이 담임교사에게 1회 이상 연락해야 합니다.`]);
      if (d.start && d.submit) {
        const gap = calDiff(d.submit, d.start);
        if (gap < R.applyBeforeDays) w.push(['warn', `신청서는 체험학습 시작 ${R.applyBeforeDays}일 전까지 제출해야 합니다(신청일과 시작일 사이 ${gap}일).`]);
      }
      tripWarnStart(d, w);
      w.push(['info', '학원·과외 등 사교육 활동, 해외 어학연수, 상업적 활동은 교외체험학습으로 승인되지 않습니다. 방학 전후에 나누어 사용할 수 없습니다.']);
      return w;
    },
    sheet(d, ctx) { return tripTable(d, ctx, 'apply'); },
    example(d) { d.place = EXAMPLE.place; d.plan = EXAMPLE.plan; d.bullets = true; },
    summary: d => (d.place || '').trim(),
    fileName: (d, ctx) => `교외체험학습신청서_${ctx.basic.grade || ''}학년${ctx.basic.cls || ''}반_${ctx.basic.name || ''}`
  };

  FORMS.fieldReport = {
    id: 'fieldReport', level: 'elementary', no: '서식 3', title: '교외체험학습 보고서',
    desc: '종료 후 공휴일 제외 5일 이내 제출',
    signs: [{ key: 'student', label: '학생' }, { key: 'guardian', label: '학부모' }],
    defaults: () => ({ start: '', end: '', days: '', halfDay: false, place: '', content: '', srcStart: '', srcEnd: '', submit: today() }),
    onChange(k, d) { return periodChange(k, d, 'halfDay'); },
    editor(d, ctx) {
      return `
        <div class="tip">날짜별로 <b>[1일차: 장소]</b>처럼 제목을 달고, 교과와 관련하여 배운 점·생각한 점·느낀 점을 적은 뒤 마지막에 <b>[종합 느낀 점]</b>을 쓰면 좋습니다.
          <div class="tip-actions">${ctx.applyChoices.length > 1 ? `<select id="applyPick" class="pick">${ctx.applyChoices.map(c => `<option value="${esc(c.id)}">${esc(c.label)}</option>`).join('')}</select>` : ''}
          <button type="button" class="btn-link" data-action="copyApply">신청서의 기간·장소 가져오기</button>
          <button type="button" class="btn-link" data-action="example">작성 예시 불러오기</button></div></div>
        <h3 class="sec">체험학습 기간</h3>
        ${periodEditor(d, { half: true })}
        <h3 class="sec">장소</h3>
        ${inp('place', d, 'text', 'placeholder="예: 경주 – 불국사, 석굴암, 국립경주박물관"')}
        <h3 class="sec">체험학습 내용</h3>
        ${area('content', d, 12, '[1일차: 불국사 방문]\n…\n[종합 느낀 점]\n…')}
        <p class="hint">글이 길면 미리보기에서 글자 크기가 자동으로 줄어들어 한 장에 맞춰집니다. <span id="charCount"></span></p>
        <h3 class="sec">제출</h3>
        <div class="grid2">${field('제출일', inp('submit', d, 'date'))}
        ${field('학부모 성명', `<input type="text" value="${val(ctx.basic.guardian)}" data-b="guardian">`, '기본정보와 함께 바뀝니다')}</div>
        ${signBtns(ctx, this.signs)}`;
    },
    warnings(d, ctx) {
      const w = [], R = ctx.rules;
      if (!d.start) w.push(['info', '체험학습 기간을 입력하세요.']);
      if (!d.place.trim()) w.push(['info', '장소를 입력하세요.']);
      if (!d.content.trim()) w.push(['info', '체험학습 내용을 입력하세요.']);
      else if (d.content.trim().length < 150) w.push(['info', '배운 점, 생각한 점, 느낀 점을 조금 더 자세하게 기록해 보세요.']);
      if (d.end && d.submit) {
        if (d.submit < d.end) w.push(['warn', '보고서 제출일이 체험학습 종료일보다 빠릅니다.']);
        const late = schoolDaysAfter(d.end, d.submit);
        if (late > R.reportWithinDays) w.push(['warn', `보고서는 체험학습 종료 후 공휴일 제외 ${R.reportWithinDays}일 이내에 제출해야 합니다(현재 ${late}일 경과). 기한 내 제출하지 않으면 미인정 결석으로 처리될 수 있습니다.`]);
      }
      if (d.srcStart && d.start && (d.srcStart !== d.start || d.srcEnd !== d.end)) w.push(['info', '신청서의 기간과 보고서의 기간이 다릅니다. 실제 실시한 기간이 맞는지 확인하세요.']);
      return w;
    },
    sheet(d, ctx) { return tripTable(d, ctx, 'report'); },
    example(d) { d.place = EXAMPLE.place; d.content = EXAMPLE.content; },
    copyApply(d, ctx, ap) {
      if (!ap) return;
      ['start', 'end', 'days', 'halfDay', 'place'].forEach(k => { d[k] = ap[k]; });
      d.srcStart = ap.start; d.srcEnd = ap.end;
    },
    summary: d => (d.place || '').trim(),
    fileName: (d, ctx) => `교외체험학습보고서_${ctx.basic.grade || ''}학년${ctx.basic.cls || ''}반_${ctx.basic.name || ''}`
  };
})();
