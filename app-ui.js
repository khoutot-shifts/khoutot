/* خطوط الورديات · UI */
(function (global) {
  'use strict';
  var C = global.Core, D = global.Demo;
  var ui = { screen: 'home', day: null, detail: { veh: 'bus1', run: 'pm' }, staged: null, stagedNights: [] };
  var TITLES = {
    home: 'خطوط سير الورديات', data: 'تحديث البيانات', nights: 'رفع السهرات', shift: 'وردية النهاردة',
    detail: 'تفاصيل العربية', vehicles: 'العربيات', export: 'التصدير', analytics: 'التحليلات',
    emp: 'قاعدة الموظفين', routes: 'الخطوط', report: 'كشوف السيارات'
  };
  var TOP = { home: 1, shift: 1, vehicles: 1, export: 1, analytics: 1 };

  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function num(n) { return C.arNum(n); }
  /* إجمالي الأسطول بالكلام: الرقم ٥ في الخط ده بيتقري زي ٠ */
  var FLEET_WORD = { 1: 'واحدة', 2: 'اتنين', 3: 'تلاتة', 4: 'أربعة', 5: 'خمسة', 6: 'ستة', 7: 'سبعة', 8: 'تمانية', 9: 'تسعة', 10: 'عشرة', 11: 'حداشر', 12: 'اتناشر' };
  function fleetWord(n) { return FLEET_WORD[n] || num(n); }

  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  /* ---------------- navigation ---------------- */
  function go(screen, opts) {
    opts = opts || {};
    if (screen === 'detail' && opts.veh) ui.detail.veh = opts.veh;
    if (screen === 'detail' && opts.run) ui.detail.run = opts.run;
    ui.screen = screen;
    var secs = document.querySelectorAll('.screen');
    for (var i = 0; i < secs.length; i++) secs[i].classList.remove('active');
    var target = $('#s-' + screen);
    if (target) target.classList.add('active');
    $('#topTitle').textContent = TITLES[screen] || '';
    $('#backBtn').hidden = !!TOP[screen];
    var navBtns = document.querySelectorAll('#nav button');
    for (var j = 0; j < navBtns.length; j++) {
      navBtns[j].classList.toggle('on', navBtns[j].getAttribute('data-go') === screen);
    }
    render();
    window.scrollTo(0, 0);
  }

  global.appBack = function () {
    if ($('#sheet').classList.contains('show')) { closeSheet(); return true; }
    if (ui.screen === 'data' || ui.screen === 'nights' || ui.screen === 'detail' || ui.screen === 'emp' || ui.screen === 'routes' || ui.screen === 'report') {
      go(ui.screen === 'detail' ? 'shift' : 'home'); return true;
    }
    if (ui.screen !== 'home') { go('home'); return true; }
    return false;
  };

  /* ---------------- sheets ---------------- */
  function openSheet(html) {
    $('#sheet').innerHTML = html;
    $('#sheetBg').classList.add('show');
    $('#sheet').classList.add('show');
  }
  function closeSheet() {
    $('#sheetBg').classList.remove('show');
    $('#sheet').classList.remove('show');
  }

  /* ---------------- render ---------------- */
  function render() {
    var s = C.getState();
    ui.day = C.computeDay(C.todayISO());
    renderHome(s);
    renderData(s);
    renderNights(s);
    renderShift();
    renderDetail();
    renderVehicles(s);
    renderExport();
    renderAnalytics();
    renderEmp(s);
    renderRoutes(s);
    renderReport();
  }

  function renderHome(s) {
    var banner = $('#demoBanner');
    banner.innerHTML = s.mode === 'demo'
      ? '<div class="demo-banner">دي بيانات تجريبية عشان تشوف البرنامج شغال. أول ما ترفع شيت الموظفين الحقيقي هتتشال لوحدها.</div>' : '';
    var up = s.uploads.employees;
    var lastLine = !up ? 'لسه مرفعتش شيت' : (up.date === ui.day.date ? 'آخر رفع النهاردة' : 'آخر رفع ' + C.arDate(up.date));
    $('#homeDate').innerHTML = C.arDate(ui.day.date) + ' · ' + esc(lastLine);
    var nf = (s.nightFiles || []).filter(function (f) { return f.date === ui.day.date; });
    var sub = $('#homeNightsSub');
    if (sub) {
      sub.textContent = nf.length
        ? (num(nf.length) + ' ملفات سهر النهاردة · ' + num(nf.reduce(function (a, f) { return a + (f.rows || []).length; }, 0)) + ' صف')
        : 'كشف السهر اليومي · ممكن ترفع أكتر من ملف';
    }
    if ($('#homeEmpSub')) $('#homeEmpSub').textContent = num((s.employees || []).length) + ' موظف في القاعدة · ' + num((s.employees || []).filter(function (e) { return !e.area; }).length) + ' من غير خط';
    if ($('#homeReportSub')) { var rp = C.nightReport(ui.day.date, ''); $('#homeReportSub').textContent = (rp.vehicles.length ? (num(rp.vehicles.length) + ' عربية ساهرة · ' + num(rp.riders) + ' راكب · جاهز للطباعة') : 'مفيش كشف سهر النهاردة'); }
    if ($('#homeRoutesSub')) $('#homeRoutesSub').textContent = num((s.routes || []).length) + ' خط · ' + num((s.routes || []).reduce(function (a, r) { return a + ((r.pickups || []).length ? 1 : 0); }, 0)) + ' فيهم نقاط تحميل';
    // الأسطول والحالة من نفس مصدر بيان موقف السيارات
    var fs = C.fleetStatus(ui.day.date);
    var ft = fs.totals || {};
    var inService = (ft.line || 0) + (ft.night || 0) + (ft.both || 0);
    var fleetTotal = fs.rows.length;
    $('#homeShiftSub').textContent = 'اليوم ' + C.WD_AR[C.weekdayOf(ui.day.date)] + ' · ' + num(inService) + ' عربيات شغالة من ' + fleetWord(fleetTotal);
    var over = ui.day.over;
    $('#homeStats').innerHTML =
      '<div class="stat"><div class="n">' + num(inService) + ' من ' + fleetWord(fleetTotal) + '</div><div class="l">عربيات شغالة</div></div>' +
      '<div class="stat good"><div class="n">' + num(ui.day.riders) + '</div><div class="l">راكب</div></div>' +
      '<div class="stat' + (over ? ' bad' : '') + '"><div class="n">' + num(over) + '</div><div class="l">زيادة سعة</div></div>';
  }

  function renderData(s) {
    var e = s.uploads.employees, st = ui.staged || {};
    $('#empFile').textContent = (st.employees && st.employees.fileName) || (e ? (e.fileName + ' · ' + num(e.rows) + ' موظف') : 'xlsx, xls, csv · أسماء وأكواد وخطوط');

    var checks = [];
    function line(cls, txt) { checks.push('<div class="check-line ' + cls + '"><span class="dot">' + (cls === 'bad' ? '!' : (cls === 'warn' ? '!' : '✓')) + '</span><span>' + txt + '</span></div>'); }
    if (st.employees) {
      if (st.employees.fatal) line('bad', 'الشيت: ' + esc(st.employees.fatal));
      else {
        line('', 'الشيت: ' + num(st.employees.rows.length) + ' موظف');
        if (st.employees.missing.length) line('warn', 'ناقص أعمدة: ' + esc(st.employees.missing.join(' · ')) + ' · هتتحسب «غير محدد»');
      }
    } else if (e) line('', 'الشيت المحفوظ: ' + num(e.rows) + ' موظف');
    else line('warn', 'لسه مرفعتش شيت الموظفين');

    var unknown = [], noGeo = 0, known = 0;
    if (st.employees && !st.employees.fatal) {
      var areas = {};
      s.vehicles.forEach(function (v) { v.areas.forEach(function (a) { areas[C.norm(a)] = 1; }); });
      st.employees.rows.forEach(function (r) {
        if (!r.area) return;
        var ga = C.canonArea(r.area);
        if (ga && ga.noBus) return;
        var bound = s.vehicles.some(function (v) {
          return v.areas.some(function (a) { var ca = C.canonArea(a); return !!(ca && ga && ca.name === ga.name) || C.norm(a) === C.norm(r.area); });
        });
        if (!bound && unknown.indexOf(r.area) < 0) unknown.push(r.area);
        if (ga) { known++; if (ga.lat == null) noGeo++; }
      });
      if (unknown.length) line('warn', 'خطوط مش متسجلة في العربيات: ' + esc(unknown.slice(0, 4).join(' · ')) + (unknown.length > 4 ? '…' : ''));
      else line('', 'كل الخطوط مربوطة بعربيات');
      line('', num(known) + ' من ' + num(st.employees.rows.length) + ' موظف خطهم معروف في بيانات أسيوط' + (noGeo ? (' · ' + num(noGeo) + ' على منطقة إحداثياتها مش معروفة') : ''));
      var withArea = st.employees.rows.filter(function (r) { return !!r.area; }).length;
      var noBusN = st.employees.rows.filter(function (r) { return r.noBus; }).length;
      var noRouteN = st.employees.rows.length - withArea + noBusN;
      line('', num(withArea - noBusN) + ' ليهم خط، و' + num(noRouteN) + ' من غير خط · مش داخلين التوزيع');
      var ign = (st.employees.columns || []).filter(function (c) { return c.ignored; });
      if (ign.length) line('', 'عمود ' + esc(ign.map(function (c) { return c.letter; }).join('، ')) + ' · اتجاهل ومش بيتقرا');
      if (st.employees.map && st.employees.map.area != null) {
        line('', 'عمود الخط: ' + esc(C.colLetter(st.employees.map.area)) + ' · عمود الكود: ' + esc(C.colLetter(st.employees.map.code)));
      }
      checks.push('<button class="link-btn" id="editCols" style="margin:2px 0 6px">تعديل الأعمدة</button>');
    }
    $('#dataChecks').innerHTML = checks.join('');
    $('#saveData').disabled = !(st.employees && !st.employees.fatal);
  }

  function mergePreview(saved, staged) {
    var byDate = {};
    saved.forEach(function (f) { (byDate[f.date] = byDate[f.date] || []).push(f); });
    (staged || []).forEach(function (f) { if (!f.fatal) (byDate[f.date] = byDate[f.date] || []).push(f); });
    var conflicts = [], total = 0;
    Object.keys(byDate).forEach(function (d) {
      var map = {};
      byDate[d].forEach(function (f) {
        (f.rows || []).forEach(function (r) {
          var rec = { code: r.code, exit: r.exit, transport: r.transport, dept: r.dept || f.dept || '', file: f.fileName };
          var prev = map[rec.code];
          if (!prev) { map[rec.code] = rec; total++; return; }
          if (prev.exit !== rec.exit || String(prev.transport || '') !== String(rec.transport || '')) {
            conflicts.push({ code: rec.code, a: prev, b: rec, date: d });
          }
        });
      });
    });
    return { conflicts: conflicts, total: total };
  }

  function renderNights(s) {
    var saved = (s.nightFiles || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var html = '';
    if (saved.length) {
      var daysN = {};
      saved.forEach(function (f) { daysN[f.date] = (daysN[f.date] || 0) + 1; });
      html += '<div class="check-line"><span class="dot">✓</span><span>' + num(saved.length) + ' كشف محفوظ في ' + num(Object.keys(daysN).length) + ' يوم · بيتحفظ كتاريخ للتحليل</span></div>';
    }
    if (!saved.length) html = '<div class="empty">لسه مفيش سهرات مرفوعة.</div>';
    saved.forEach(function (f) {
      html += '<div class="exp-row">' +
        '<div style="flex:1;min-width:0"><div class="t">' + esc(f.fileName) + '</div>' +
        '<div class="s">' + C.arDate(f.date) + ' · ' + num((f.rows || []).length) + ' صف · ' + esc(f.dept || 'القسم غير محدد') +
        ' · ' + (f.hours != null ? ('سهر ' + C.arNum(f.hours) + ' ساعة · خروج ' + C.arTime(16 * 60 + Math.round(f.hours * 60))) : ('مفيش ساعات · بنحسب ' + C.arNum(C.DEFAULT_HOURS))) + '</div></div>' +
        '<button class="mini-btn" data-nf-edit="' + f.id + '">تعديل</button>' +
        '<button class="mini-btn pdf" data-nf-del="' + f.id + '">حذف</button></div>';
    });
    $('#nightFilesList').innerHTML = html;

    var staged = ui.stagedNights || [];
    var ch = [];
    staged.forEach(function (f, i) {
      ch.push('<div class="check-line ' + (f.fatal ? 'bad' : '') + '"><span class="dot">' + (f.fatal ? '!' : '✓') + '</span><span>' +
        esc(f.fileName) + ' · ' + num((f.rows || []).length) + ' صف · مطابق ' + num(f.matchedCount || 0) + ' · مش في الشيت ' + num((f.unmatched || []).length) + '</span></div>' +
        '<div style="display:flex;gap:6px;margin:4px 0 10px">' +
        '<input type="date" data-nf-date="' + i + '" value="' + esc(f.date) + '" style="flex:1;min-width:0;border:1px solid var(--line);border-radius:10px;padding:8px;font-size:12px">' +
        '<input type="text" data-nf-dept="' + i + '" value="' + esc(f.dept || '') + '" placeholder="القسم (اختياري)" style="flex:1;min-width:0;border:1px solid var(--line);border-radius:10px;padding:8px;font-size:12px">' +
        '</div><div style="display:flex;gap:6px;margin:0 0 10px">' +
        '<input type="number" step="0.5" min="0" max="24" inputmode="decimal" data-nf-hours="' + i + '" value="' + (f.hours != null ? f.hours : '') + '" placeholder="' + num(C.DEFAULT_HOURS) + ' (افتراضي)" style="flex:1;min-width:0;border:1px solid var(--line);border-radius:10px;padding:8px;font-size:12px">' +
        '<button class="mini-btn pdf" data-nf-drop="' + i + '">شيل</button></div>');
      if (f.hours == null && !f.hasHours && !f.hasExit) {
        ch.push('<div class="check-line warn"><span class="dot">!</span><span>الشيت مفيهوش ساعات · هنحسب ' + num(C.DEFAULT_HOURS) + ' ساعات (خروج ' + C.arTime(16 * 60 + C.DEFAULT_HOURS * 60) + ')، وتقدر تغيّرها من الخانة</span></div>');
      } else if (f.hours != null) {
        ch.push('<div class="check-line"><span class="dot">✓</span><span>وقت الخروج: ' + C.arTime(16 * 60 + Math.round(f.hours * 60)) + ' (' + num(f.hours) + ' ساعة بعد ٤ العصر)</span></div>');
      }
      if (f.unmatched && f.unmatched.length) {
        ch.push('<div class="check-line warn"><span class="dot">!</span><span>أكواد مش في شيت الموظفين: ' +
          f.unmatched.slice(0, 12).map(function (u) { return esc(u.code); }).join('، ') +
          (f.unmatched.length > 12 ? ' … +' + num(f.unmatched.length - 12) : '') +
          ' · الحفظ مسموح وهيتسجلوا «مش في الشيت»</span></div>');
      }
      (f.warnings || []).forEach(function (w) {
        ch.push('<div class="check-line warn"><span class="dot">!</span><span>' + esc(w) + '</span></div>');
      });
    });
    if (!staged.length) ch.push('<div class="check-line"><span class="dot">✓</span><span>مفيش ملفات جديدة مستنية الحفظ</span></div>');
    $('#nightChecks').innerHTML = ch.join('');

    var cf = mergePreview(saved, staged).conflicts;
    $('#nightConflicts').innerHTML = cf.length
      ? cf.slice(0, 6).map(function (c) {
        return '<div class="check-line bad"><span class="dot">!</span><span>كود ' + esc(c.code) + ' في ملفين: ' + esc(c.a.file) + ' و ' + esc(c.b.file) + ' · وقت مختلف</span></div>';
      }).join('') + (cf.length > 6 ? '<div class="note">و ' + num(cf.length - 6) + ' تعارض كمان</div>' : '')
      : '<div class="check-line"><span class="dot">✓</span><span>مفيش تعارض في الأكواد</span></div>';
    $('#saveNights').disabled = !staged.length || staged.every(function (f) { return f.fatal; });
  }

  function plainNum(x) {
    return String(x == null ? '' : x).replace(/[\u0660-\u0669]/g, function (d) { return String('\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'.indexOf(d)); }).replace(/[^\d.]/g, '');
  }

  function chipFor(flag, extra) {
    if (flag === 'over') return '<span class="chip bad">زيادة عن السعة' + (extra ? ' +' + num(extra) : '') + '</span>';
    if (flag === 'seven') return '<span class="chip amber">العربية ٧ راكب</span>';
    if (flag === 'moved') return '<span class="chip grey">فاضية · مش محتاجة</span>';
    if (flag === 'empty') return '<span class="chip grey">فاضية · مش محتاجة</span>';
    return '<span class="chip ok">عربية الخط</span>';
  }

  function runChip(count, seats, noSheet) {
    if (noSheet) return '<span class="chip grey">مفيش كشف سهر</span>';
    if (!count) return '<span class="chip grey">فاضية</span>';
    if (count > seats) return '<span class="chip bad">زيادة ' + num(count - seats) + '</span>';
    return '<span class="chip ok">عربية الخط</span>';
  }

  function renderShift() {
    var day = ui.day;
    $('#shiftDate').textContent = C.arDate(day.date);
    var nightStat = day.hasNightSheet
      ? '<div class="stat"><div class="n">' + num(day.night.totals.riders) + '</div><div class="l">خروج السهر</div></div>'
      : '<div class="stat"><div class="n">—</div><div class="l">مفيش كشف سهر لليوم</div></div>';
    var overStat = day.over
      ? '<div class="stat bad"><div class="n">' + num(day.over) + ' عربية</div><div class="l">زيادة عن السعة (+' + num(day.overRiders) + ' راكب)</div></div>'
      : '<div class="stat"><div class="n">٠</div><div class="l">زيادة عن السعة</div></div>';
    $('#shiftStats').innerHTML =
      '<div class="stat"><div class="n">' + num(day.pm.totals.riders) + '</div><div class="l">٤ العصر</div></div>' +
      nightStat + overStat;

    var mi = day.meals || C.mealsInfo(day);
    $('#shiftMeals').innerHTML = !day.hasNightSheet
      ? '<div class="card" style="padding:10px 14px"><div class="check-line"><span class="dot">✓</span><span>مفيش كشف سهر لليوم · الوجبات هتتحسب لما ترفع الكشف</span></div></div>'
      : (mi.known
      ? '<div class="card" style="padding:10px 14px"><div class="toggle-row"><span class="t">وجبات النهاردة</span><span class="pill" style="margin-inline-start:auto;font-size:13px">' + num(mi.total) + '</span></div><div class="s" style="font-size:11.5px;color:var(--muted);margin-top:4px">' + num(mi.eligible) + ' موظف مستحق · من ' + num(mi.threshold) + ' ساعة سهر</div></div>'
      : '<div class="card" style="padding:10px 14px"><div class="check-line warn"><span class="dot">!</span><span>حد الوجبة مش محدد · حدده من التحليلات عشان الوجبات تتحسب</span></div></div>');

    var html = '';
    day.pm.cards.forEach(function (pmCard) {
      var nightCard = null;
      day.night.cards.forEach(function (nc) { if (nc.v.id === pmCard.v.id) nightCard = nc; });
      var nCount = nightCard ? nightCard.count : 0;
      var noNight = !day.hasNightSheet;
      var bothEmpty = pmCard.count === 0 && nCount === 0;
      html += '<div class="veh-card" data-veh="' + pmCard.v.id + '">' +
        '<div class="h"><span class="nm">' + esc(pmCard.v.name) + '</span><span class="seats">· ' + num(pmCard.v.seats) + ' مقعد</span></div>' +
        '<div class="route">' + esc(pmCard.v.areas.join(' / ')) + '</div>' +
        '<div class="counts">' +
        '<div class="count-box"><div class="l">٤ العصر</div><div class="v">' + num(pmCard.count) + ' <small>/ ' + num(pmCard.v.seats) + '</small></div><div style="margin-top:6px">' + runChip(pmCard.count, pmCard.v.seats, false) + '</div></div>' +
        '<div class="count-box"><div class="l">خروج السهر</div><div class="v">' + num(nCount) + ' <small>/ ' + num(pmCard.v.seats) + '</small></div><div style="margin-top:6px">' + runChip(nCount, pmCard.v.seats, noNight) + '</div></div>' +
        '</div>' +
        (bothEmpty
          ? '<div class="route" style="color:var(--muted)">مش محتاجة تتحرك · اقتراح: إلغاء الرحلة</div>' : '') +
        (pmCard.note ? '<div class="route" style="color:var(--green)">٤ العصر · ' + esc(pmCard.note) + '</div>' : '') +
        (nightCard && nightCard.note ? '<div class="route" style="color:var(--green)">السهر · ' + esc(nightCard.note) + '</div>' : '') +
        '</div>';
    });
    if (day.night.seven && day.night.seven.count > 0 || (day.pm.seven && day.pm.seven.count > 0)) {
      var sv = day.pm.seven || day.night.seven;
      var pmS = day.pm.seven ? day.pm.seven.count : 0, nS = day.night.seven ? day.night.seven.count : 0;
      var info = [];
      [day.pm.seven, day.night.seven].forEach(function (sc) {
        if (!sc || !sc.info) return;
        sc.info.forEach(function (x) {
          var hit = null;
          info.forEach(function (y) { if (!hit && y.route === x.route) hit = y; });
          if (hit) { hit.n += x.n; } else info.push({ route: x.route, n: x.n, why: x.why });
        });
      });
      var infoLines = info.map(function (x) {
        return '<div class="route" style="color:#B3261E">زيادة من خط ' + esc(x.route) + ': ' + num(x.n) + ' راكب · ' + esc(x.why) + ' · الخط كامل ومفيش عربية أكبر فيها مكان</div>';
      }).join('');
      html += '<div class="veh-card" data-veh="' + sv.v.id + '">' +
        '<div class="h"><span class="nm">' + esc(sv.v.name) + '</span><span class="seats">· ' + num(sv.v.seats) + ' مقاعد</span></div>' +
        '<div class="route">' + esc([].concat(day.pm.seven ? day.pm.seven.servedRoutes : [], day.night.seven ? day.night.seven.servedRoutes : []).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(' / ') || 'طوارئ') + '</div>' +
        '<div class="counts">' +
        '<div class="count-box"><div class="l">٤ العصر</div><div class="v">' + num(pmS) + ' <small>/ ' + num(sv.v.seats) + '</small></div><div style="margin-top:6px">' + runChip(pmS, sv.v.seats, false) + '</div></div>' +
        '<div class="count-box"><div class="l">خروج السهر</div><div class="v">' + num(nS) + ' <small>/ ' + num(sv.v.seats) + '</small></div><div style="margin-top:6px">' + runChip(nS, sv.v.seats, !day.hasNightSheet) + '</div></div>' +
        '</div>' + infoLines +
        '<div style="margin-top:6px"><span class="chip ' + (info.length ? 'bad' : 'amber') + '">' + (info.length ? 'زيادة سعة · مش طوارئ' : 'العربية ٧ راكب · طوارئ') + '</span></div></div>';
    }
    if (day.noRoute) {
      html = '<div class="card"><div class="check-line"><span class="dot">✓</span><span>' + num(day.noRoute) + ' موظف مالهمش خط في الشيت · مش داخلين التوزيع</span></div></div>' + html;
    }
    if (day.pm.unmapped.length || day.night.unmapped.length) {
      html += '<div class="card"><div class="check-line warn"><span class="dot">!</span><span>' +
        num(day.pm.unmapped.length + day.night.unmapped.length) + ' موظف خطهم مش مربوط بعربية. راجع شاشة العربيات.</span></div></div>';
    }
    if (day.unmatchedNight && day.unmatchedNight.length) {
      html = '<div class="card"><div class="check-line warn"><span class="dot">!</span><span>' +
        num(day.unmatchedNight.length) + ' كود في كشوف السهر مش في شيت الموظفين (' +
        day.unmatchedNight.slice(0, 6).map(function (u) { return esc(u.code); }).join('، ') +
        (day.unmatchedNight.length > 6 ? ' …' : '') + ') · مش داخلين التوزيع</span></div></div>' + html;
    }
    var defCount = 0;
    day.night.cards.forEach(function (c) { c.riders.forEach(function (r) { if (r.hoursDefault) defCount++; }); });
    if (day.night.seven) day.night.seven.riders.forEach(function (r) { if (r.hoursDefault) defCount++; });
    if (defCount) {
      html = '<div class="card"><div class="check-line warn"><span class="dot">!</span><span>' +
        num(defCount) + ' موظف محسوب على ' + num(C.DEFAULT_HOURS) + ' ساعات سهر (الشيت مفيهوش ساعات) · الخروج ' +
        C.arTime(16 * 60 + C.DEFAULT_HOURS * 60) + '</span></div></div>' + html;
    }
    if (day.conflicts && day.conflicts.length) {
      html = '<div class="card"><div class="check-line bad"><span class="dot">!</span><span>' +
        num(day.conflicts.length) + ' كود جاي في أكتر من ملف سهر بوقت مختلف. شوف شاشة رفع السهرات.</span></div></div>' + html;
    }
    $('#shiftCards').innerHTML = html;
  }

  function renderDetail() {
    var day = ui.day;
    var v = C.vehicleById(ui.detail.veh);
    if (!v) { v = C.getState().vehicles[0]; ui.detail.veh = v.id; }
    var run = ui.detail.run;
    var r = day[run];
    var card = null;
    if (v.kind === 'seven') card = r.seven;
    else r.cards.forEach(function (c) { if (c.v.id === v.id) card = c; });

    $('#detailName').textContent = v.name;
    $('#detailSeats').textContent = '· ' + num(v.seats) + ' مقعد';
    var routeTxt = v.kind === 'seven' ? 'طوارئ · أي خط' : v.areas.join(' / ');
    $('#detailRoute').textContent = routeTxt + (v.driver ? ' · السواق: ' + v.driver : '');

    var btns = document.querySelectorAll('#detailSeg button');
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('on', btns[i].getAttribute('data-run') === run);

    var riders = card ? card.riders : [];
    var html = '';
    if (card && card.movedToSeven) {
      html += '<div class="empty">الركاب اتحولوا للعربية ٧ راكب في ' + (run === 'pm' ? '٤ العصر' : 'السهر') + '.<br>اضغط على العربية ٧ راكب تشوفهم.</div>';
    } else if (!riders.length) {
      html += '<div class="empty">مفيش ركاب في العربية دي في ' + (run === 'pm' ? '٤ العصر' : 'خروج السهر') + '.</div>';
    } else {
      riders.forEach(function (r2, idx) {
        var exitTxt = run === 'pm' ? '٤:٠٠ م' : C.arExit(r2.exit);
        html += '<div class="rider" data-code="' + esc(r2.code) + '">' +
          '<div class="idx">' + num(idx + 1) + '</div>' +
          '<div><div class="nm">' + esc(r2.name) + '</div><div class="cd">كود ' + esc(r2.code) + '</div></div>' +
          '<div class="meta"><b>' + esc(r2.pickup || r2.area || '—') + '</b><br>' + exitTxt + '</div></div>';
      });
      html += '<div class="more-line">' + num(riders.length) + ' راكب · دوس على الراكب تنقله لعربية تانية</div>';
    }
    $('#detailList').innerHTML = html;
  }

  function renderVehicles(s) {
    var sw = $('#sevenSwitch');
    sw.classList.toggle('on', !!s.sevenEnabled);
    var html = '';
    s.vehicles.forEach(function (v) {
      var prices = (v.shiftPrice || v.nightPrice)
        ? 'وردية ' + num(v.shiftPrice || 0) + ' · سهر ' + num(v.nightPrice || 0)
        : 'من غير سعر';
      html += '<div class="veh-row">' +
        '<div class="num">' + num(v.seats) + '</div>' +
        '<div style="flex:1;min-width:0"><div class="t">' + esc(v.name) + (v.kind === 'seven' ? (s.sevenEnabled ? '' : ' (مقفولة)') : '') + '</div>' +
        '<div class="s">' + esc(v.kind === 'seven' ? 'طوارئ · أي خط' : v.areas.join(' / ')) + '</div>' +
        '<div class="s">' + esc(v.driver ? 'السواق: ' + v.driver + ' · ' : '') + prices + '</div></div>' +
        '<button class="edit" data-edit="' + v.id + '">تعديل</button></div>';
    });
    $('#vehicleRows').innerHTML = html;

    var gHtml = '';
    C.geoAreas().forEach(function (a) {
      var coords = a.lat != null ? (C.arNum(Math.abs(a.lat).toFixed(3)) + '° شمال · ' + C.arNum(Math.abs(a.lon).toFixed(3)) + '° شرق') : 'إحداثيات مش معروفة';
      gHtml += '<div class="exp-row"><div style="flex:1;min-width:0"><div class="t">' + esc(a.name) + '</div>' +
        '<div class="s">' + esc(a.kind) + ' · ' + coords + (a.approx ? ' · تقريبي' : '') + '</div></div>' +
        (a.lat != null ? '<span class="pill">✓</span>' : '<span class="pill red">!</span>') + '</div>';
    });
    var stl = $('#storageLine');
    if (stl) { var si = C.storageInfo(); stl.textContent = 'البيانات: ' + num(si.keys) + ' ملف · ' + si.where; }
    var gbox = $('#geoList');
    if (gbox) gbox.innerHTML = gHtml;
  }

  function renderExport() {
    var day = ui.day, s = C.getState();
    var html = '';
    s.vehicles.forEach(function (v) {
      var pm = day.pm.cards.filter(function (c) { return c.v.id === v.id; })[0];
      var nc = day.night.cards.filter(function (c) { return c.v.id === v.id; })[0];
      if (v.kind === 'seven') { pm = day.pm.seven; nc = day.night.seven; }
      var count = (pm ? pm.count : 0) + (nc ? nc.count : 0);
      if (!count) return;
      html += '<div class="exp-row">' +
        '<div style="flex:1;min-width:0"><div class="t">' + esc(v.name) + '</div>' +
        '<div class="s">' + num(count) + ' راكب · ' + esc(v.kind === 'seven' ? 'طوارئ' : v.areas.slice(0, 2).join(' / ')) + '</div></div>' +
        '<button class="mini-btn pdf" data-pdf="' + v.id + '">PDF</button>' +
        '<button class="mini-btn" data-xlsx="' + v.id + '">Excel</button></div>';
    });
    $('#exportRows').innerHTML = html || '<div class="empty">مفيش ركاب النهاردة.</div>';
    $('#exportNote').textContent = 'ملف PDF وإكسل لكل عربية بخطها وركابها.';
  }

  function renderAnalytics() {
    var day = ui.day;
    var occ = C.occupancyRows(day);
    var avgOcc = occ.length ? Math.round(occ.reduce(function (a, r) { return a + r.pct; }, 0) / occ.length) : 0;
    var cost = C.costSummary(day);
    var preds = C.predictions(day);
    var learn = C.learningStatus();

    $('#anKpi').innerHTML =
      '<div class="kpi" style="display:contents"><div class="k"><div class="v">' + num(avgOcc) + '٪</div><div class="l">متوسط الإشغال</div></div>' +
      '<div class="k"><div class="v">' + (cost.known ? num(cost.today) : '—') + '</div><div class="l">توفير النهاردة</div></div>' +
      '<div class="k"><div class="v">' + num(day.night.totals.riders) + '</div><div class="l">سهر النهاردة</div></div></div>';

    var occHtml = '';
    if (!occ.length) occHtml = '<div class="empty">مفيش بيانات.</div>';
    occ.forEach(function (r) {
      var cls = r.pct > 100 ? 'red' : (r.pct > 90 ? 'amber' : '');
      occHtml += '<div class="bar-row"><div class="h"><b>' + esc(r.name) + '</b><span>' + num(r.count) + '/' + num(r.seats) + ' · ' + num(r.pct) + '٪</span></div>' +
        '<div class="bar"><i class="' + cls + '" style="width:' + Math.min(100, r.pct) + '%"></i></div></div>';
    });
    $('#anOccupancy').innerHTML = occHtml;

    var costHtml;
    if (!cost.known) {
      costHtml = '<div class="warn-box">مفيش أسعار للعربيات لسه. ارفع شيت الأسعار أو اكتب السعر في شاشة العربيات عشان نحسب التوفير.</div>';
    } else {
      costHtml =
        '<div class="bar-row"><div class="h"><b>تكلفة النهاردة</b><span>' + num(cost.actual) + '</span></div></div>' +
        '<div class="bar-row"><div class="h"><b>لو شغلنا كل عربيات الخطوط</b><span>' + num(cost.full) + '</span></div></div>' +
        '<div class="stats" style="margin-top:8px">' +
        '<div class="stat good"><div class="n">' + num(cost.today) + '</div><div class="l">توفير النهاردة</div></div>' +
        '<div class="stat good"><div class="n">' + num(cost.week) + '</div><div class="l">توفير الأسبوع</div></div>' +
        '<div class="stat good"><div class="n">' + num(cost.month) + '</div><div class="l">شهر تقديري</div></div></div>' +
        '<div class="note" style="text-align:start;margin-top:8px">' +
        'الأسبوع = ' + num(cost.today) + ' × ' + num(7) + ' · الشهر = ' + num(cost.today) + ' × ' + num(C.MONTHLY_WORK_DAYS) + ' يوم شغل' +
        (C.getState().mode === 'demo' ? ' · الأسعار تجريبية' : '') + '</div>';
    }
    $('#anCost').innerHTML = costHtml;

    var mi = day.meals || C.mealsInfo(day);
    var mHtml = mi.known
      ? '<div class="stats" style="margin-bottom:8px"><div class="stat good"><div class="n">' + num(mi.total) + '</div><div class="l">وجبات النهاردة</div></div>' +
        '<div class="stat"><div class="n">' + num(mi.eligible) + '</div><div class="l">موظف مستحق</div></div>' +
        '<div class="stat"><div class="n">' + num(mi.threshold) + '</div><div class="l">حد الوجبة (ساعة)</div></div></div>' +
        Object.keys(mi.byDept).sort(function (a, b) { return mi.byDept[b] - mi.byDept[a]; }).map(function (d) {
          return '<div class="bar-row"><div class="h"><b>' + esc(d) + '</b><span>' + num(mi.byDept[d]) + ' وجبة</span></div></div>';
        }).join('') +
        '<div class="note" style="text-align:start;margin-top:6px">اللي بيسهر ' + num(mi.threshold) + ' ساعات أو أكتر بتتحسب له ' + num(mi.per) + ' وجبة.</div>'
      : '<div class="warn-box">حد الوجبة مش محدد. حدد بعد كام ساعة سهر تتحسب الوجبة تحت، وكل حاجة هتتحسب على الأساس ده.</div>';
    $('#anMeals').innerHTML = mHtml;
    if ($('#mealThreshold')) $('#mealThreshold').value = mi.threshold != null ? mi.threshold : '';
    if ($('#mealsPer')) $('#mealsPer').value = mi.per;

    var dr = C.deptRows(day);
    var dHtml = '';
    if (!dr.length) dHtml = '<div class="empty">مفيش سهر النهاردة.</div>';
    dr.forEach(function (r) {
      var max = Math.max.apply(null, r.series.concat([r.count, 1]));
      var trend = r.series.map(function (v, i) {
        return '<i class="' + (i === r.series.length - 1 ? 'last' : '') + '" style="height:' + Math.max(8, Math.round(v / max * 100)) + '%"></i>';
      }).join('');
      dHtml += '<div class="bar-row"><div class="h"><b>' + esc(r.name) + '</b><span>' + num(r.count) + ' · ' + num(r.pct) + '٪</span></div>' +
        '<div class="bar"><i style="width:' + r.pct + '%"></i></div><div class="trend">' + trend + '</div></div>';
    });
    if (day.avgHours != null) dHtml += '<div class="note" style="text-align:start;margin-top:6px">متوسط مدة السهر: <b>' + C.arNum(day.avgHours) + ' ساعة</b> · متوسط الخروج ' + C.arExit(day.avgExit) + '</div>';
    $('#anDepts').innerHTML = dHtml;

    var rp = C.repeatRows(6);
    var rHtml = '';
    if (!rp.length) rHtml = '<div class="empty">مفيش تكرار لسه. محتاج يومين سهر على الأقل.</div>';
    rp.forEach(function (r) {
      rHtml += '<div class="exp-row"><div style="flex:1"><div class="t">' + esc(r.name) + '</div>' +
        '<div class="s">كود ' + esc(r.code) + (r.lastExit != null ? ' · آخر خروج ' + C.arTime(r.lastExit) : '') + '</div></div>' +
        '<span class="pill">' + num(r.nights) + ' ليالي</span></div>';
    });
    $('#anRepeat').innerHTML = rHtml;

    var pHtml = '';
    if (!preds.rows.length) pHtml = '<div class="empty">محتاج شيتات أكتر عشان التوقع.</div>';
    else {
      pHtml += '<div class="note" style="text-align:start;margin:0 0 8px">توقع ' + C.arDate(preds.date) + ' على ' + num(preds.days) + ' يوم من نفس اليوم</div>';
      preds.rows.forEach(function (r) {
        pHtml += '<div class="bar-row"><div class="h"><b>' + esc(r.name) + '</b><span>~' + num(r.avg) + ' موظف</span></div>' +
          '<div class="bar"><i style="width:' + Math.min(100, r.avg * 5) + '%"></i></div></div>';
      });
    }
    $('#anPredict').innerHTML = pHtml;
    $('#anLearn').innerHTML = '<b>التعلم:</b> ' + num(learn.days) + ' يوم محفوظ · ' + num(learn.overrides) + ' تعديل اتعلمه منك' +
      '<br>الأرقام دي تقدير مبني على الشيتات اللي رفعتها، مش أكيد، ودقتها بتزيد كل يوم.';

    var riskHtml = '';
    if (!preds.risk || !preds.risk.length) riskHtml = '<div class="check-line"><span class="dot">✓</span><span>مفيش خط في خطر زيادة سعة الأيام الجاية.</span></div>';
    else preds.risk.forEach(function (r) {
      riskHtml += '<div class="check-line warn"><span class="dot">!</span><span><b>' + esc(r.name) + '</b>: السهر زاد ' + num(r.trend) + ' راكب في اليوم، والمتوقع ' + num(r.proj) + ' على ' + num(r.seats) + ' مقعد.</span></div>';
    });
    $('#anRisk').innerHTML = riskHtml;
  }

  /* ---------------- uploads ---------------- */
  function guessDate(name) {
    var m = String(name).match(/(20\d{2})[-_\/.](\d{1,2})[-_\/.](\d{1,2})/);
    if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    m = String(name).match(/(\d{1,2})[-_\/.](\d{1,2})[-_\/.](20\d{2})/);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    return null;
  }

  function columnSelect(key, label, parsed, map) {
    var opts = '<option value="">· مش موجود ·</option>';
    parsed.columns.forEach(function (c) {
      if (c.ignored) return;
      var sel = (map[key] === c.idx) ? ' selected' : '';
      var sample = c.samples.length ? (' · ' + c.samples.slice(0, 2).join(' / ')) : '';
      opts += '<option value="' + c.idx + '"' + sel + '>' + esc(c.letter + ' · ' + (c.header || 'من غير عنوان') + sample) + '</option>';
    });
    return '<div class="field"><label>' + label + '</label>' +
      '<select id="col-' + key + '" style="width:100%;border:1px solid var(--line);border-radius:11px;padding:11px 12px;font-size:13px;background:#FAFCFB">' + opts + '</select></div>';
  }

  function openColumnSheet(parsed) {
    var m = parsed.map || {};
    var areaish = (parsed.columns || []).filter(function (c) {
      if (c.idx === m.area || c.ignored || !c.samples.length) return false;
      var hit = c.samples.filter(function (x) { return !!C.canonArea(x); }).length;
      return hit >= 1 && hit >= c.samples.length - 1;
    });
    var areaHint = areaish.length ? '<div class="note" style="text-align:start;margin:0 0 10px">فيه عمود تاني فيه أسماء مناطق: ' + areaish.map(function (c) { return esc(c.letter + ' · ' + (c.header || 'من غير عنوان')); }).join('، ') + ' — لو ده الخط الفعلي اختاره من «عمود الخط».</div>' : '';
    openSheet('<h3>تأكيد الأعمدة</h3>' + areaHint +
      '<div class="note" style="text-align:start;margin:0 0 10px">دي الأعمدة اللي البرنامج لاقاها في الشيت. عدّل لو غلط، والاختيار هيتحفظ ويتطبق على الملفات الجاية.</div>' +
      columnSelect('code', 'عمود الكود', parsed, m) +
      columnSelect('name', 'عمود الاسم', parsed, m) +
      columnSelect('area', 'عمود الخط', parsed, m) +
      columnSelect('dept', 'عمود القسم', parsed, m) +
      columnSelect('pickup', 'عمود نقطة الالتقاء', parsed, m) +
      columnSelect('nightFlag', 'عمود السهرة', parsed, m) +
      columnSelect('job', 'عمود الوظيفة', parsed, m) +
      columnSelect('nightArea', 'عمود خط السهر', parsed, m) +
      columnSelect('note', 'عمود الملاحظات', parsed, m) +
      '<div class="sheet-actions"><button class="btn-solid" id="col-ok">تأكيد وقراءة</button>' +
      '<button class="btn-ghost" style="margin-top:0" id="col-cancel">إلغاء</button></div>');
    $('#col-cancel').onclick = closeSheet;
    $('#col-ok').onclick = function () {
      var map = {};
      ['code', 'name', 'area', 'dept', 'pickup', 'nightFlag', 'job', 'nightArea', 'note'].forEach(function (k) {
        var el = $('#col-' + k);
        var v = el ? el.value : '';
        map[k] = v === '' ? null : +v;
      });
      var s = C.getState();
      s.employeeMap = map;
      s.employeeSheet = parsed.sheet;
      C.saveState();
      var re = C.parseEmployees(new Uint8Array(ui.empBytes), parsed.fileName, map);
      ui.staged = ui.staged || {};
      ui.staged.employees = re;
      ui.lastEmpParse = re;
      closeSheet();
      if (re.fatal) toast(re.fatal); else toast('اتقرأ ' + re.rows.length + ' موظف');
      render();
    };
  }

  function handleEmpFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        ui.empBytes = reader.result;
        ui.staged = ui.staged || {};
        var parsed = C.parseEmployees(new Uint8Array(reader.result), file.name);
        ui.staged.employees = parsed;
        ui.lastEmpParse = parsed;
        if (ui.screen !== 'data') go('data'); else render();
        if (!parsed.columns || !parsed.columns.length) { toast(parsed.fatal || 'مش عارف أقرا الشيت'); return; }
        openColumnSheet(parsed);
      } catch (e) {
        var msg = (e && e.message) ? String(e.message) : '';
        if (/مش اتحملت/.test(msg)) toast(msg);
        else if (/password|encrypt/i.test(msg)) toast('الملف متحمي بكلمة سر. شيل الحماية من إكسل وجرب تاني.');
        else if (/zip|corrupt|unsupported|End of data|Bad|Invalid/i.test(msg)) toast('الملف مش مقروء كملف إكسل. اتأكد إنه الملف الصح وانه مقفول من إكسل.');
        else toast('مش عارف أقرا الملف: ' + (msg || 'خطأ'));
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function handleNightFiles(list) {
    var files = Array.prototype.slice.call(list || []);
    if (!files.length) return;
    var pending = files.length;
    files.forEach(function (file) {
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var res = C.parseOvernight(new Uint8Array(reader.result), file.name);
          res.date = res.workbookDate || guessDate(file.name) || C.todayISO();
          res.dept = res.dept || '';
          C.inspectNightImport(res, C.getState().employees || []);
          (ui.stagedNights = ui.stagedNights || []).push(res);
          if (res.fatal) toast(file.name + ': ' + res.fatal);
        } catch (e) {
          toast('مش عارف أقرا ' + file.name);
        }
        if (--pending === 0) { if (ui.screen !== 'nights') go('nights'); else render(); }
      };
      reader.readAsArrayBuffer(file);
    });
  }

  function saveData() {
    var s = C.getState(), st = ui.staged || {};
    if (!st.employees || st.employees.fatal) { toast('مفيش شيت جديد'); return; }
    if (s.mode === 'demo') { s.history = []; s.overrides = []; }
    s.mode = 'real';
    s.employees = st.employees.rows;
    s.uploads.employees = { fileName: st.employees.fileName, date: C.todayISO(), rows: st.employees.rows.length };
    ui.staged.employees = null;
    (ui.stagedNights || []).forEach(function (f) { if (!f.fatal) C.inspectNightImport(f, s.employees); });
    C.saveState();
    C.recordHistory(C.computeDay(C.todayISO()));
    toast('اتحفظ');
    go('shift');
  }

  function saveNights() {
    var staged = ui.stagedNights || [];
    if (!staged.length) { toast('مفيش ملفات'); return; }
    var dates = {};
    staged.forEach(function (f) {
      if (f.fatal) return;
      C.addNightFile({ fileName: f.fileName, date: f.date, dept: f.dept || '', hours: f.hours != null ? f.hours : null, rows: f.rows });
      dates[f.date] = 1;
    });
    ui.stagedNights = [];
    Object.keys(dates).forEach(function (d) { C.recordHistory(C.computeDay(d)); });
    toast('اتحفظ ' + staged.length + ' ملف');
    go('shift');
  }

  function editNightFile(id) {
    var s = C.getState();
    var f = (s.nightFiles || []).filter(function (x) { return x.id === id; })[0];
    if (!f) return;
    openSheet('<h3>' + esc(f.fileName) + '</h3>' +
      '<div class="field"><label>تاريخ السهر</label><input id="nf-date" type="date" value="' + esc(f.date) + '"></div>' +
      '<div class="field"><label>القسم</label><input id="nf-dept" value="' + esc(f.dept || '') + '" placeholder="اسم القسم"><div class="hint">لو الشيت فيه عمود قسم، العمود هو اللي بيتحسب.</div></div>' +
      '<div class="field"><label>عدد ساعات السهر</label><input id="nf-hours" type="number" step="0.5" min="0" max="24" inputmode="decimal" value="' + (f.hours != null ? f.hours : '') + '"><div class="hint">وقت الخروج = ٤ العصر + عدد الساعات. لو الشيت فيه عمود ساعات أو وقت خروج، العمود هو اللي بيتحسب.</div></div>' +
      '<div class="sheet-actions"><button class="btn-solid" id="nf-save">حفظ</button><button class="btn-ghost" style="margin-top:0" id="nf-cancel">إلغاء</button></div>');
    $('#nf-cancel').onclick = closeSheet;
    $('#nf-save').onclick = function () {
      var hv = $('#nf-hours').value === '' ? null : parseFloat($('#nf-hours').value);
      C.updateNightFile(id, {
        date: $('#nf-date').value || f.date,
        dept: $('#nf-dept').value.trim(),
        hours: (hv != null && isFinite(hv) && hv > 0) ? hv : null
      });
      closeSheet(); C.recordHistory(C.computeDay(C.todayISO())); render(); toast('اتحفظ');
    };
  }

  /* ---------------- vehicle edit ---------------- */
  function editVehicle(id) {
    var v = C.vehicleById(id);
    if (!v) return;
    openSheet(
      '<h3>تعديل ' + esc(v.name) + '</h3>' +
      '<div class="field"><label>اسم العربية</label><input id="f-name" value="' + esc(v.name) + '"></div>' +
      '<div class="field"><label>عدد المقاعد</label><input id="f-seats" type="number" inputmode="numeric" value="' + v.seats + '"></div>' +
      '<div class="field"><label>السواق</label><input id="f-driver" value="' + esc(v.driver || '') + '" placeholder="اسم السواق"></div>' +
      '<div class="field"><label>سعر الوردية</label><input id="f-shift" type="number" inputmode="numeric" value="' + (v.shiftPrice || 0) + '"><div class="hint">جنيه في الوردية</div></div>' +
      '<div class="field"><label>سعر السهر</label><input id="f-night" type="number" inputmode="numeric" value="' + (v.nightPrice || 0) + '"><div class="hint">جنيه في ليلة السهر</div></div>' +
      (v.kind === 'seven' ? '' : '<div class="field"><label>الخطوط (افصل بينهم بفاصلة)</label><input id="f-areas" value="' + esc(v.areas.join('، ')) + '"></div>') +
      '<div class="sheet-actions"><button class="btn-solid" id="f-save">حفظ</button><button class="btn-ghost" style="margin-top:0" id="f-cancel">إلغاء</button></div>'
    );
    $('#f-cancel').onclick = closeSheet;
    $('#f-save').onclick = function () {
      var s = C.getState();
      v.name = $('#f-name').value.trim() || v.name;
      v.seats = Math.max(1, parseInt(String($('#f-seats').value).replace(/[^\d]/g, ''), 10) || v.seats);
      v.driver = $('#f-driver').value.trim();
      v.shiftPrice = parseInt(String($('#f-shift').value).replace(/[^\d]/g, ''), 10) || 0;
      v.nightPrice = parseInt(String($('#f-night').value).replace(/[^\d]/g, ''), 10) || 0;
      if (v.kind !== 'seven' && $('#f-areas')) {
        v.areas = $('#f-areas').value.split(/[,،]/).map(function (x) { return x.trim(); }).filter(Boolean);
      }
      C.saveState();
      closeSheet();
      render();
      toast('اتحفظ');
    };
  }

  function moveRiderSheet(code) {
    var day = ui.day, run = ui.detail.run;
    var s = C.getState();
    var from = C.vehicleById(ui.detail.veh);
    var opts = s.vehicles.filter(function (v) { return v.id !== ui.detail.veh; });
    var html = '<h3>تنقله لعربية تانية</h3><div class="note" style="text-align:start;margin:0 0 10px">التعديل بيتحفظ والبرنامج بيطبقه تاني في نفس اليوم من الأسبوع.</div>';
    opts.forEach(function (v) {
      html += '<button class="row-btn" data-move="' + v.id + '"><span class="ic"><svg><use href="#ic-bus"/></svg></span>' +
        '<span><span class="t">' + esc(v.name) + '</span><span class="s">' + num(v.seats) + ' مقعد · ' + esc(v.kind === 'seven' ? 'طوارئ' : v.areas.slice(0, 2).join(' / ')) + '</span></span></button>';
    });
    html += '<button class="btn-ghost" id="mv-cancel">إلغاء</button>';
    openSheet(html);
    $('#mv-cancel').onclick = closeSheet;
    var btns = document.querySelectorAll('#sheet [data-move]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].onclick = function () {
        C.moveRider(day.date, run, code, this.getAttribute('data-move'));
        closeSheet();
        render();
        toast('اتنقل واتعلم التعديل');
      };
    }
  }

  /* ---------------- export wiring ---------------- */
  function bytesToB64(bytes) {
    var chunk = 0x8000, out = '';
    for (var i = 0; i < bytes.length; i += chunk) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(out);
  }

  function deliver(name, mime, bytes, target) {
    var b64 = bytesToB64(bytes);
    try {
      if (global.And && global.And.shareFile && target) {
        global.And.shareFile(name, mime, b64, target);
        return;
      }
      if (global.And && global.And.saveFile) {
        var res = global.And.saveFile(name, mime, b64);
        toast(res && res.indexOf('ok') === 0 ? ('اتحفظ في التنزيلات: ' + name) : ('مشكلة في الحفظ: ' + res));
        return;
      }
    } catch (e) { }
    // browser preview fallback
    var bin = atob(b64), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    var blob = new Blob([arr], { type: mime });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    toast('اتنزل: ' + name);
  }

  function busy(btn, on, label) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.innerHTML; btn.innerHTML = '<span class="spin"></span> ' + (label || 'بيتجهز'); btn.disabled = true; }
    else { btn.innerHTML = btn.dataset.label || btn.innerHTML; btn.disabled = false; }
  }

  function doVehiclePdf(id, btn) {
    busy(btn, true);
    setTimeout(function () {
      global.Exporter.vehiclePdf(ui.day, id).then(function (res) {
        busy(btn, false);
        deliver(res.name, 'application/pdf', res.bytes);
      }).catch(function (e) { busy(btn, false); toast('فشل التصدير: ' + (e && e.message ? e.message : e)); });
    }, 30);
  }
  function doVehicleXlsx(id, btn) {
    try {
      var res = global.Exporter.vehicleXlsx(ui.day, id);
      deliver(res.name, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', res.bytes);
    } catch (e) { toast('فشل التصدير: ' + (e && e.message ? e.message : e)); }
  }

  /* ---------------- events ---------------- */
  function bind() {
    document.body.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-go]');
      if (t) { go(t.getAttribute('data-go')); return; }
      var nfDel = ev.target.closest('[data-nf-del]');
      if (nfDel) {
        C.removeNightFile(nfDel.getAttribute('data-nf-del'));
        C.recordHistory(C.computeDay(C.todayISO()));
        render(); toast('اتشال'); return;
      }
      var nfEdit = ev.target.closest('[data-nf-edit]');
      if (nfEdit) { editNightFile(nfEdit.getAttribute('data-nf-edit')); return; }
      var nfDrop = ev.target.closest('[data-nf-drop]');
      if (nfDrop) { ui.stagedNights.splice(+nfDrop.getAttribute('data-nf-drop'), 1); render(); return; }
      var card = ev.target.closest('[data-veh]');
      if (card && ui.screen === 'shift') { go('detail', { veh: card.getAttribute('data-veh') }); return; }
      var rider = ev.target.closest('[data-code]');
      if (rider && ui.screen === 'detail') { moveRiderSheet(rider.getAttribute('data-code')); return; }
      var edit = ev.target.closest('[data-edit]');
      if (edit) { openVehSheet(edit.getAttribute('data-edit')); return; }
      var empRow = ev.target.closest('[data-emp]');
      if (empRow) { openEmpSheet(empRow.getAttribute('data-emp')); return; }
      var rtRow = ev.target.closest('[data-route]');
      if (rtRow) { openRouteSheet(rtRow.getAttribute('data-route')); return; }
      var pdf = ev.target.closest('[data-pdf]');
      if (pdf) { doVehiclePdf(pdf.getAttribute('data-pdf'), pdf); return; }
      var xls = ev.target.closest('[data-xlsx]');
      if (xls) { doVehicleXlsx(xls.getAttribute('data-xlsx'), xls); return; }
      var seg = ev.target.closest('#detailSeg button');
      if (seg) { ui.detail.run = seg.getAttribute('data-run'); render(); return; }
    });

    $('#backBtn').onclick = function () { global.appBack(); };
    $('#sheetBg').onclick = closeSheet;
    $('#pickEmp').onclick = function () { var i = $('#fileEmp'); i.value = ''; i.click(); };
    $('#addNights').onclick = function () { var i = $('#fileNights'); i.value = ''; i.click(); };
    if ($('#addEmp')) $('#addEmp').onclick = function () { openEmpSheet(null); };
    if ($('#addRoute')) $('#addRoute').onclick = function () { openRouteSheet(null); };
    if ($('#addVeh')) $('#addVeh').onclick = function () { openVehSheet(null); };
    if ($('#empSearch')) $('#empSearch').oninput = function () { ui.empQuery = this.value; renderEmp(C.getState()); };
    var segBtns = document.querySelectorAll('#repSeg button');
    for (var si = 0; si < segBtns.length; si++) {
      segBtns[si].onclick = function () { ui.reportKind = this.getAttribute('data-rep'); renderReport(); };
    }
    document.body.addEventListener('click', function (ev) {
      var gb = ev.target.closest('[data-garage]');
      if (!gb) return;
      var gid = gb.getAttribute('data-garage');
      var d0 = ui.reportDate || C.todayISO();
      var cur = C.fleetStatus(d0).rows.filter(function (r) { return r.id === gid; })[0];
      C.setGarage(d0, gid, !(cur && cur.garage));
      renderReport();
    });
    if ($('#repDate')) $('#repDate').onchange = function () { ui.reportDate = this.value || C.todayISO(); renderReport(); };
    if ($('#repDept')) $('#repDept').onchange = function () { ui.reportDept = this.value || ''; renderReport(); };
    if ($('#repPdf')) $('#repPdf').onclick = function () { doReportPdf(this); };
    if ($('#repShare')) $('#repShare').onclick = function () { doReportPdf(this, 'whatsapp'); };
    if ($('#backupBtn')) $('#backupBtn').onclick = function () {
      var pth = C.backupNow();
      if (pth) { toast('نسخة احتياطية اتعملت'); return; }
      var res = C.exportAll();
      deliver(res.name, 'application/json', new TextEncoder().encode(res.text));
    };
    if ($('#exportAll')) $('#exportAll').onclick = function () {
      var res = C.exportAll();
      deliver(res.name, 'application/json', new TextEncoder().encode(res.text));
    };
    function doExportData() {
      var res = C.exportAll();
      deliver(res.name, 'application/json', new TextEncoder().encode(res.text));
    }
    function bindImport(btnSel, fileSel) {
      var btn = $(btnSel), inp = $(fileSel);
      if (btn) btn.onclick = function () { if (inp) inp.click(); };
      if (inp) inp.onchange = function () {
        var file = this.files && this.files[0];
        var self = this;
        if (!file) return;
        var rd = new FileReader();
        rd.onload = function () {
          var r = C.importAll(String(rd.result));
          self.value = '';
          if (!r.ok) { toast(r.error); return; }
          go('home');
          toast('اتحمّلت بياناتك: ' + num(r.employees) + ' موظف و' + num(r.days) + ' يوم سهر');
        };
        rd.readAsText(file);
      };
    }
    if ($('#exportAll')) $('#exportAll').onclick = doExportData;
    if ($('#exportAllHome')) $('#exportAllHome').onclick = doExportData;
    bindImport('#importAll', '#importFile');
    bindImport('#importAllHome', '#importFileHome');
    $('#saveData').onclick = saveData;
    document.body.addEventListener('click', function (ev) {
      if (ev.target && ev.target.id === 'editCols' && ui.lastEmpParse) openColumnSheet(ui.lastEmpParse);
    });
    $('#saveNights').onclick = saveNights;

    $('#fileEmp').onchange = function () { handleEmpFile(this.files && this.files[0]); };
    $('#fileNights').onchange = function () { handleNightFiles(this.files); };
    document.body.addEventListener('change', function (ev) {
      var d = ev.target.closest('[data-nf-date]');
      if (d) { ui.stagedNights[+d.getAttribute('data-nf-date')].date = d.value; render(); return; }
      var q = ev.target.closest('[data-nf-dept]');
      if (q) { ui.stagedNights[+q.getAttribute('data-nf-dept')].dept = q.value.trim(); return; }
      var hh = ev.target.closest('[data-nf-hours]');
      if (hh) {
        var idx = +hh.getAttribute('data-nf-hours');
        var val = hh.value === '' ? null : parseFloat(hh.value);
        ui.stagedNights[idx].hours = (val != null && isFinite(val) && val > 0) ? val : null;
        render();
      }
    });
    $('#sevenSwitch').onclick = function () {
      var s = C.getState(); s.sevenEnabled = !s.sevenEnabled; C.saveState(); render();
      toast(s.sevenEnabled ? 'العربية ٧ راكب شغالة' : 'العربية ٧ راكب مقفولة');
    };
    $('#uploadPrices').onclick = function () { pickFile('prices'); };


    $('#mealThreshold').onchange = function () {
      var st = C.getState();
      var v = this.value === '' ? null : parseFloat(this.value);
      st.mealThreshold = (v != null && isFinite(v) && v > 0) ? v : null;
      C.saveState(); render();
      toast(st.mealThreshold == null ? 'حد الوجبة اتشال' : ('حد الوجبة: ' + C.arNum(st.mealThreshold) + ' ساعة'));
    };
    $('#mealsPer').onchange = function () {
      var st = C.getState();
      var v = parseInt(this.value, 10);
      st.mealsPerPerson = (v > 0 ? v : 1);
      C.saveState(); render();
    };
    $('#exportAllPdf').onclick = function () {
      var btn = this; busy(btn, true, 'بيتجهز');
      setTimeout(function () {
        global.Exporter.allPdf(ui.day).then(function (res) { busy(btn, false); deliver(res.name, 'application/pdf', res.bytes); })
          .catch(function (e) { busy(btn, false); toast('فشل التصدير: ' + (e && e.message ? e.message : e)); });
      }, 30);
    };
    $('#exportAllXlsx').onclick = function () {
      try {
        var res = global.Exporter.allXlsx(ui.day);
        deliver(res.name, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', res.bytes);
      } catch (e) { toast('فشل التصدير: ' + (e && e.message ? e.message : e)); }
    };
    $('#shareWa').onclick = function () {
      var btn = this; busy(btn, true, 'بيتجهز');
      setTimeout(function () {
        global.Exporter.allPdf(ui.day).then(function (res) { busy(btn, false); deliver(res.name, 'application/pdf', res.bytes, 'whatsapp'); })
          .catch(function (e) { busy(btn, false); toast('فشل التصدير: ' + (e && e.message ? e.message : e)); });
      }, 30);
    };
  }

  /* ---------------- قاعدة الموظفين والخطوط ---------------- */
  function routeOptions(sel) {
    var s = C.getState(), names = [], seen = {};
    (s.routes || []).forEach(function (r) { if (!seen[C.norm(r.area)]) { seen[C.norm(r.area)] = 1; names.push(r.area); } });
    C.geoAreaNames().forEach(function (n) { if (!seen[C.norm(n)]) { seen[C.norm(n)] = 1; names.push(n); } });
    return names.map(function (n) {
      return '<option value="' + esc(n) + '"' + (sel && C.norm(sel) === C.norm(n) ? ' selected' : '') + '></option>';
    }).join('');
  }

  function renderEmp(s) {
    var q = (ui.empQuery || '').trim();
    var all = s.employees || [];
    var rows = all.filter(function (e) {
      if (!q) return true;
      return [e.name, e.code, e.area, e.dept, e.job].join(' ').indexOf(q) >= 0;
    });
    var html = rows.slice(0, 80).map(function (e) {
      return '<div class="veh-row" data-emp="' + esc(e.code) + '">' +
        '<div class="num">' + esc(e.code) + '</div>' +
        '<div style="flex:1;min-width:0"><div class="t">' + esc(e.name) + '</div>' +
        '<div class="s">' + esc([e.job, e.dept].filter(Boolean).join(' · ') || 'من غير وظيفة/قسم') + '</div>' +
        '<div class="s">' + (e.area ? ('الخط: ' + esc(e.area)) : '<span style="color:var(--muted)">من غير خط · مش داخل التوزيع</span>') + '</div></div>' +
        '<button class="edit">تعديل</button></div>';
    }).join('');
    var box = $('#empRows');
    if (box) box.innerHTML = html || '<div class="empty">مفيش نتايج</div>';
    var note = $('#empNote');
    if (note) note.textContent = num(rows.length) + ' من ' + num(all.length) + ' موظف في القاعدة';
  }

  function openEmpSheet(code) {
    var e = code ? C.employeeByCode(code) : null;
    var isNew = !e;
    e = e || { code: '', name: '', job: '', dept: '', area: '', nightArea: '', pickup: '', note: '' };
    openSheet('<h3>' + (isNew ? 'موظف جديد' : 'تعديل ' + esc(e.name)) + '</h3>' +
      '<div class="field"><label>الكود</label><input id="e-code" value="' + esc(e.code) + '"' + (isNew ? '' : ' readonly') + '></div>' +
      '<div class="field"><label>الاسم</label><input id="e-name" value="' + esc(e.name) + '"></div>' +
      '<div class="field"><label>الوظيفة</label><input id="e-job" value="' + esc(e.job || '') + '"></div>' +
      '<div class="field"><label>القسم</label><input id="e-dept" value="' + esc(e.dept || '') + '"></div>' +
      '<div class="field"><label>الخط</label><input id="e-area" list="rtList" value="' + esc(e.area || '') + '" placeholder="اسم الخط أو المنطقة"><datalist id="rtList">' + routeOptions(e.area) + '</datalist><div class="hint">سيبها فاضية لو مش بيركب الأتوبيس</div></div>' +
      '<div class="field"><label>خط السهر</label><input id="e-nightarea" list="rtList2" value="' + esc(e.nightArea || '') + '" placeholder="لو مختلف عن خط الوردية"><datalist id="rtList2">' + routeOptions(e.nightArea) + '</datalist></div>' +
      '<div class="field"><label>نقطة الالتقاء</label><input id="e-pickup" value="' + esc(e.pickup || '') + '"></div>' +
      '<div class="field"><label>ملاحظات</label><input id="e-note" value="' + esc(e.note || '') + '"></div>' +
      '<div class="sheet-actions"><button class="btn-solid" id="e-save">حفظ</button>' +
      (isNew ? '' : '<button class="btn-ghost" id="e-del" style="margin-top:0;color:#B3261E">حذف الموظف</button>') +
      '<button class="btn-ghost" style="margin-top:0" id="e-cancel">إلغاء</button></div>');
    $('#e-cancel').onclick = closeSheet;
    $('#e-save').onclick = function () {
      var res = C.saveEmployee({
        code: $('#e-code').value, name: $('#e-name').value, job: $('#e-job').value,
        dept: $('#e-dept').value, area: $('#e-area').value, nightArea: $('#e-nightarea').value,
        pickup: $('#e-pickup').value, note: $('#e-note').value
      });
      if (!res.ok) { toast(res.error); return; }
      closeSheet(); render(); toast(res.added ? 'اتضاف' : 'اتحفظ');
    };
    if (!isNew) {
      $('#e-del').onclick = function () {
        var res = C.deleteEmployee(e.code);
        closeSheet(); render(); toast(res.ok ? 'اتشال' : 'مش لاقيه');
      };
    }
  }

  function renderRoutes(s) {
    var list = (s.routes || []).slice().sort(function (a, b) {
      var ca = (s.employees || []).filter(function (e) { return e.area && C.norm(e.area) === C.norm(a.area); }).length;
      var cb = (s.employees || []).filter(function (e) { return e.area && C.norm(e.area) === C.norm(b.area); }).length;
      return cb - ca;
    });
    var html = list.map(function (r) {
      var veh = (s.vehicles || []).filter(function (v) { return (v.areas || []).some(function (a) { return C.norm(a) === C.norm(r.area); }); });
      var riders = (s.employees || []).filter(function (e) { return e.area && C.norm(e.area) === C.norm(r.area); }).length;
      return '<div class="veh-row" data-route="' + esc(r.id) + '">' +
        '<div class="num">' + num(riders) + '</div>' +
        '<div style="flex:1;min-width:0"><div class="t">' + esc(r.name) + '</div>' +
        '<div class="s">' + (veh.length ? esc(veh.map(function (v) { return v.name; }).join(' / ')) : '<span style="color:#B3261E">مش مربوطة بعربية</span>') + '</div>' +
        '<div class="s">' + ((r.pickups && r.pickups.length) ? (num(r.pickups.length) + ' نقطة تحميل · ' + esc(r.pickups.slice(0, 3).join(' / '))) : 'مفيش نقاط تحميل') + '</div></div>' +
        '<button class="edit">تعديل</button></div>';
    }).join('');
    var box = $('#routeRows');
    if (box) box.innerHTML = html || '<div class="empty">مفيش خطوط لسه</div>';
  }

  function openRouteSheet(id) {
    var s = C.getState();
    var r = null;
    (s.routes || []).forEach(function (x) { if (x.id === id) r = x; });
    var isNew = !r;
    r = r || { name: '', area: '', pickups: [], note: '' };
    var veh = (s.vehicles || []).filter(function (v) { return (v.areas || []).some(function (a) { return C.norm(a) === C.norm(r.area); }); })[0];
    var vOpts = s.vehicles.filter(function (v) { return v.kind !== 'seven'; }).map(function (v) {
      return '<option value="' + esc(v.id) + '"' + (veh && veh.id === v.id ? ' selected' : '') + '>' + esc(v.name) + ' · ' + num(v.seats) + ' مقعد</option>';
    }).join('');
    openSheet('<h3>' + (isNew ? 'خط جديد' : 'تعديل ' + esc(r.name)) + '</h3>' +
      '<div class="field"><label>اسم الخط زي ما بيتكتب في الشيت</label><input id="r-name" value="' + esc(r.name) + '"></div>' +
      '<div class="field"><label>المنطقة في بيانات أسيوط</label><input id="r-area" list="rtList3" value="' + esc(r.area) + '"><datalist id="rtList3">' + routeOptions(r.area) + '</datalist><div class="hint">عشان يتحسب مع العربيات ويظهر على الخريطة</div></div>' +
      '<div class="field"><label>العربية المسؤولة</label><select id="r-veh"><option value="">· مش مربوطة ·</option>' + vOpts + '</select></div>' +
      '<div class="field"><label>نقاط التحميل (كل نقطة في سطر)</label><textarea id="r-pickups" rows="4" style="width:100%;border:1px solid var(--line);border-radius:11px;padding:11px 12px;font-size:13px;font-family:inherit">' + esc((r.pickups || []).join('\n')) + '</textarea></div>' +
      '<div class="field"><label>ملاحظات</label><input id="r-note" value="' + esc(r.note || '') + '"></div>' +
      '<div class="sheet-actions"><button class="btn-solid" id="r-save">حفظ</button>' +
      (isNew ? '' : '<button class="btn-ghost" id="r-del" style="margin-top:0;color:#B3261E">حذف الخط</button>') +
      '<button class="btn-ghost" style="margin-top:0" id="r-cancel">إلغاء</button></div>');
    $('#r-cancel').onclick = closeSheet;
    $('#r-save').onclick = function () {
      var res = C.saveRoute({
        id: isNew ? null : id,
        name: $('#r-name').value,
        area: $('#r-area').value || $('#r-name').value,
        vehicleId: $('#r-veh').value || null,
        pickups: $('#r-pickups').value.split('\n'),
        note: $('#r-note').value
      });
      if (!res.ok) { toast(res.error); return; }
      closeSheet(); render(); toast('اتحفظ');
    };
    if (!isNew) {
      $('#r-del').onclick = function () { C.deleteRoute(id); closeSheet(); render(); toast('اتشال'); };
    }
  }

  function openVehSheet(id) {
    var s = C.getState();
    var v = null;
    if (id) s.vehicles.forEach(function (x) { if (x.id === id) v = x; });
    var isNew = !v;
    v = v || { name: '', kind: 'micro', seats: 14, driver: '', shiftPrice: 0, nightPrice: 0, areas: [] };
    var kinds = [['bus', 'أتوبيس'], ['micro', 'ميكروباص'], ['car', 'عربية'], ['seven', '٧ راكب']].map(function (k) {
      return '<option value="' + k[0] + '"' + (v.kind === k[0] ? ' selected' : '') + '>' + k[1] + '</option>';
    }).join('');
    var areas = s.vehicles.length && (s.routes || []).length
      ? (s.routes || []).map(function (r) {
        var on = (v.areas || []).some(function (a) { return C.norm(a) === C.norm(r.area); });
        return '<label style="display:flex;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid var(--line)"><input type="checkbox" class="v-area" style="width:18px;height:18px;flex:0 0 auto;margin:0" value="' + esc(r.area) + '"' + (on ? ' checked' : '') + '><span style="flex:1;min-width:0;font-size:13px">' + esc(r.name) + '</span></label>';
      }).join('')
      : '';
    openSheet('<h3>' + (isNew ? 'عربية جديدة' : 'تعديل ' + esc(v.name)) + '</h3>' +
      '<div class="field"><label>اسم العربية</label><input id="f-name" value="' + esc(v.name) + '"></div>' +
      '<div class="field"><label>النوع</label><select id="f-kind">' + kinds + '</select></div>' +
      '<div class="field"><label>عدد المقاعد</label><input id="f-seats" type="number" inputmode="numeric" value="' + plainNum(v.seats) + '"></div>' +
      '<div class="field"><label>السواق</label><input id="f-driver" value="' + esc(v.driver || '') + '"></div>' +
      '<div class="field"><label>سعر الوردية (جنيه)</label><input id="f-shift" type="number" inputmode="numeric" value="' + plainNum(v.shiftPrice || 0) + '"></div>' +
      '<div class="field"><label>سعر السهر (جنيه)</label><input id="f-night" type="number" inputmode="numeric" value="' + plainNum(v.nightPrice || 0) + '"></div>' +
      (areas ? '<div class="field"><label>الخطوط اللي بتخدمها</label><div style="max-height:180px;overflow:auto">' + areas + '</div></div>' : '') +
      '<div class="sheet-actions"><button class="btn-solid" id="f-save">حفظ</button>' +
      (isNew ? '' : '<button class="btn-ghost" id="f-del" style="margin-top:0;color:#B3261E">حذف العربية</button>') +
      '<button class="btn-ghost" style="margin-top:0" id="f-cancel">إلغاء</button></div>');
    $('#f-cancel').onclick = closeSheet;
    $('#f-save').onclick = function () {
      var picked = [];
      var boxes = document.querySelectorAll('.v-area');
      for (var i = 0; i < boxes.length; i++) if (boxes[i].checked) picked.push(boxes[i].value);
      var res = C.saveVehicle({
        id: isNew ? null : id,
        name: $('#f-name').value,
        kind: $('#f-kind').value,
        seats: plainNum($('#f-seats').value),
        driver: $('#f-driver').value,
        shiftPrice: plainNum($('#f-shift').value),
        nightPrice: plainNum($('#f-night').value),
        areas: picked
      });
      if (!res.ok) { toast('مش اتحفظ'); return; }
      closeSheet(); render(); toast('اتحفظ');
    };
    if (!isNew) {
      $('#f-del').onclick = function () { C.deleteVehicle(id); closeSheet(); render(); toast('اتشالت'); };
    }
  }

  /* ---------------- بيان السيارات الساهرة ---------------- */
  function doReportPdf(btn, target) {
    busy(btn, true);
    setTimeout(function () {
      var kind = ui.reportKind || 'night';
      var job = kind === 'fleet'
        ? global.Exporter.fleetStatusPdf(C.fleetStatus(ui.reportDate || C.todayISO()))
        : global.Exporter.nightReportPdf(C.runReport(ui.reportDate || C.todayISO(), kind === 'pm' ? '' : (ui.reportDept || ''), kind === 'pm' ? 'pm' : 'night'));
      job.then(function (res) {
        busy(btn, false);
        deliver(res.name, 'application/pdf', res.bytes, target);
      }).catch(function (e) {
        busy(btn, false);
        toast('فشل التصدير: ' + (e && e.message ? e.message : e));
      });
    }, 30);
  }

  function renderFleetReport() {
    var date = ui.reportDate || C.todayISO();
    var f = C.fleetStatus(date);
    var body = $('#reportBody');
    if (!body) return;
    var t = f.totals || {};
    var head = '<div class="card"><div class="rep-head"><div class="rep-title">بيان موقف السيارات</div>' +
      '<div class="rep-sub">' + esc(C.arDate(date)) + '</div></div>' +
      '<div class="stats4" style="margin-bottom:8px">' +
      '<div class="stat"><div class="n">' + num(t.line || 0) + '</div><div class="l">على الخط</div></div>' +
      '<div class="stat"><div class="n">' + num(t.night || 0) + '</div><div class="l">ساهرة</div></div>' +
      '<div class="stat"><div class="n">' + num(t.both || 0) + '</div><div class="l">الاتنين</div></div>' +
      '<div class="stat"><div class="n">' + num(t.empty || 0) + '</div><div class="l">فاضية</div></div>' +
      (t.garage ? '<div class="stat bad"><div class="n">' + num(t.garage) + '</div><div class="l">في الورشة</div></div>' : '') +
      '</div></div>';
    var cards = f.rows.map(function (v) {
      var chip = v.status === 'garage' ? 'bad' : (v.status === 'empty' ? 'grey' : (v.status === 'night' ? 'amber' : 'ok'));
      var dep = v.depart != null ? C.arExit(v.depart) : (v.pm ? '٤:٠٠ م' : '—');
      return '<div class="card"><div class="rep-veh">' +
        '<div class="t">' + esc(v.name) + ' <span class="pill">' + esc(v.kindLabel) + '</span> <span class="chip ' + chip + '">' + esc(v.statusLabel) + '</span></div>' +
        '<div class="s">' + esc(v.driver || 'من غير سواق') + ' · ' + esc(v.route) + '</div>' +
        '<div class="s">عصر: ' + (v.pm ? num(v.pm) + ' / ' + num(v.seats) : '—') + ' · سهر: ' + (v.night ? num(v.night) + ' / ' + num(v.seats) : '—') + ' · التحرك: ' + dep + '</div>' +
        '<div style="margin-top:8px"><button class="mini-btn" data-garage="' + esc(v.id) + '">' + (v.garage ? 'رجّعها للخدمة' : 'حوّلها للورشة') + '</button></div>' +
        '</div></div>';
    }).join('');
    body.innerHTML = head + cards;
  }

  function renderReport() {
    var kind = ui.reportKind || 'night';
    var segEl = $('#repSeg');
    if (segEl) {
      var bs = segEl.querySelectorAll('button');
      for (var bi = 0; bi < bs.length; bi++) bs[bi].classList.toggle('on', bs[bi].getAttribute('data-rep') === kind);
    }
    var dWrap = $('#repDeptWrap');
    if (dWrap) dWrap.style.display = kind === 'night' ? '' : 'none';
    var date = ui.reportDate || C.todayISO();
    var dEl = $('#repDate');
    if (dEl && dEl.value !== date) dEl.value = date;
    if (kind === 'fleet') { renderFleetReport(); return; }
    var run = kind === 'pm' ? 'pm' : 'night';
    var dept = run === 'pm' ? '' : (ui.reportDept || '');
    var rep = C.runReport(date, dept, run);
    var sel = $('#repDept');
    if (sel) {
      var opts = '<option value="">كل الأقسام</option>' + rep.depts.map(function (d) {
        return '<option value="' + esc(d) + '"' + (dept === d ? ' selected' : '') + '>' + esc(d) + '</option>';
      }).join('');
      if (sel.getAttribute('data-sig') !== opts) { sel.innerHTML = opts; sel.setAttribute('data-sig', opts); }
    }
    var body = $('#reportBody');
    if (!body) return;
    var title = run === 'pm' ? 'كشف الوردية العادية' : 'كشف السهر';
    if (!rep.vehicles.length) {
      var msg;
      if (run === 'pm') msg = 'مفيش موظفين على خطوط الوردية العادية في اليوم ده.';
      else if (rep.missingSheet) msg = 'مفيش كشف سهر لليوم ده. ارفع كشف السهر الأول.';
      else msg = 'مفيش سيارات ساهرة' + (dept ? (' في قسم ' + esc(dept)) : '') + '.';
      body.innerHTML = '<div class="card"><div class="rep-head"><div class="rep-title">' + title + '</div>' +
        '<div class="rep-sub">' + esc(C.arDate(date)) + '</div></div><div class="empty">' + msg + '</div></div>';
      return;
    }
    var stats = '<div class="stats" style="margin-bottom:10px">' +
      '<div class="stat"><div class="n">' + num(rep.vehicles.length) + '</div><div class="l">' + (run === 'pm' ? 'سيارات الوردية' : 'سيارات ساهرة') + '</div></div>' +
      '<div class="stat good"><div class="n">' + num(rep.riders) + '</div><div class="l">ركاب</div></div>' +
      '<div class="stat' + (rep.over ? ' bad' : '') + '"><div class="n">' + num(rep.over) + '</div><div class="l">زيادة عن السعة</div></div>' +
      '</div>';
    var extra = [];
    if (run === 'pm') {
      if (!rep.over) extra.push('مفيش زيادة عن السعة');
    } else {
      if (rep.unassigned) extra.push(num(rep.unassigned) + ' راكب من غير عربية'); else extra.push('مفيش ركاب من غير عربية');
      if (!rep.over) extra.push('مفيش زيادة عن السعة');
    }
    rep.vehicles.forEach(function (v) { if (v.overflow) extra.push(num(v.count) + ' على ' + esc(v.name) + ' كزيادة من خط'); });
    var head = '<div class="card"><div class="rep-head">' +
      '<div class="rep-title">' + title + '</div>' +
      '<div class="rep-sub">' + esc(C.arDate(rep.date)) + (run === 'pm' ? '' : ' · ' + (dept ? ('قسم ' + esc(dept)) : 'كل الأقسام')) + '</div>' +
      '</div>' + stats +
      (extra.length ? '<div class="check-line warn"><span class="dot">!</span><span>' + extra.join(' · ') + '</span></div>' : '') +
      '</div>';
    var groups = C.routeGroups(rep);
    var cards = groups.map(function (g) {
      var vehHtml = g.vehicles.map(function (v) {
        var riders = v.riders.map(function (r) {
          return '<div class="rep-rider"><span class="n">' + esc(r.name) + '</span><span class="c">' + esc(r.code) + '</span><span class="p">' + esc(r.pickup || r.area || '—') + '</span></div>';
        }).join('');
        var seats = run === 'pm' ? v.pmCount : v.nightCount;
        var depart = run === 'pm' ? v.pmDepart : v.nightDepart;
        return '<div class="card"><div class="rep-veh">' +
          '<div class="t">' + esc(v.name) + ' <span class="pill">' + esc(v.kindLabel) + '</span>' +
          (v.overflow ? ' <span class="chip bad">زيادة</span>' : (v.over ? ' <span class="chip bad">فوق السعة</span>' : '')) + '</div>' +
          '<div class="s">' + esc(v.driver || 'من غير سواق') + ' · ' + num(seats) + ' / ' + num(v.seats) + ' مقعد · التحرك ' + (depart != null ? C.arExit(depart) : '—') + '</div>' +
          '</div>' + riders + '</div>';
      }).join('');
      return '<div class="rep-route"><div class="rt">' + esc(g.label) + '</div>' +
        '<div class="rs">' + num(g.vehicles.length) + ' عربية · ' + num(g.riders) + ' راكب</div></div>' + vehHtml;
    }).join('');
    body.innerHTML = head + cards;
  }


  /* ---------------- الدخول ---------------- */
  var AUTH = {
    user: 'mahmoud',
    salt: 'khoutot::',
    hash: '32a0d811a8fe117615379db4dca4fd21aabaf221ea89e5efb700052efb1e4f4c',
    key: 'khoutot_auth',
    ok: function () { try { return localStorage.getItem(AUTH.key) === 'ok'; } catch (e) { return false; } },
    set: function (on) {
      try { if (on) localStorage.setItem(AUTH.key, 'ok'); else localStorage.removeItem(AUTH.key); } catch (e) { }
    }
  };

  function showLogin() {
    var el = $('#loginScr');
    if (el) el.style.display = 'grid';
    var u = $('#loginUser');
    if (u) u.focus();
  }

  function hideLogin() {
    var el = $('#loginScr');
    if (el) el.style.display = 'none';
  }

  function bindLogin() {
    var btn = $('#loginBtn'), err = $('#loginErr'), pass = $('#loginPass'), user = $('#loginUser');
    if (btn) {
      var submit = function () {
        var u = (user.value || '').trim();
        var p = pass.value || '';
        if (u === AUTH.user && global.sha256 && global.sha256(AUTH.salt + p) === AUTH.hash) {
          AUTH.set(true);
          err.textContent = '';
          hideLogin();
          startApp();
          return;
        }
        err.textContent = 'اسم المستخدم أو كلمة السر غلط';
        pass.value = '';
        pass.focus();
      };
      btn.onclick = submit;
      pass.onkeydown = function (e) { if (e.key === 'Enter') submit(); };
      user.onkeydown = function (e) { if (e.key === 'Enter') pass.focus(); };
    }
    var lo = $('#logoutBtn');
    if (lo) lo.onclick = function () { AUTH.set(false); location.reload(); };
  }

  /* ---------------- boot ---------------- */
  function boot() {
    bind();
    bindLogin();
    if (!AUTH.ok()) { showLogin(); return; }
    hideLogin();
    startApp();
  }

  function startApp() {
    var params = new URLSearchParams(location.search);
    var s = C.loadState();
    if (params.get('demo') === '1' || !s.employees.length) {
      if (!s.employees.length || params.get('demo') === '1') {
        D.seed(s, C.todayISO());
        C.saveState();
      }
    }
    var start = params.get('screen') || 'home';
    if (params.get('rep')) ui.reportKind = params.get('rep');
    if (params.get('run')) ui.detail.run = params.get('run');
    if (params.get('veh')) ui.detail.veh = params.get('veh');
    go(start);
    if (params.get('fixture')) {
      fetch(params.get('fixture')).then(function (r) { return r.arrayBuffer(); }).then(function (b) {
        var res = C.parseOvernight(new Uint8Array(b), params.get('fixture'));
        res.date = C.todayISO();
        res.dept = res.dept || '';
        res.hours = params.get('hours') ? parseFloat(params.get('hours')) : null;
        ui.stagedNights.push(res);
        go('nights');
      });
    }
    if (params.get('shot') === '1') document.body.classList.add('shot');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  global.UI = { go: go, render: render, toast: toast, deliver: deliver, getDay: function () { return ui.day; } };
})(window);
