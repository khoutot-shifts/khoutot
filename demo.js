/* بيانات تجريبية — أسماء وهمية بالكامل، مفيش أي بيانات حقيقية */
(function (global) {
  'use strict';

  var AREAS = [
    ['سيتي', 9, 4, 'ميدان الساعة'],
    ['موقف الأزهر', 6, 3, 'موقف الأزهر'],
    ['٢٥ يناير', 5, 2, 'شارع ٢٥ يناير'],
    ['الوليديه', 5, 2, 'مدخل الوليديه'],
    ['كوبري العصاره', 4, 2, 'كوبري العصاره'],
    ['بني مر', 3, 1, 'بني مر'],
    ['بني زيد', 3, 1, 'بني زيد'],
    ['عرب العوامر', 3, 3, 'عرب العوامر'],
    ['ابنوب', 13, 9, 'ابنوب'],
    ['منفلوط', 2, 2, 'منفلوط'],
    ['بني حسين', 2, 1, 'بني حسين'],
    ['منقباد', 2, 1, 'منقباد'],
    ['الشادر', 1, 1, 'الشادر'],
    ['الأربعين', 1, 0, 'الأربعين'],
    ['المعلمين', 1, 1, 'المعلمين'],
    ['النزلة', 1, 1, 'النزلة'],
    ['الوسيطي', 1, 0, 'الوسيطي'],
    ['أسيوط الجديدة', 1, 1, 'أسيوط الجديدة']
  ];

  var DEPTS = ['الإنتاج', 'الإنتاج', 'الإنتاج', 'الجودة', 'التخزين', 'التخزين', 'الصيانة', 'التعبئة', 'الأمن'];

  function seed(state, dateISO) {
    var today = dateISO || global.Core.todayISO();
    state.mode = 'demo';
    state.employees = [];
    state.nightFiles = [];
    state.vehicles.forEach(function (v) {
      if (v.id === 'bus1') { v.shiftPrice = 900; v.nightPrice = 700; v.driver = 'سواق ١'; }
      if (v.id === 'mb1') { v.shiftPrice = 450; v.nightPrice = 380; v.driver = 'سواق ٢'; }
      if (v.id === 'mb2') { v.shiftPrice = 450; v.nightPrice = 380; v.driver = 'سواق ٣'; }
      if (v.id === 'car14') { v.shiftPrice = 420; v.nightPrice = 350; v.driver = 'سواق ٤'; }
      if (v.id === 'car7') { v.shiftPrice = 250; v.nightPrice = 220; v.driver = 'سواق ٥'; }
    });

    var n = 0, nightRows = [], di = 0;
    AREAS.forEach(function (a) {
      var area = a[0], pm = a[1], night = a[2], landmark = a[3];
      var total = pm + night;
      for (var i = 0; i < total; i++) {
        n++;
        var code = String(10000 + n);
        var isNight = i >= pm;
        var dept = isNight ? DEPTS[di++ % DEPTS.length] : '';
        state.employees.push({
          code: code,
          name: 'موظف ' + global.Core.arNum(n),
          area: area,
          dept: dept,
          pickup: landmark
        });
        if (isNight) {
          nightRows.push({ code: code, exit: null, hours: (n % 37 === 0 ? 13.5 : (n % 5 === 0 ? 4 : 3)), transport: 'سهر', dept: dept });
        }
      }
    });

    /* كل قسم بيبعت كشفه لوحده */
    var byDept = {};
    nightRows.forEach(function (r) { (byDept[r.dept] = byDept[r.dept] || []).push(r); });
    var di2 = 0;
    Object.keys(byDept).forEach(function (dept) {
      di2++;
      state.nightFiles.push({
        id: 'demo-nf-' + di2,
        fileName: 'سهر ' + dept + ' (تجريبي).xlsx',
        date: today,
        dept: dept,
        hours: null,
        rows: byDept[dept]
      });
    });
    state.uploads = {
      employees: { fileName: 'شيت الموظفين (تجريبي).xlsx', date: today, rows: state.employees.length },
      prices: { fileName: 'شيت الأسعار (تجريبي).xlsx', date: today, rows: 5, applied: 5, demo: true }
    };

    /* تاريخ ١٠ أيام للتحليلات والتوقعات */
    var nightCurve = { bus1: [14, 15, 16, 17, 18, 19, 20], mb1: [4, 5, 5, 6, 6, 7, 7], mb2: [3, 3, 4, 4, 4, 5, 5], car14: [9, 10, 10, 11, 12, 12, 13], car7: [0, 2, 2, 3, 3, 4, 4] };
    var pmCurve = { bus1: [36, 37, 38, 38, 37, 38, 38], mb1: [7, 7, 6, 7, 7, 7, 7], mb2: [6, 6, 6, 6, 6, 6, 6], car14: [12, 12, 11, 12, 12, 12, 12], car7: [0, 0, 0, 0, 0, 0, 0] };
    var deptKeys = ['الإنتاج', 'الجودة', 'التخزين', 'الصيانة', 'التعبئة', 'الأمن'];
    var deptBase = [12, 5, 6, 4, 4, 2];
    state.history = [];
    for (var d = 7; d >= 1; d--) {
      var date = global.Core.addDays(today, -d);
      var pm = {}, night = {}, depts = {};
      Object.keys(pmCurve).forEach(function (k) { pm[k] = pmCurve[k][7 - d]; });
      Object.keys(nightCurve).forEach(function (k) { night[k] = nightCurve[k][7 - d]; });
      deptKeys.forEach(function (k, idx) {
        depts[k] = Math.max(0, deptBase[idx] + ((d % 3 === 0) ? -1 : (d % 3 === 1 ? 0 : 1)));
      });
      state.history.push({
        date: date, pm: pm, night: night, depts: depts,
        avgExit: 23 * 60 + 10 + ((d * 7) % 40),
        riders: Object.keys(pm).reduce(function (a, k) { return a + pm[k]; }, 0) + Object.keys(night).reduce(function (a, k) { return a + night[k]; }, 0),
        savings: 200 + (d % 2) * 200
      });
    }
    return state;
  }

  global.Demo = { seed: seed };
})(window);
