/* خطوط الورديات · core: state, storage, parsing, routing engine, analytics */
(function (global) {
  'use strict';

  var AR_D = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  var WD_AR = ['الأحد', 'الاتنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var MONTHLY_WORK_DAYS = 26;

  function arNum(n) { return String(n).replace(/[0-9]/g, function (d) { return AR_D[+d]; }); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function isoOf(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayISO() { return isoOf(new Date()); }
  function addDays(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); }
  function weekdayOf(iso) { return new Date(iso + 'T12:00:00').getDay(); }
  function arDate(iso) {
    var d = new Date(iso + 'T12:00:00');
    return WD_AR[d.getDay()] + ' ' + arNum(d.getDate()) + ' ' + MONTHS_AR[d.getMonth()] + ' ' + arNum(d.getFullYear());
  }
  function arExit(mins) {
    if (mins == null) return '—';
    return arTime(mins) + (mins >= 1440 ? ' · تاني يوم' : '');
  }

  function arTime(mins) {
    if (mins == null) return '—';
    var h = Math.floor(mins / 60) % 24, m = mins % 60;
    var ap = h >= 12 ? 'م' : 'ص';
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return arNum(h12) + ':' + arNum(pad2(m)) + ' ' + ap;
  }

  /* ---------- normalisation ---------- */
  function norm(s) {
    if (s == null) return '';
    s = String(s).trim();
    s = s.replace(/[\u0640\u064B-\u065F\u0670]/g, '');
    s = s.replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
    s = s.replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); });
    s = s.replace(/[\s\-_.,،()\/\\]+/g, '');
    return s.toLowerCase();
  }

  /* ---------- تخزين: ملف JSON لكل جزء (And.db*) ---------- */
  var memoryStore = {};
  /* مخزن المتصفح: بيشتغل في نسخة الويب وبيتجاهله التطبيق لأن ملفات JSON على الجهاز ليها الأولوية */
  var LS = (function () {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return null;
      localStorage.setItem('__probe', '1');
      localStorage.removeItem('__probe');
      return localStorage;
    } catch (e) { return null; }
  })();
  var LS_PREFIX = 'khoutot/';
  var Store = {
    native: function () { return (global.And && global.And.dbRead) ? global.And : null; },
    ls: LS,
    get: function (key) {
      try {
        var n = Store.native();
        if (n) { var v = n.dbRead(key); return (v == null || v === '') ? null : v; }
      } catch (e) { }
      if (LS) { try { var lv = LS.getItem(LS_PREFIX + key); if (lv != null) return lv; } catch (e) { } }
      return memoryStore[key] == null ? null : memoryStore[key];
    },
    set: function (key, val) {
      memoryStore[key] = val;
      try { var n = Store.native(); if (n) { n.dbWrite(key, val); return true; } } catch (e) { }
      if (LS) { try { LS.setItem(LS_PREFIX + key, val); return true; } catch (e) { } }
      return false;
    },
    del: function (key) {
      delete memoryStore[key];
      try { var n = Store.native(); if (n) { n.dbDelete(key); return true; } } catch (e) { }
      if (LS) { try { LS.removeItem(LS_PREFIX + key); } catch (e) { } }
      return false;
    },
    keys: function () {
      var out = [];
      for (var k in memoryStore) if (k.indexOf('__') !== 0) out.push(k);
      try {
        var n = Store.native();
        if (n) {
          var j = JSON.parse(n.dbKeys() || '[]');
          for (var i = 0; i < j.length; i++) if (out.indexOf(j[i]) < 0) out.push(j[i]);
        }
      } catch (e) { }
      if (LS) {
        try {
          for (var li = 0; li < LS.length; li++) {
            var lk = LS.key(li) || '';
            if (lk.indexOf(LS_PREFIX) !== 0) continue;
            var short = lk.slice(LS_PREFIX.length);
            if (out.indexOf(short) < 0) out.push(short);
          }
        } catch (e) { }
      }
      return out;
    },
    backup: function () {
      try { var n = Store.native(); if (n && n.dbBackup) return n.dbBackup(); } catch (e) { }
      return '';
    },
    where: function () {
      try { var n = Store.native(); if (n && n.dataPath) return n.dataPath(); } catch (e) { }
      return LS ? 'مخزن المتصفح على الجهاز ده' : 'مخزن مؤقت (البيانات بتضيع مع إغلاق الصفحة)';
    },
    /* النسخة القديمة: الحالة كلها في ملف واحد */
    legacy: function () {
      try { if (global.And && global.And.readData) return global.And.readData() || null; } catch (e) { }
      return memoryStore.__legacy || null;
    },
    legacyWrite: function (txt) {
      memoryStore.__legacy = txt;
      try { if (global.And && global.And.writeData) global.And.writeData(txt); } catch (e) { }
    }
  };

  function safeJson(t) { if (!t) return null; try { return JSON.parse(t); } catch (e) { return null; } }

  /* ---------- بيانات مناطق أسيوط (أوفلاين) ---------- */
  function geoAreas() { return (global.GEO && global.GEO.areas) || []; }

  function canonArea(name) {
    var n = norm(name);
    if (!n) return null;
    var list = geoAreas(), best = null, bestLen = 0;
    var n2 = n.replace(/^ال/, '');
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      var cands = [a.name].concat(a.aliases || []);
      for (var j = 0; j < cands.length; j++) {
        var c = norm(cands[j]);
        if (!c) continue;
        if (c === n) return a;
        var c2 = c.replace(/^ال/, '');
        if (c2 && c2 === n2 && c.length > bestLen) { best = a; bestLen = c.length; }
      }
    }
    return best;
  }

  function geoAreaNames() { return geoAreas().map(function (a) { return a.name; }); }

  /* ---------- fleet ---------- */
  function defaultFleet() {
    return [
      { id: 'bus1', name: 'أتوبيس ١', kind: 'bus', seats: 33, driver: '', shiftPrice: 0, nightPrice: 0,
        areas: ['سيتي', 'موقف الأزهر', '٢٥ يناير', 'الوليديه', 'كوبري العصاره', 'بني مر', 'بني زيد', 'عرب العوامر', 'طريق العرب'] },
      { id: 'mb1', name: 'ميكروباص ١', kind: 'micro', seats: 14, driver: '', shiftPrice: 0, nightPrice: 0, areas: ['ابنوب'] },
      { id: 'mb2', name: 'ميكروباص ٢', kind: 'micro', seats: 14, driver: '', shiftPrice: 0, nightPrice: 0, areas: ['ابنوب'] },
      { id: 'car14', name: 'عربية ١٤', kind: 'car', seats: 14, driver: '', shiftPrice: 0, nightPrice: 0,
        areas: ['منفلوط', 'بني حسين', 'منقباد', 'الشادر', 'الأربعين', 'المعلمين', 'النزلة', 'الوسيطي', 'أسيوط الجديدة'] },
      { id: 'car7', name: 'العربية ٧ راكب', kind: 'seven', seats: 7, driver: '', shiftPrice: 0, nightPrice: 0, areas: [] }
    ];
  }

  function blankState() {
    return {
      v: 1,
      mode: 'demo',
      employees: [],
      nightFiles: [],
      employeeMap: null,
      employeeSheet: null,
      defaultHours: 3,
      mealThreshold: 8,
      mealsPerPerson: 1,
      vehicles: defaultFleet(),
      routes: [],
      garage: {},
      sevenEnabled: true,
      uploads: { employees: null, overnight: null, prices: null },
      overrides: [],
      history: []
    };
  }

  /* ---------- state ---------- */
  var state = null;

  var NEW_ROUTE_AREAS = ['طريق العرب'];
  function ensureRouteAreas(s) {
    if (!s || !s.vehicles) return;
    var bus = null;
    s.vehicles.forEach(function (v) { if (!bus && v.kind === 'bus') bus = v; });
    if (!bus) return;
    bus.areas = bus.areas || [];
    NEW_ROUTE_AREAS.forEach(function (a) {
      var has = bus.areas.some(function (x) { return norm(x) === norm(a); });
      if (!has) bus.areas.push(a);
    });
  }

  /* ---------- تقسيم الحالة على ملفات ---------- */
  var PARTS = ['settings', 'employees', 'routes', 'fleet'];
  var written = {};

  function routesFromState(s) {
    if (s.routes && s.routes.length) return s.routes;
    var out = [], seen = {};
    function add(name) {
      if (!name) return;
      var k = norm(name);
      if (seen[k]) return;
      seen[k] = 1;
      out.push({ id: 'rt' + out.length, name: name, area: name, pickups: [], note: '' });
    }
    (s.vehicles || []).forEach(function (v) { (v.areas || []).forEach(add); });
    (s.employees || []).forEach(function (e) { add(e.area); });
    return out;
  }

  function splitParts(s) {
    var days = {};
    (s.nightFiles || []).forEach(function (f) {
      var d = f.date || todayISO();
      if (!days[d]) days[d] = { date: d, files: [] };
      days[d].files.push(f);
    });
    var up = s.uploads || {};
    return {
      settings: {
        v: 1,
        mode: s.mode,
        defaultHours: s.defaultHours,
        mealThreshold: s.mealThreshold,
        mealsPerPerson: s.mealsPerPerson,
        sevenEnabled: s.sevenEnabled,
        uploads: up,
        overrides: s.overrides || [],
        garage: s.garage || {},
        history: s.history || [],
        employeeMap: s.employeeMap || null,
        employeeSheet: s.employeeSheet || null
      },
      employees: {
        at: (up.employees && up.employees.at) || null,
        fileName: (up.employees && up.employees.fileName) || null,
        rows: s.employees || []
      },
      routes: routesFromState(s),
      fleet: s.vehicles || [],
      days: days
    };
  }

  function saveState() {
    if (!state) return false;
    if (!state.routes || !state.routes.length) state.routes = routesFromState(state);
    var parts = splitParts(state), ok = true;
    PARTS.forEach(function (k) {
      var txt = JSON.stringify(parts[k]);
      if (written[k] === txt) return;
      if (Store.set(k, txt)) written[k] = txt; else ok = false;
    });
    Object.keys(parts.days).forEach(function (d) {
      var key = 'days/' + d, txt = JSON.stringify(parts.days[d]);
      if (written[key] === txt) return;
      if (Store.set(key, txt)) written[key] = txt; else ok = false;
    });
    Object.keys(written).forEach(function (k) {
      if (k.indexOf('days/') === 0 && !parts.days[k.slice(5)]) { Store.del(k); delete written[k]; }
    });
    return ok;
  }

  function loadState() {
    var s = null, settings = safeJson(Store.get('settings'));
    var empPart = safeJson(Store.get('employees'));
    var fleet = safeJson(Store.get('fleet'));
    var routes = safeJson(Store.get('routes'));
    if (settings || empPart || fleet) {
      s = blankState();
      settings = settings || {};
      s.mode = settings.mode || 'app';
      ['defaultHours', 'mealThreshold', 'mealsPerPerson', 'sevenEnabled'].forEach(function (k) {
        if (settings[k] != null) s[k] = settings[k];
      });
      s.uploads = settings.uploads || { employees: null, overnight: null, prices: null };
      s.overrides = settings.overrides || [];
      s.garage = settings.garage || {};
      s.history = settings.history || [];
      s.employeeMap = settings.employeeMap || null;
      s.employeeSheet = settings.employeeSheet || null;
      s.employees = (empPart && empPart.rows) || [];
      s.vehicles = (fleet && fleet.length) ? fleet : defaultFleet();
      s.routes = (routes && routes.length) ? routes : [];
      s.nightFiles = [];
      Store.keys().forEach(function (k) {
        if (k.indexOf('days/') !== 0) return;
        var d = safeJson(Store.get(k));
        if (d && d.files) d.files.forEach(function (f) { s.nightFiles.push(f); });
      });
    } else {
      var raw = Store.legacy();
      if (raw) {
        try {
          var old = JSON.parse(raw);
          if (old && old.v === 1) {
            s = old;
            if (!s.nightFiles) s.nightFiles = [];
            if (s.overnight) {
              Object.keys(s.overnight).forEach(function (d) {
                s.nightFiles.push({ id: 'mig-' + d, fileName: 'كشف سهر ' + d, date: d, dept: '', rows: s.overnight[d] });
              });
              delete s.overnight;
            }
            if (!s.routes) s.routes = [];
          }
        } catch (e) { }
      }
    }
    if (!s) s = blankState();
    ensureRouteAreas(s);
    state = s;
    written = {};
    saveState();
    return state;
  }
  function getState() { return state || loadState(); }

  function vehicleById(id) {
    var s = getState();
    for (var i = 0; i < s.vehicles.length; i++) if (s.vehicles[i].id === id) return s.vehicles[i];
    return null;
  }
  function sevenVehicle() {
    var s = getState();
    for (var i = 0; i < s.vehicles.length; i++) if (s.vehicles[i].kind === 'seven') return s.vehicles[i];
    return null;
  }
  function priceOf(v, run) { return run === 'pm' ? (+v.shiftPrice || 0) : (+v.nightPrice || 0); }
  function pricesKnown() {
    var s = getState();
    return s.vehicles.some(function (v) { return v.kind !== 'seven' && ((+v.shiftPrice || 0) > 0 || (+v.nightPrice || 0) > 0); });
  }

  /* ---------- times ---------- */
  function parseTime(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number' && isFinite(v)) {
      if (v >= 0 && v < 1) return Math.round(v * 24 * 60) % 1440;
      if (v >= 1 && v < 24) return Math.round(v * 60) % 1440;
      return null;
    }
    if (v instanceof Date) return v.getHours() * 60 + v.getMinutes();
    var s = String(v).trim();
    s = s.replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); });
    var m = s.match(/(\d{1,2})\s*[:.\u0660-\u0669]\s*(\d{2})\s*(ص|م|am|pm|AM|PM)?/);
    if (!m) {
      var hOnly = s.match(/^(\d{1,2})\s*(ص|م|am|pm|AM|PM)?$/);
      if (!hOnly) return null;
      m = [null, hOnly[1], '00', hOnly[2]];
    }
    var h = +m[1], mi = +m[2], ap = m[3];
    if (ap === 'م' || /pm/i.test(ap || '')) { if (h < 12) h += 12; }
    else if (ap === 'ص' || /am/i.test(ap || '')) { if (h === 12) h = 0; }
    else if (h >= 1 && h <= 11) { h += 12; }        // overnight sheet: bare hour = evening
    if (h === 24) h = 0;
    if (h > 24 || mi > 59) return null;
    return h * 60 + mi;
  }

  /* ---------- sheet parsing ---------- */
  var ALIASES = {
    code: ['كود', 'كودالوظيفة', 'الكود', 'كودالموظف', 'رقمالموظف', 'code', 'id', 'jobcode', 'employeeid'],
    name: ['الاسم', 'اسم', 'اسمالموظف', 'الموظف', 'name', 'employee'],
    area: ['الخط', 'الخطوط', 'المنطقة', 'منطقةالسكن', 'السكن', 'العنوان', 'خطالسير', 'area', 'route', 'line', 'zone'],
    dept: ['القسم', 'الادارة', 'الإدارة', 'قسم', 'الاداره', 'department', 'dept'],
    pickup: ['نقطةالالتقاء', 'نقطةالتحميل', 'الالتقاء', 'المحطة', 'نقطة', 'pickup', 'pickuppoint', 'point', 'station'],
    exit: ['وقتالخروج', 'الخروج', 'وقت', 'الوقت', 'ساعةالخروج', 'exit', 'exittime', 'time'],
    transport: ['النقل', 'وسيلةالنقل', 'المواصلات', 'نقل', 'transport', 'bus', 'transfer'],
    hours: ['ساعاتالسهر', 'عددالساعات', 'الساعات', 'ساعات', 'عددساعاتالسهر', 'hours', 'overtimehours', 'ot'],
    nightFlag: ['سهرة', 'سهره', 'ليلي', 'night', 'overnight'],
    job: ['الوظيفة', 'وظيفة', 'المسمىالوظيفي', 'المسمى', 'job', 'title', 'position'],
    nightArea: ['الخطاثناءالسهرة', 'خطالسهر', 'خطالسهرة', 'خطالليل', 'nightroute', 'nightline'],
    note: ['ملاحظات', 'ملاحظة', 'ملحوظات', 'note', 'notes', 'remark']
  };

  var IGNORED_HEADERS = ['الحاله'];
  function isIgnoredHeader(h) { var n = norm(h); return !!n && IGNORED_HEADERS.indexOf(n) >= 0; }

  function matchHeader(h) {
    var n = norm(h);
    if (!n || IGNORED_HEADERS.indexOf(n) >= 0) return null;
    for (var key in ALIASES) {
      var list = ALIASES[key];
      for (var i = 0; i < list.length; i++) if (norm(list[i]) === n) return key;
    }
    for (var key2 in ALIASES) {
      var l2 = ALIASES[key2];
      for (var j = 0; j < l2.length; j++) if (n.length > 2 && norm(l2[j]).length > 2 && n.indexOf(norm(l2[j])) >= 0) return key2;
    }
    return null;
  }

  function findHeader(rows) {
    var best = null;
    for (var r = 0; r < Math.min(rows.length, 20); r++) {
      var map = {}, hits = 0;
      var row = rows[r] || [];
      for (var c = 0; c < row.length; c++) {
        var k = matchHeader(row[c]);
        if (k && map[k] == null) { map[k] = c; hits++; }
      }
      if (hits >= 2 && (!best || hits > best.hits)) best = { row: r, map: map, hits: hits };
    }
    return best;
  }

  function xlsxMissing() {
    throw new Error('مكتبة قراءة الإكسل مش اتحملت. اعمل تحديث للصفحة (F5) وجرب تاني.');
  }

  /* بنختار التاب اللي فيه جدول موظفين فعلاً، مش أول تاب في الملف */
  function pickEmployeeSheet(wb) {
    var best = null;
    wb.SheetNames.forEach(function (nm) {
      var ws = wb.Sheets[nm];
      if (!ws) return;
      var rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false });
      var hd = findHeader(rows);
      var dataRows = hd ? countDataRows(rows, hd) : 0;
      var score = 0;
      if (hd) {
        score = 2;
        if (hd.map.code != null) score += 4;
        if (hd.map.name != null) score += 3;
        if (hd.map.area != null) score += 1;
      }
      if (dataRows > 0) score += 3;
      var cand = { name: nm, rows: rows, score: score, dataRows: dataRows };
      if (!best || cand.score > best.score || (cand.score === best.score && cand.dataRows > best.dataRows)) best = cand;
    });
    return best;
  }

  /* بنقرا الملف من محتواه مش من امتداده: zip (xlsx/xlsm) أو OLE (xls) أو نص (csv) */
  function readWorkbook(data) {
    if (typeof XLSX === 'undefined') xlsxMissing();
    var u8 = (data instanceof Uint8Array) ? data : new Uint8Array(data);
    var isZip = u8.length > 3 && u8[0] === 0x50 && u8[1] === 0x4b;
    var isOle = u8.length > 3 && u8[0] === 0xd0 && u8[1] === 0xcf;
    if (!isZip && !isOle) {
      var txt = '';
      try { txt = new TextDecoder('utf-8').decode(u8); } catch (e) { txt = ''; }
      if (txt) {
        if (txt.charCodeAt(0) === 0xfeff) txt = txt.slice(1);
        return XLSX.read(txt, { type: 'string', cellDates: true });
      }
    }
    return XLSX.read(u8, { type: 'array', cellDates: true });
  }

  function sheetRows(data) {
    var wb = readWorkbook(data);
    var b = pickEmployeeSheet(wb);
    if (!b) return { name: '', rows: [] };
    return { name: b.name, rows: b.rows };
  }

  function colLetter(i) {
    var s2 = '';
    i = i + 1;
    while (i > 0) { var m = (i - 1) % 26; s2 = String.fromCharCode(65 + m) + s2; i = Math.floor((i - 1) / 26); }
    return s2;
  }

  function copyMap(m) {
    var o = {};
    for (var k in (m || {})) if (m[k] != null && m[k] >= 0) o[k] = m[k];
    return o;
  }

  /* map: {code,name,area,dept,pickup,nightFlag} أرقام أعمدة · لو مش موجودة بنستخدم آخر اختيار محفوظ أو التخمين */
  /* ---------- خلايا الأخطاء والساعات ---------- */
  function isErr(v) {
    if (v == null) return false;
    if (v instanceof Error) return true;
    var s = String(v).trim();
    if (!s) return false;
    return /^[#!]\s*(REF|N\/A|VALUE|DIV\/0|NAME\?|NULL|NUM|NIMBUS)[!?]?$/i.test(s)
      || /^#(REF|N\/A|VALUE|DIV\/0|NAME\?|NULL|NUM)!/i.test(s);
  }

  function parseHours(v) {
    if (v == null || v === '') return null;
    if (isErr(v)) return null;
    if (v instanceof Date) {
      var mins = v.getHours() * 60 + v.getMinutes();
      return Math.round((mins / 60) * 100) / 100;
    }
    if (typeof v === 'number' && isFinite(v)) {
      if (v > 0 && v < 1) return Math.round(v * 24 * 100) / 100;
      return Math.round(v * 100) / 100;
    }
    var s = String(v).trim().replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); });
    var t = s.match(/^(\d{1,2})\s*[:٫.]\s*(\d{2})$/);
    if (t) return Math.round(((+t[1]) + (+t[2]) / 60) * 100) / 100;
    var m = s.match(/-?\d+(?:[.,]\d+)?/);
    if (!m) return null;
    var n = parseFloat(m[0].replace(',', '.'));
    return isFinite(n) ? n : null;
  }

  function parseEmployees(data, fileName, map) {
    var sr = sheetRows(data), rows = sr.rows, hd = findHeader(rows);
    var st = getState();
    var saved = map ? copyMap(map) : copyMap(st.employeeMap);
    var auto = hd ? copyMap(hd.map) : {};
    var m = {};
    ['code', 'name', 'area', 'dept', 'pickup', 'nightFlag', 'job', 'nightArea', 'note'].forEach(function (k) {
      m[k] = saved[k] != null ? saved[k] : (auto[k] != null ? auto[k] : null);
    });
    var headerRow = hd ? hd.row : 0;
    var width = 0;
    rows.forEach(function (r) { if (r.length > width) width = r.length; });
    var columns = [];
    for (var c = 0; c < width; c++) {
      var samples = [];
      for (var r2 = headerRow + 1; r2 < rows.length && samples.length < 3; r2++) {
        var v = rows[r2] && rows[r2][c];
        if (v !== '' && v != null) samples.push(String(v).slice(0, 18));
      }
      var hdr = String((rows[headerRow] || [])[c] || '').trim();
      columns.push({ idx: c, letter: colLetter(c), header: hdr, samples: samples, ignored: isIgnoredHeader(hdr) });
    }

    var out = {
      rows: [], warnings: [], fileName: fileName, sheet: sr.name, missing: [],
      columns: columns, headerRow: headerRow, map: m, autoMap: auto, usedSavedMap: !!map || !!st.employeeMap
    };
    if (m.code == null || m.name == null) {
      out.fatal = 'مش لاقي عمود الكود والاسم. راجع الأعمدة تحت وحدد مين فيهم الكود والاسم.';
      return out;
    }
    if (m.area == null) out.missing.push('الخط');
    if (m.dept == null) out.missing.push('القسم');
    if (m.pickup == null) out.missing.push('نقطة الالتقاء');
    if (m.nightFlag == null) out.missing.push('سهرة');

    for (var r = headerRow + 1; r < rows.length; r++) {
      var row = rows[r] || [];
      var code = String(row[m.code] == null ? '' : row[m.code]).trim();
      var name = String(row[m.name] == null ? '' : row[m.name]).trim();
      if (!code && !name) continue;
      if (!code) { out.warnings.push('صف ' + (r + 1) + ' من غير كود · اتجاهل'); continue; }
      if (!name) { out.warnings.push('صف ' + (r + 1) + ' من غير اسم · اتجاهل'); continue; }
      var rawArea = m.area != null ? String(row[m.area] || '').trim() : '';
      var g = canonArea(rawArea);
      var flag = m.nightFlag != null ? String(row[m.nightFlag] || '').trim() : '';
      out.rows.push({
        code: code,
        name: name,
        area: rawArea,
        areaCanon: g ? g.name : '',
        noRoute: !rawArea,
        noBus: !!(g && g.noBus),
        dept: m.dept != null ? String(row[m.dept] || '').trim() : '',
        pickup: m.pickup != null ? String(row[m.pickup] || '').trim() : '',
        job: m.job != null ? String(row[m.job] || '').trim() : '',
        nightArea: m.nightArea != null ? String(row[m.nightArea] || '').trim() : '',
        note: m.note != null ? String(row[m.note] || '').trim() : '',
        nightFlag: /نعم|سهر|night|yes/i.test(flag) || norm(flag) === 'نعم'
      });
    }
    out.noRoute = out.rows.filter(function (x) { return x.noRoute || x.noBus; }).length;
    if (!out.rows.length) out.fatal = 'الشيت فاضي أو كل صفوفه ناقصة كود.';
    return out;
  }

  function countDataRows(rows, hd) {
    var n = 0;
    for (var r = hd.row + 1; r < rows.length; r++) {
      var row = rows[r] || [];
      var v = row[hd.map.code];
      if (isErr(v)) continue;
      var c = String(v == null ? '' : v).trim();
      if (!c || /^0+(?:\.0+)?$/.test(c)) continue;
      n++;
    }
    return n;
  }

  function sheetDate(rows) {
    for (var r = 0; r < Math.min(rows.length, 4); r++) {
      var row = rows[r] || [];
      for (var c = 0; c < row.length - 1; c++) {
        if (norm(row[c]).indexOf('التاريخ') >= 0) {
          var v = row[c + 1];
          if (v instanceof Date && !isNaN(v.getTime())) return v.getFullYear() + '-' + pad2(v.getMonth() + 1) + '-' + pad2(v.getDate());
          if (typeof v === 'number' && v > 20000 && v < 80000) {
            var d = new Date(Math.round((v - 25569) * 86400 * 1000));
            if (!isNaN(d.getTime())) return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
          }
          var m = String(v == null ? '' : v).match(/(20\d{2})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
          if (m) return m[1] + '-' + pad2(+m[2]) + '-' + pad2(+m[3]);
        }
      }
    }
    return null;
  }

  function parseOvernight(data, fileName) {
    var wb = readWorkbook(data);
    var cands = [];
    wb.SheetNames.forEach(function (nm) {
      var rows = XLSX.utils.sheet_to_json(wb.Sheets[nm], { header: 1, raw: true, defval: '', blankrows: false });
      var hd = findHeader(rows);
      if (!hd || hd.map.code == null) return;
      var dataRows = countDataRows(rows, hd);
      var nameBonus = norm(nm).indexOf('كشفسهر') >= 0 ? 3 : (norm(nm).indexOf('طلبتكليف') >= 0 ? -1 : 0);
      var score = 1 + (hd.map.exit != null ? 2 : 0) + (hd.map.hours != null ? 1 : 0) + (hd.map.name != null ? 1 : 0) + (hd.map.transport != null ? 1 : 0) + nameBonus;
      cands.push({ sheet: nm, rows: rows, hd: hd, score: score, dataRows: dataRows });
    });

    var out = {
      rows: [], warnings: [], fileName: fileName, sheet: '', dept: '',
      hasExit: false, hasHours: false, errRows: 0,
      duplicates: [], collapsed: 0, workbookDate: null, emptySheets: []
    };
    if (!cands.length) {
      out.fatal = 'مش لاقي عمود «كود الموظف» في أي تاب في الملف.';
      return out;
    }
    /* التاب اللي فيه بيانات فعلية الأول، وبعده الأعلى في الأعمدة واسم التاب */
    var withData = cands.filter(function (c) { return c.dataRows > 0; });
    out.emptySheets = cands.filter(function (c) { return c.dataRows === 0; }).map(function (c) { return c.sheet; });
    var pool = withData.length ? withData : cands;
    pool.sort(function (a, b) { return (b.score - a.score) || (b.dataRows - a.dataRows); });
    var best = pool[0];
    if (!best.dataRows) {
      out.fatal = 'تاب «' + best.sheet + '» فيه رؤوس أعمدة بس ومفيش صفوف بيانات.';
      return out;
    }

    var rows = best.rows, hd = best.hd;
    out.sheet = best.sheet;
    out.hasExit = hd.map.exit != null;
    out.hasHours = hd.map.hours != null;
    out.dept = pickDept(rows, hd.row);
    out.workbookDate = sheetDate(rows);
    if (out.emptySheets.length) out.warnings.push('تابات فاضية اتجاهلت: ' + out.emptySheets.join('، '));

    var seen = {};
    var noMeridiem = 0;
    for (var r = hd.row + 1; r < rows.length; r++) {
      var row = rows[r] || [];
      var rawCode = row[hd.map.code];
      if (isErr(rawCode)) { out.errRows++; continue; }
      var code = String(rawCode == null ? '' : rawCode).trim();
      if (!code || /^0+(?:\.0+)?$/.test(code)) continue;
      var rawName = hd.map.name != null ? row[hd.map.name] : '';
      if (isErr(rawName)) { out.errRows++; rawName = ''; }
      var rawExit = hd.map.exit != null ? row[hd.map.exit] : '';
      if (isErr(rawExit)) rawExit = '';
      var mins = parseTime(rawExit);
      if (mins != null && typeof rawExit === 'string' && !/[صم]|am|pm/i.test(rawExit)) noMeridiem++;
      var tr = hd.map.transport != null ? String(row[hd.map.transport] || '').trim() : '';
      var dept = hd.map.dept != null ? String(row[hd.map.dept] || '').trim() : '';
      if (isErr(dept)) dept = '';
      var hrs = hd.map.hours != null ? parseHours(row[hd.map.hours]) : null;
      var rec = { code: code, key: norm(code), name: String(rawName || '').trim(), exit: mins, hours: hrs, transport: tr, dept: dept };
      var prev = seen[rec.key];
      if (prev) {
        out.duplicates.push(code);
        if (prev.exit === rec.exit && prev.hours === rec.hours && String(prev.transport || '') === String(rec.transport || '')) {
          out.collapsed++;
          continue;
        }
      } else seen[rec.key] = rec;
      out.rows.push(rec);
    }

    if (!out.hasExit && !out.hasHours) out.warnings.push('الشيت مفيهوش وقت خروج ولا ساعات · حدد عدد ساعات السهر');
    if (out.dept) out.warnings.push('القسم من الشيت: ' + out.dept);
    if (out.errRows) out.warnings.push(out.errRows + ' خلية فيها خطأ (#REF!) اتجاهلت');
    if (out.collapsed) out.warnings.push(out.collapsed + ' صف مكرر مطابق اتمسح');
    if (out.duplicates.length > out.collapsed) out.warnings.push('أكواد مكررة بوقت مختلف: ' + out.duplicates.join('، '));
    if (noMeridiem > 0) out.warnings.push('أوقات من غير ص/م · اعتبرناها مساءً');
    if (!out.rows.length) out.fatal = 'الكشف فاضي أو كل صفوفه من غير كود.';
    return out;
  }

  /* مطابقة أكواد كشف السهر بقاعدة الموظفين · تحذير مش منع للحفظ */
  function inspectNightImport(parsed, employees) {
    var byCode = {};
    (employees || []).forEach(function (e) { byCode[norm(e.code)] = e; });
    parsed.baseWarnings = parsed.baseWarnings || (parsed.warnings || []).slice();
    parsed.warnings = parsed.baseWarnings.slice();
    var unmatched = [], seen = {}, matched = 0;
    (parsed.rows || []).forEach(function (r) {
      var emp = byCode[norm(r.code)];
      if (emp) {
        matched++;
        r.inMaster = true;
        r.name = r.name || emp.name;
        r.masterName = emp.name;
        r.area = emp.area || '';
        r.pickup = emp.pickup || '';
        r.masterDept = emp.dept || '';
      } else {
        r.inMaster = false;
        if (!seen[norm(r.code)]) { seen[norm(r.code)] = 1; unmatched.push({ code: r.code, name: r.name || '' }); }
      }
    });
    parsed.matchedCount = matched;
    parsed.unmatched = unmatched;
    parsed.duplicateCount = (parsed.duplicates || []).length;
    if (unmatched.length) parsed.warnings.push(unmatched.length + ' كود مش في شيت الموظفين · هيتسجل «مش في الشيت» ويتربط لوحده لو الشيت اتحدث');
    return parsed;
  }

  var PRICE_ALIASES = {
    area: ['اسمالخط', 'الخط', 'خطالسير', 'المنطقة', 'route', 'line'],
    kind: ['نوعالعربية', 'النوع', 'نوعالسيارة', 'vehicle', 'type'],
    seats: ['عدداكراسي', 'عددالكراسي', 'المقاعد', 'السعة', 'seats', 'capacity'],
    shift: ['سعرالوردية', 'سعرالورديه', 'سعرالنهار', 'الوردية', 'shift', 'shiftprice'],
    night: ['سعرالسهر', 'سعرالسهرة', 'سعرالليل', 'السهر', 'night', 'nightprice']
  };

  function parsePrices(data, fileName) {
    var sr = sheetRows(data), rows = sr.rows;
    var map = {}, best = null;
    for (var r = 0; r < Math.min(rows.length, 20); r++) {
      var m = {}, hits = 0;
      for (var c = 0; c < (rows[r] || []).length; c++) {
        var n = norm(rows[r][c]);
        for (var k in PRICE_ALIASES) {
          if (m[k] == null && PRICE_ALIASES[k].some(function (a) { return norm(a) === n; })) { m[k] = c; hits++; }
        }
      }
      if (hits >= 2 && (!best || hits > best.hits)) best = { row: r, map: m, hits: hits };
    }
    var out = { rows: [], warnings: [], fileName: fileName };
    if (!best || best.map.shift == null || best.map.night == null) {
      out.fatal = 'شيت الأسعار لازم يكون فيه عمود «سعر الوردية» وعمود «سعر السهر».';
      return out;
    }
    for (var r2 = best.row + 1; r2 < rows.length; r2++) {
      var row = rows[r2] || [];
      var area = best.map.area != null ? String(row[best.map.area] || '').trim() : '';
      var shift = +String(row[best.map.shift] || '').replace(/[^\d.]/g, '');
      var night = +String(row[best.map.night] || '').replace(/[^\d.]/g, '');
      if (!area && !shift && !night) continue;
      out.rows.push({
        area: area,
        kind: best.map.kind != null ? String(row[best.map.kind] || '').trim() : '',
        seats: best.map.seats != null ? +String(row[best.map.seats] || '').replace(/[^\d]/g, '') || 0 : 0,
        shiftPrice: shift || 0,
        nightPrice: night || 0
      });
    }
    if (!out.rows.length) out.fatal = 'شيت الأسعار فاضي.';
    return out;
  }

  function applyPrices(priceRows) {
    var s = getState(), applied = 0;
    priceRows.forEach(function (p) {
      var v = null;
      if (p.area) {
        var target = norm(p.area);
        s.vehicles.forEach(function (x) {
          if (v || x.kind === 'seven') return;
          if (x.areas.some(function (a) { return norm(a) === target || norm(a).indexOf(target) >= 0; })) v = x;
        });
      }
      if (!v && p.kind) {
        var nk = norm(p.kind);
        s.vehicles.forEach(function (x) {
          if (v) return;
          if (nk.indexOf('7') >= 0 || nk.indexOf('سبع') >= 0) { if (x.kind === 'seven') v = x; }
          else if (nk.indexOf('اتوبيس') >= 0 || nk.indexOf('باص') >= 0) { if (x.kind === 'bus') v = x; }
          else if (nk.indexOf('ميكروباص') >= 0 || nk.indexOf('ميكرو') >= 0) { if (x.kind === 'micro' && !(x.shiftPrice || x.nightPrice)) v = x; }
          else if (nk.indexOf('14') >= 0 || nk.indexOf('عربية') >= 0 || nk.indexOf('سيارة') >= 0) { if (x.kind === 'car') v = x; }
        });
      }
      if (v) {
        if (p.shiftPrice) v.shiftPrice = p.shiftPrice;
        if (p.nightPrice) v.nightPrice = p.nightPrice;
        if (p.seats) v.seats = p.seats;
        applied++;
      }
    });
    s.uploads.prices = { fileName: 'شيت الأسعار', date: todayISO(), rows: priceRows.length, applied: applied };
    saveState();
    return applied;
  }

  /* ---------- run assignment ---------- */
  /* كل يوم ممكن يوصله أكتر من كشف سهر (قسم لكل ملف) وبيتدمجوا في يوم واحد */
  function overnightFor(date) {
    var s = getState();
    var files = (s.nightFiles || []).filter(function (f) { return f.date === date; });
    var master = {};
    (s.employees || []).forEach(function (e) { master[norm(e.code)] = e; });
    var map = {}, conflicts = [], unmatched = [], seenU = {};
    files.forEach(function (f) {
      (f.rows || []).forEach(function (r) {
        var rec = {
          code: r.code, key: norm(r.code), exit: r.exit,
          hours: (r.hours != null ? r.hours : (f.hours != null ? f.hours : null)),
          transport: r.transport, dept: r.dept || f.dept || '', file: f.fileName,
          inMaster: !!master[norm(r.code)]
        };
        if (!rec.inMaster && !seenU[rec.key]) { seenU[rec.key] = 1; unmatched.push({ code: r.code, file: f.fileName }); }
        var prev = map[rec.key];
        if (!prev) { map[rec.key] = rec; return; }
        if (prev.exit !== rec.exit || String(prev.transport || '') !== String(rec.transport || '')) {
          conflicts.push({ code: rec.code, a: prev, b: rec, date: date });
        }
        if (!prev.dept && rec.dept) map[rec.key] = rec;
      });
    });
    return { files: files, map: map, conflicts: conflicts, unmatched: unmatched };
  }

  function overnightMap(date) { return overnightFor(date).map; }

  function addNightFile(file) {
    var s = getState();
    s.nightFiles = s.nightFiles || [];
    file.id = file.id || ('nf' + Date.now() + Math.floor(Math.random() * 1000));
    s.nightFiles.push(file);
    saveState();
    return file;
  }

  function removeNightFile(id) {
    var s = getState();
    s.nightFiles = (s.nightFiles || []).filter(function (f) { return f.id !== id; });
    saveState();
  }

  function updateNightFile(id, patch) {
    var s = getState();
    (s.nightFiles || []).forEach(function (f) { if (f.id === id) { for (var k in patch) f[k] = patch[k]; } });
    saveState();
  }

  function isNight(o) {
    if (!o) return false;
    var tr = norm(o.transport || '');
    if (tr) {
      if (tr.indexOf('سهر') >= 0 || tr.indexOf('ليل') >= 0 || tr.indexOf('اوفر') >= 0 || tr.indexOf('overtime') >= 0) return true;
      if (tr.indexOf('وردي') >= 0 || tr.indexOf('صباح') >= 0 || tr === 'لا') return false;
    }
    return true;   /* اللي في كشف السهر يبقى على رحلة السهر */
  }

  function ridersFor(date) {
    var s = getState();
    var om = overnightMap(date);
    var pm = [], night = [];
    s.employees.forEach(function (e) {
      if (!e.area) return;                    /* مفيش خط = مش بيركب الأتوبيس */
      var ga0 = canonArea(e.area);
      if (ga0 && ga0.noBus) return;           /* مواصلة شخصية */
      var o = om[norm(e.code)];
      var exitMins = o ? o.exit : null;
      var hoursUsed = o ? o.hours : null, hoursDefault = false;
      if (o && exitMins == null) {
        if (hoursUsed == null) { hoursUsed = (s.defaultHours != null ? s.defaultHours : 3); hoursDefault = true; }
        exitMins = 16 * 60 + Math.round(hoursUsed * 60);
      }
      var rec = {
        code: e.code, name: e.name, area: e.area, dept: e.dept || (o && o.dept) || '', pickup: e.pickup,
        exit: exitMins, hours: hoursUsed, hoursDefault: hoursDefault, needsHours: false,
        inMaster: o ? o.inMaster !== false : true
      };
      if (o && isNight(o)) night.push(rec); else pm.push(rec);
    });
    var of = overnightFor(date);
    return { pm: pm, night: night, hasOvernightSheet: of.files.length > 0, conflicts: of.conflicts, files: of.files };
  }

  function weekdayOverrides(date) {
    var s = getState(), wd = weekdayOf(date), out = {};
    (s.overrides || []).forEach(function (o) { if (o.wd === wd) out[o.code] = o.to; });
    return out;
  }

  function areaMatch(a, area) {
    var ca = canonArea(a), cb = canonArea(area);
    if (ca && cb) return ca.name === cb.name;
    var x = norm(a), y = norm(area);
    if (!x || !y) return false;
    return x === y || y.indexOf(x) >= 0 || x.indexOf(y) >= 0;
  }

  /* التوزيع على مستوى الخط: كل ركاب الخط في نفس الرحلة مع بعض،
     وبعدها أصغر عربية في الخط تشيل العدد كله. الـ٧ راكب للطوارئ بس. */
  function computeRun(date, run) {
    var s = getState();
    var all = ridersFor(date);
    var list = run === 'pm' ? all.pm : all.night;
    var fleet = s.vehicles.filter(function (v) { return v.kind !== 'seven'; });
    var seven = sevenVehicle();

    var groups = [], byKey = {};
    fleet.forEach(function (v) {
      var key = v.areas.map(norm).sort().join('|');
      if (!byKey[key]) { byKey[key] = { vehicles: [], riders: [], key: key }; groups.push(byKey[key]); }
      byKey[key].vehicles.push(v);
    });
    groups.sort(function (a, b) { return a.vehicles[0].areas.length - b.vehicles[0].areas.length; });

    var unassigned = [];
    list.forEach(function (r) {
      for (var i = 0; i < groups.length; i++) {
        var g = groups[i];
        if (g.vehicles[0].areas.some(function (a) { return areaMatch(a, r.area); })) { g.riders.push(r); return; }
      }
      unassigned.push(r);
    });

    var buckets = {}, notes = {};
    fleet.forEach(function (v) { buckets[v.id] = []; });
    var sevenRiders = [], sevenFor = [], sevenInfo = [];

    groups.forEach(function (g) {
      var pool = g.vehicles.slice().sort(function (a, b) { return a.seats - b.seats; });
      var remaining = g.riders.slice();
      var total = remaining.length;
      if (!total) return;
      var parts = [];
      while (remaining.length) {
        var empty = pool.filter(function (v) { return buckets[v.id].length === 0 && !notes[v.id]; });
        if (!empty.length) break;
        var fit = null;
        empty.forEach(function (v) { if (v.seats >= remaining.length && (!fit || v.seats < fit.seats)) fit = v; });
        if (fit) {
          buckets[fit.id] = remaining.slice();
          parts.push({ v: fit, n: remaining.length });
          remaining = [];
        } else {
          var big = empty[0];
          empty.forEach(function (v) { if (v.seats > big.seats) big = v; });
          var take = remaining.splice(0, big.seats);
          buckets[big.id] = take;
          parts.push({ v: big, n: take.length });
        }
      }
      if (remaining.length) {
        var anyRoom = g.vehicles.some(function (v) { return buckets[v.id].length < v.seats; });
        if (s.sevenEnabled && seven && !anyRoom && (sevenRiders.length + remaining.length) <= seven.seats) {
          sevenRiders = sevenRiders.concat(remaining);
          sevenFor.push(g.vehicles[0].areas.join(' / '));
          sevenInfo.push({
            route: g.vehicles[0].areas.join(' / '),
            n: remaining.length,
            why: g.vehicles.map(function (v) { return v.name + ' ' + arNum(buckets[v.id].length) + '/' + arNum(v.seats); }).join(' · ')
          });
          parts.push({ v: seven, n: remaining.length });
        } else {
          var target = pool[pool.length - 1];
          buckets[target.id] = buckets[target.id].concat(remaining);
          parts.push({ v: target, n: remaining.length });
        }
        remaining = [];
      }
      if (parts.length > 1) {
        var byV = [];
        parts.forEach(function (p) {
          var f = null;
          byV.forEach(function (q) { if (!f && q.v.id === p.v.id) f = q; });
          if (f) f.n += p.n; else byV.push({ v: p.v, n: p.n });
        });
        byV.forEach(function (p) {
          var others = byV.filter(function (q) { return q.v.id !== p.v.id; })
            .map(function (q) { return q.v.name + ' ' + arNum(q.n); }).join(' · ');
          notes[p.v.id] = 'الخط كله ' + arNum(total) + ' · العربية دي عليها ' + arNum(p.n) + (others ? (' · ' + others) : '');
        });
      }
    });

    if (unassigned.length && s.sevenEnabled && seven && (sevenRiders.length + unassigned.length) <= seven.seats) {
      sevenInfo.push({ route: 'خطوط مش مربوطة بعربية', n: unassigned.length, why: 'مفيش عربية على الخط' });
      sevenRiders = sevenRiders.concat(unassigned);
      sevenFor.push('خطوط من غير عربية');
      unassigned = [];
    }

    var ov = weekdayOverrides(date);
    list.forEach(function (r) {
      var to = ov[r.code];
      if (!to || !buckets[to]) return;
      fleet.forEach(function (v) {
        var i = buckets[v.id].indexOf(r);
        if (i >= 0) buckets[v.id].splice(i, 1);
      });
      var si = sevenRiders.indexOf(r);
      if (si >= 0) sevenRiders.splice(si, 1);
      buckets[to].push(r);
    });

    var cards = fleet.map(function (v) {
      var riders = buckets[v.id];
      return {
        v: v, riders: riders, count: riders.length,
        flag: riders.length === 0 ? 'empty' : (riders.length > v.seats ? 'over' : 'ok'),
        over: Math.max(0, riders.length - v.seats),
        note: notes[v.id] || '', movedToSeven: false
      };
    });

    var sevenCard = null;
    if (seven) {
      sevenCard = {
        v: seven, seats: seven.seats, riders: sevenRiders, count: sevenRiders.length, movedToSeven: false,
        flag: sevenRiders.length > seven.seats ? 'over' : (sevenRiders.length ? 'seven' : 'empty'),
        info: sevenInfo,
        over: Math.max(0, sevenRiders.length - seven.seats),
        servedRoutes: sevenFor, note: ''
      };
    }

    var totals = { riders: list.length, used: 0, over: 0, empty: 0, moved: 0, unmapped: unassigned.length, overRiders: 0 };
    cards.concat(sevenCard ? [sevenCard] : []).forEach(function (c) {
      if (c.count > 0) totals.used++;
      if (c.flag === 'over') { totals.over++; totals.overRiders += Math.max(0, c.count - (c.seats || (c.v && c.v.seats) || 0)); }
      if (c.flag === 'empty') totals.empty++;
    });

    var cost = { actual: 0, full: 0, savings: 0, known: pricesKnown() };
    if (cost.known) {
      cards.forEach(function (c) { cost.full += priceOf(c.v, run); });
      cards.forEach(function (c) { if (c.count > 0) cost.actual += priceOf(c.v, run); });
      if (sevenCard && sevenCard.count > 0) cost.actual += priceOf(sevenCard.v, run);
      cost.savings = Math.max(0, cost.full - cost.actual);
    }

    return { run: run, date: date, cards: cards, seven: sevenCard, unmapped: unassigned, totals: totals, cost: cost };
  }

  /* ---------- بيان السيارات الساهرة ---------- */
  /* ---------- بيان موقف السيارات ---------- */
  var STATUS_AR = { line: 'على الخط', night: 'ساهرة', both: 'على الخط + ساهرة', empty: 'فاضية', garage: 'في الورشة' };

  function kindLabelOf(kind) {
    return kind === 'bus' ? 'أتوبيس' : (kind === 'micro' ? 'ميكروباص' : (kind === 'seven' ? '٧ راكب' : 'عربية'));
  }

  function fleetStatus(date) {
    date = date || todayISO();
    var day = computeDay(date);
    var s = getState();
    var garage = (s.garage && s.garage[date]) ? s.garage[date] : [];
    var rows = [], totals = { line: 0, night: 0, both: 0, empty: 0, garage: 0 };
    s.vehicles.forEach(function (v) {
      var pm = 0, night = 0, nExit = null;
      if (v.kind === 'seven') {
        if (day.pm.seven && day.pm.seven.v.id === v.id) pm = day.pm.seven.count;
        if (day.night.seven && day.night.seven.v.id === v.id) {
          night = day.night.seven.count;
          day.night.seven.riders.forEach(function (r) { if (r.exit != null && (nExit == null || r.exit > nExit)) nExit = r.exit; });
        }
      } else {
        day.pm.cards.forEach(function (c) { if (c.v.id === v.id) pm = c.count; });
        day.night.cards.forEach(function (c) {
          if (c.v.id !== v.id) return;
          night = c.count;
          c.riders.forEach(function (r) { if (r.exit != null && (nExit == null || r.exit > nExit)) nExit = r.exit; });
        });
      }
      var inGarage = garage.indexOf(v.id) >= 0;
      var st = inGarage ? 'garage' : (pm && night ? 'both' : (night ? 'night' : (pm ? 'line' : 'empty')));
      totals[st] = (totals[st] || 0) + 1;
      rows.push({
        id: v.id, name: v.name, kind: v.kind, kindLabel: kindLabelOf(v.kind),
        driver: v.driver || '', route: (v.areas || []).join(' / ') || (v.kind === 'seven' ? 'طوارئ · أي خط' : '—'),
        pm: pm, night: night, seats: v.seats, depart: nExit,
        status: st, statusLabel: STATUS_AR[st], garage: inGarage
      });
    });
    return { date: date, rows: rows, totals: totals, hasNightSheet: day.hasNightSheet, vehicles: rows.length };
  }

  function setGarage(date, id, on) {
    var s = getState();
    s.garage = s.garage || {};
    var list = s.garage[date] || [];
    var k = norm(id);
    var has = list.some(function (x) { return norm(x) === k; });
    if (on && !has) list.push(id);
    if (!on && has) list = list.filter(function (x) { return norm(x) !== k; });
    if (list.length) s.garage[date] = list; else delete s.garage[date];
    saveState();
    return { ok: true, garage: !!on };
  }

  function sortRiders(arr) {
    return arr.slice().sort(function (a, b) { return (a.pickup || a.area || '').localeCompare(b.pickup || b.area || '', 'ar'); });
  }

  function kLabelOf(k) {
    return k === 'bus' ? 'أتوبيس' : (k === 'micro' ? 'ميكروباص' : (k === 'seven' ? '٧ راكب' : 'عربية'));
  }

  /* run: 'pm' وردية ٤ العصر · 'night' السهر · 'both' الاتنين مع بعض */
  function runReport(date, dept, run) {
    date = date || todayISO();
    run = (run === 'pm' || run === 'both') ? run : 'night';
    var day = computeDay(date);
    var want = dept ? norm(dept) : '';
    var out = {
      date: date, dept: dept || '', run: run,
      vehicles: [], depts: [], riders: 0, ridersPm: 0, ridersNight: 0,
      over: 0, unassigned: 0, missingSheet: !day.hasNightSheet
    };

    var deptMap = {};
    function collect(r) { if (r && r.dept) deptMap[r.dept] = 1; }
    day.night.cards.forEach(function (c) { (c.riders || []).forEach(collect); });
    if (day.night.seven) (day.night.seven.riders || []).forEach(collect);
    out.depts = Object.keys(deptMap).sort();

    var byId = {}, order = [];
    function slot(card) {
      if (!byId[card.v.id]) {
        byId[card.v.id] = {
          id: card.v.id, name: card.v.name, kind: card.v.kind, kindLabel: kLabelOf(card.v.kind),
          driver: card.v.driver || '', seats: card.v.seats, routes: [],
          pmRiders: [], nightRiders: [], pmCount: 0, nightCount: 0,
          info: [], overflow: false
        };
        order.push(card.v.id);
      }
      return byId[card.v.id];
    }

    if (run !== 'night') {
      var pmList = day.pm.cards.map(function (c) { return { card: c, seven: false }; });
      if (day.pm.seven) pmList.push({ card: day.pm.seven, seven: true });
      pmList.forEach(function (x) {
        var riders = (x.card.riders || []).slice();
        if (!riders.length) return;
        var s = slot(x.card);
        s.pmRiders = sortRiders(riders);
        s.pmCount = riders.length;
        s.routes = s.routes.concat(x.seven ? (x.card.servedRoutes || ['طوارئ']) : (x.card.v.areas || []));
      });
    }

    if (run !== 'pm') {
      var nList = day.night.cards.map(function (c) { return { card: c, seven: false }; });
      if (day.night.seven) nList.push({ card: day.night.seven, seven: true });
      nList.forEach(function (x) {
        var riders = (x.card.riders || []).filter(function (r) { return !want || norm(r.dept || 'غير محدد') === want; });
        if (!riders.length) return;
        var s = slot(x.card);
        s.nightRiders = sortRiders(riders);
        s.nightCount = riders.length;
        if (!x.seven) s.routes = s.routes.concat(x.card.v.areas || []);
        if (x.seven) {
          s.routes = s.routes.concat(x.card.servedRoutes || ['طوارئ']);
          s.info = (x.card.info || []).slice();
          s.overflow = !!(x.card.info && x.card.info.length);
        }
      });
    }

    out.vehicles = order.map(function (id, oi) {
      var s = byId[id];
      s.ord = oi;
      var uniq = [];
      s.routes.forEach(function (r) { if (r && uniq.indexOf(r) < 0) uniq.push(r); });
      s.route = uniq.join(' / ') || (s.kind === 'seven' ? 'طوارئ · أي خط' : '—');
      s.count = s.pmCount + s.nightCount;
      s.over = Math.max(0, s.pmCount - s.seats) + Math.max(0, s.nightCount - s.seats);
      var exits = [];
      s.nightRiders.forEach(function (r) { if (r.exit != null) exits.push(r.exit); });
      s.pmDepart = s.pmCount ? 960 : null;
      s.nightDepart = exits.length ? Math.max.apply(null, exits) : null;
      s.depart = run === 'pm' ? s.pmDepart : (run === 'night' ? s.nightDepart : null);
      s.riders = run === 'pm' ? s.pmRiders : (run === 'night' ? s.nightRiders : s.pmRiders.concat(s.nightRiders));
      out.ridersPm += s.pmCount;
      out.ridersNight += s.nightCount;
      out.over += s.over;
      return s;
    });

    /* الأرقام كلها بتتحسب من نفس قائمة العربيات اللي الكروت والعناوين بتقرا منها */
    out.ridersPm = 0; out.ridersNight = 0; out.over = 0;
    out.vehicles.forEach(function (v) {
      out.ridersPm += v.pmCount;
      out.ridersNight += v.nightCount;
      out.over += v.over;
    });
    out.riders = run === 'pm' ? out.ridersPm : (run === 'night' ? out.ridersNight : out.ridersPm + out.ridersNight);
    out.unassigned = run === 'pm' ? 0 : day.night.unmapped.length;
    out.vehicles.sort(function (a, b) {
      var ka = a.kind === 'seven' ? 9 : 0, kb = b.kind === 'seven' ? 9 : 0;
      return ka - kb || b.count - a.count;
    });
    return out;
  }

  function nightReport(date, dept) { return runReport(date, dept, 'night'); }

  /* تجميع عربيات الكشف تحت خطوطها: كل خط عنوان، وتحته عربياته وركابه */
  function routeGroups(rep) {
    var groups = [], map = {};
    (rep.vehicles || []).forEach(function (v) {
      var isSeven = v.kind === 'seven';
      var key = isSeven ? '__seven' : (v.route || '—');
      if (!map[key]) {
        map[key] = {
          key: key,
          label: isSeven ? 'طوارئ · أي خط' : ('خط ' + (v.route || '—')),
          vehicles: [], riders: 0, ord: v.ord == null ? 999 : v.ord
        };
        groups.push(map[key]);
      }
      map[key].vehicles.push(v);
      map[key].riders += v.count || 0;
    });
    groups.forEach(function (g) {
      g.vehicles.sort(function (a, b) { return b.count - a.count; });
    });
    groups.sort(function (a, b) { return a.ord - b.ord; });
    return groups;
  }


  function computeDay(date) {
    date = date || todayISO();
    var s = getState();
    var noRoute = 0;
    s.employees.forEach(function (e) {
      if (!e.area) { noRoute++; return; }
      var ga = canonArea(e.area);
      if (ga && ga.noBus) noRoute++;
    });
    var pm = computeRun(date, 'pm');
    var night = computeRun(date, 'night');
    var depts = {}, exits = [];
    night.cards.forEach(function (c) {
      c.riders.forEach(function (r) {
        var d = r.dept || 'غير محدد';
        depts[d] = (depts[d] || 0) + 1;
        if (r.exit != null) exits.push(r.exit);
      });
    });
    if (night.seven) night.seven.riders.forEach(function (r) {
      var d = r.dept || 'غير محدد';
      depts[d] = (depts[d] || 0) + 1;
      if (r.exit != null) exits.push(r.exit);
    });
    var avgExit = exits.length ? Math.round(exits.reduce(function (a, b) { return a + b; }, 0) / exits.length) : null;
    var avgHours = exits.length ? Math.round((exits.reduce(function (a, b) { return a + b; }, 0) / exits.length - 16 * 60) / 6) / 10 : null;
    var of = overnightFor(date);
    var day = {
      date: date,
      pm: pm,
      night: night,
      conflicts: of.conflicts,
      nightFiles: of.files,
      unmatchedNight: of.unmatched,
      depts: depts,
      avgExit: avgExit,
      avgHours: avgHours,
      riders: pm.totals.riders + night.totals.riders,
      vehiclesUsed: (function () {
        var ids = {};
        [pm, night].forEach(function (r) {
          r.cards.forEach(function (c) { if (c.count > 0) ids[c.v.id] = 1; });
          if (r.seven && r.seven.count > 0) ids[r.seven.v.id] = 1;
        });
        return Object.keys(ids).length;
      })(),
      over: pm.totals.over + night.totals.over,
      overRiders: pm.totals.overRiders + night.totals.overRiders,
      hasNightSheet: of.files.length > 0,
      savings: (pm.cost.known ? pm.cost.savings : 0) + (night.cost.known ? night.cost.savings : 0),
      pricesKnown: pm.cost.known || night.cost.known,
      noRoute: noRoute
    };
    day.meals = mealsInfo(day);
    return day;
  }

  /* ---------- history ---------- */
  /* الوجبات: الحد مش متحدد لحد ما صاحب البرنامج يقول بعد كام ساعة */
  function mealsInfo(day) {
    var s = getState();
    var t = s.mealThreshold;
    var per = s.mealsPerPerson != null ? s.mealsPerPerson : 1;
    var out = { known: t != null, threshold: t, per: per, total: 0, eligible: 0, byDept: {} };
    var list = [];
    day.night.cards.forEach(function (c) { c.riders.forEach(function (r) { list.push(r); }); });
    if (day.night.seven) day.night.seven.riders.forEach(function (r) { list.push(r); });
    list.forEach(function (r) {
      var hrs = r.hours != null ? r.hours : (r.exit != null ? (r.exit - 16 * 60) / 60 : null);
      var meal = (t != null && hrs != null && hrs >= t) ? per : 0;
      r.meal = meal;
      if (meal) {
        out.eligible++;
        out.total += meal;
        var d = r.dept || 'غير محدد';
        out.byDept[d] = (out.byDept[d] || 0) + meal;
      }
    });
    return out;
  }

  function recordHistory(day) {
    var s = getState();
    var snap = {
      date: day.date,
      pm: {}, night: {},
      depts: day.depts,
      avgExit: day.avgExit,
      riders: day.riders,
      savings: day.savings
    };
    day.pm.cards.forEach(function (c) { snap.pm[c.v.id] = c.count; });
    if (day.pm.seven) snap.pm[day.pm.seven.v.id] = day.pm.seven.count;
    day.night.cards.forEach(function (c) { snap.night[c.v.id] = c.count; });
    if (day.night.seven) snap.night[day.night.seven.v.id] = day.night.seven.count;
    var idx = -1;
    for (var i = 0; i < s.history.length; i++) if (s.history[i].date === day.date) idx = i;
    if (idx >= 0) s.history[idx] = snap; else s.history.push(snap);
    s.history.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    if (s.history.length > 180) s.history = s.history.slice(-180);
    saveState();
  }

  function historyLast(n, before) {
    var s = getState();
    var arr = s.history.filter(function (h) { return !before || h.date <= before; });
    return arr.slice(-n);
  }

  /* ---------- analytics ---------- */
  function occupancyRows(day) {
    var rows = [];
    ['pm', 'night'].forEach(function (run) {
      var r = day[run];
      r.cards.forEach(function (c) {
        if (c.count === 0 && c.v.kind !== 'seven') return;
        rows.push({ name: c.v.name + (run === 'pm' ? ' · ٤ العصر' : ' · السهر'), count: c.count, seats: c.v.seats, pct: c.v.seats ? Math.round(c.count / c.v.seats * 100) : 0, run: run });
      });
      if (r.seven && r.seven.count > 0) rows.push({ name: r.seven.v.name + ' · ' + (run === 'pm' ? '٤ العصر' : 'السهر'), count: r.seven.count, seats: r.seven.seats, pct: r.seven.seats ? Math.round(r.seven.count / r.seven.seats * 100) : 0, run: run });
    });
    return rows;
  }

  function costSummary(day) {
    var known = day.pricesKnown;
    var today = day.savings || 0;
    return {
      known: known,
      today: today,
      week: today * 7,
      month: today * MONTHLY_WORK_DAYS,
      actual: day.pm.cost.actual + day.night.cost.actual,
      full: day.pm.cost.full + day.night.cost.full
    };
  }

  function deptRows(day) {
    var keys = Object.keys(day.depts);
    var total = keys.reduce(function (a, k) { return a + day.depts[k]; }, 0) || 1;
    return keys.map(function (k) {
      var series = historyLast(7, day.date).map(function (h) { return (h.depts && h.depts[k]) || 0; });
      return { name: k, count: day.depts[k], pct: Math.round(day.depts[k] / total * 100), series: series };
    }).sort(function (a, b) { return b.count - a.count; });
  }

  function repeatRows(limit) {
    var s = getState();
    var counts = {};
    s.history.forEach(function (h) {
      // history keeps only per-dept counts; use overnight sheets for repeat analysis
    });
    (s.nightFiles || []).forEach(function (f) {
      (f.rows || []).forEach(function (o) {
        if (!isNight(o)) return;
        if (!counts[o.code]) counts[o.code] = { code: o.code, nights: 0, lastExit: null };
        counts[o.code].nights++;
        if (o.exit != null) counts[o.code].lastExit = o.exit;
      });
    });
    var names = {};
    s.employees.forEach(function (e) { names[e.code] = e.name + (e.dept ? ' · ' + e.dept : ''); });
    var arr = Object.keys(counts).map(function (k) {
      return { code: k, name: names[k] || ('موظف ' + k), nights: counts[k].nights, lastExit: counts[k].lastExit };
    }).filter(function (x) { return x.nights > 1; });
    arr.sort(function (a, b) { return b.nights - a.nights; });
    return arr.slice(0, limit || 5);
  }

  function predictions(day) {
    var s = getState();
    var tomorrow = addDays(day.date, 1);
    var wd = weekdayOf(tomorrow);
    var hist = s.history.filter(function (h) { return weekdayOf(h.date) === wd; });
    var out = { date: tomorrow, days: hist.length, rows: [] };
    var depts = {};
    hist.forEach(function (h) {
      Object.keys(h.depts || {}).forEach(function (k) { depts[k] = (depts[k] || 0) + h.depts[k]; });
    });
    var n = Math.max(hist.length, 1);
    Object.keys(depts).forEach(function (k) {
      var avg = Math.round(depts[k] / n);
      if (avg > 0) out.rows.push({ name: k, avg: avg, samples: hist.length });
    });
    out.rows.sort(function (a, b) { return b.avg - a.avg; });
    // route overcrowding risk: linear trend of night counts per vehicle over last 7 days
    var last = s.history.slice(-7);
    out.risk = [];
    if (last.length >= 3) {
      s.vehicles.forEach(function (v) {
        var ys = last.map(function (h) { return (h.night && h.night[v.id]) || 0; });
        var trend = slope(ys);
        var proj = ys[ys.length - 1] + trend;
        if (proj > v.seats * 0.9 && v.seats > 0) {
          out.risk.push({ name: v.name, seats: v.seats, last: ys[ys.length - 1], proj: Math.round(proj), trend: Math.round(trend * 10) / 10 });
        }
      });
    }
    return out;
  }

  function slope(ys) {
    var n = ys.length; if (n < 2) return 0;
    var sx = 0, sy = 0, sxy = 0, sxx = 0;
    for (var i = 0; i < n; i++) { sx += i; sy += ys[i]; sxy += i * ys[i]; sxx += i * i; }
    var den = n * sxx - sx * sx;
    if (!den) return 0;
    return (n * sxy - sx * sy) / den;
  }

  function fleetActiveCount() {
    var s = getState();
    return s.vehicles.filter(function (v) { return v.kind !== 'seven' || s.sevenEnabled; }).length;
  }

  function learningStatus() {
    var s = getState();
    return {
      days: s.history.length,
      overrides: (s.overrides || []).length,
      mode: s.mode
    };
  }

  /* ---------- mutations ---------- */

  function addOverride(code, toVehicleId, date) {
    var s = getState();
    s.overrides = s.overrides.filter(function (o) { return !(o.code === code && o.wd === weekdayOf(date)); });
    s.overrides.push({ code: code, to: toVehicleId, wd: weekdayOf(date), date: date });
    if (s.overrides.length > 400) s.overrides = s.overrides.slice(-400);
    saveState();
  }
  function moveRider(date, run, code, toVehicleId) {
    addOverride(code, toVehicleId, date);
  }

  /* ---------- قاعدة الموظفين: إضافة/تعديل/حذف ---------- */
  function employeeByCode(code) {
    var s = getState(), k = norm(code);
    for (var i = 0; i < s.employees.length; i++) if (norm(s.employees[i].code) === k) return s.employees[i];
    return null;
  }

  function buildEmployee(rec) {
    var area = String(rec.area || '').trim();
    var g = canonArea(area);
    return {
      code: String(rec.code || '').trim(),
      name: String(rec.name || '').trim(),
      job: String(rec.job || '').trim(),
      dept: String(rec.dept || '').trim(),
      area: area,
      areaCanon: g ? g.name : '',
      nightArea: String(rec.nightArea || '').trim(),
      pickup: String(rec.pickup || '').trim(),
      note: String(rec.note || '').trim(),
      noRoute: !area,
      noBus: !!(g && g.noBus)
    };
  }

  function saveEmployee(rec) {
    var s = getState();
    var row = buildEmployee(rec);
    if (!row.code || !row.name) return { ok: false, error: 'الكود والاسم مطلوبين' };
    var k = norm(row.code), idx = -1;
    for (var i = 0; i < s.employees.length; i++) if (norm(s.employees[i].code) === k) { idx = i; break; }
    if (idx >= 0) s.employees[idx] = row; else s.employees.push(row);
    saveState();
    return { ok: true, added: idx < 0, count: s.employees.length };
  }

  function deleteEmployee(code) {
    var s = getState(), k = norm(code), before = s.employees.length;
    s.employees = s.employees.filter(function (e) { return norm(e.code) !== k; });
    saveState();
    return { ok: s.employees.length < before, count: s.employees.length };
  }

  /* ---------- قاعدة الخطوط ---------- */
  function saveRoute(rec) {
    var s = getState();
    if (!s.routes) s.routes = [];
    var r = null;
    if (rec.id) s.routes.forEach(function (x) { if (x.id === rec.id) r = x; });
    var name = String(rec.name || '').trim();
    if (!name) return { ok: false, error: 'اسم الخط مطلوب' };
    var isNew = !r;
    if (!r) { r = { id: 'rt' + Date.now().toString(36) }; s.routes.push(r); }
    r.name = name;
    r.area = String(rec.area || name).trim();
    r.pickups = (rec.pickups || []).map(function (x) { return String(x || '').trim(); }).filter(function (x) { return !!x; });
    r.note = String(rec.note || '').trim();
    if (rec.vehicleId) {
      s.vehicles.forEach(function (v) {
        v.areas = v.areas || [];
        var has = v.areas.some(function (a) { return norm(a) === norm(r.area); });
        if (v.id === rec.vehicleId && !has) v.areas.push(r.area);
        else if (v.id !== rec.vehicleId && has) v.areas = v.areas.filter(function (a) { return norm(a) !== norm(r.area); });
      });
    }
    saveState();
    return { ok: true, added: isNew, id: r.id };
  }

  function deleteRoute(id) {
    var s = getState();
    s.routes = (s.routes || []).filter(function (r) { return r.id !== id; });
    saveState();
    return { ok: true };
  }

  function routeByName(name) {
    var s = getState(), k = norm(name);
    var hit = null;
    (s.routes || []).forEach(function (r) { if (!hit && (norm(r.name) === k || norm(r.area) === k)) hit = r; });
    return hit;
  }

  function pickupsFor(name) {
    var r = routeByName(name);
    return (r && r.pickups) ? r.pickups.slice() : [];
  }

  /* ---------- قاعدة الأسطول ---------- */
  function saveVehicle(rec) {
    var s = getState();
    var v = null;
    if (rec.id) s.vehicles.forEach(function (x) { if (x.id === rec.id) v = x; });
    var isNew = !v;
    if (!v) { v = { id: 'v' + Date.now().toString(36) }; s.vehicles.push(v); }
    v.name = String(rec.name || '').trim() || 'عربية';
    v.kind = rec.kind || 'micro';
    v.seats = Math.max(1, +rec.seats || 14);
    v.driver = String(rec.driver || '').trim();
    v.shiftPrice = +rec.shiftPrice || 0;
    v.nightPrice = +rec.nightPrice || 0;
    v.areas = (rec.areas || []).slice();
    saveState();
    return { ok: true, added: isNew };
  }

  function deleteVehicle(id) {
    var s = getState();
    s.vehicles = s.vehicles.filter(function (v) { return v.id !== id; });
    saveState();
    return { ok: true, count: s.vehicles.length };
  }

  /* تصدير كل البيانات في ملف JSON واحد، واستيراده على أي جهاز */
  function exportAll() {
    var s = getState();
    var parts = splitParts(s);
    var out = { app: 'khoutot', format: 1, exportedAt: new Date().toISOString(), parts: parts };
    return {
      name: 'بيانات-خطوط-الورديات-' + todayISO() + '.json',
      text: JSON.stringify(out, null, 1)
    };
  }

  function importAll(text) {
    var o = null;
    try { o = JSON.parse(String(text)); } catch (e) { return { ok: false, error: 'الملف مش JSON صالح' }; }
    if (!o || o.app !== 'khoutot' || !o.parts) return { ok: false, error: 'الملف ده مش ملف بيانات خطوط الورديات' };
    var p = o.parts;
    PARTS.forEach(function (k) {
      if (p[k] != null) Store.set(k, JSON.stringify(p[k]));
    });
    var days = p.days || {};
    Store.keys().forEach(function (k) {
      if (k.indexOf('days/') === 0 && !days[k.slice(5)]) Store.del(k);
    });
    Object.keys(days).forEach(function (d) { Store.set('days/' + d, JSON.stringify(days[d])); });
    state = null;
    written = {};
    var st = loadState();
    return {
      ok: true,
      employees: (st.employees || []).length,
      days: Object.keys(days).length,
      vehicles: (st.vehicles || []).length
    };
  }

  function backupNow() { return Store.backup(); }
  function storageInfo() { return { where: Store.where(), keys: Store.keys().length }; }

  global.Core = {
    arNum: arNum, arDate: arDate, arTime: arTime, arExit: arExit, todayISO: todayISO, addDays: addDays, weekdayOf: weekdayOf,
    isoOf: isoOf, norm: norm, parseTime: parseTime,
    getState: getState, loadState: loadState, saveState: saveState, blankState: blankState,
    vehicleById: vehicleById, sevenVehicle: sevenVehicle, priceOf: priceOf, pricesKnown: pricesKnown,
    parseEmployees: parseEmployees, colLetter: colLetter, parseOvernight: parseOvernight, inspectNightImport: inspectNightImport, parsePrices: parsePrices, applyPrices: applyPrices,
    computeDay: computeDay, recordHistory: recordHistory, historyLast: historyLast,
    occupancyRows: occupancyRows, costSummary: costSummary, deptRows: deptRows, repeatRows: repeatRows,
    predictions: predictions, learningStatus: learningStatus, fleetActiveCount: fleetActiveCount,
    mealsInfo: mealsInfo,
    isErr: isErr, parseHours: parseHours, canonArea: canonArea, geoAreas: geoAreas, geoAreaNames: geoAreaNames, DEFAULT_HOURS: 3, overnightFor: overnightFor, addNightFile: addNightFile, removeNightFile: removeNightFile,
    updateNightFile: updateNightFile, addOverride: addOverride, moveRider: moveRider,
    isNight: isNight, ridersFor: ridersFor, nightReport: nightReport, runReport: runReport, routeGroups: routeGroups, fleetStatus: fleetStatus, setGarage: setGarage, STATUS_AR: STATUS_AR, WD_AR: WD_AR, MONTHLY_WORK_DAYS: MONTHLY_WORK_DAYS, norm: norm,
    employeeByCode: employeeByCode, saveEmployee: saveEmployee, deleteEmployee: deleteEmployee,
    saveRoute: saveRoute, deleteRoute: deleteRoute, routeByName: routeByName, pickupsFor: pickupsFor,
    saveVehicle: saveVehicle, deleteVehicle: deleteVehicle, backupNow: backupNow, exportAll: exportAll, importAll: importAll, storageInfo: storageInfo
  };
})(window);
