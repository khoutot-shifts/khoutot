/* خطوط الورديات · export: PDF (canvas -> image) + Excel (SheetJS) */
(function (global) {
  'use strict';
  var C = global.Core;

  var PW = 1240, PH = 1754, M = 70;
  var COLS = [
    { key: 'idx', title: '#', w: 60 },
    { key: 'name', title: 'الاسم', w: 330 },
    { key: 'code', title: 'الكود', w: 140 },
    { key: 'pickup', title: 'نقطة الالتقاء', w: 280 },
    { key: 'exit', title: 'وقت الخروج', w: 190 },
    { key: 'meal', title: 'وجبة', w: 100 }
  ];
  var ROW_H = 46, HEAD_H = 54;

  function arDate(iso) { return C.arDate(iso); }

  function vehicleBundle(day, id) {
    var v = C.vehicleById(id);
    if (!v) return null;
    var pmCard = null, nightCard = null;
    if (v.kind === 'seven') {
      pmCard = day.pm.seven; nightCard = day.night.seven;
    } else {
      day.pm.cards.forEach(function (c) { if (c.v.id === id) pmCard = c; });
      day.night.cards.forEach(function (c) { if (c.v.id === id) nightCard = c; });
    }
    var pmRiders = pmCard && !pmCard.movedToSeven ? pmCard.riders : [];
    var nightRiders = nightCard && !nightCard.movedToSeven ? nightCard.riders : [];
    if (v.kind === 'seven') { pmRiders = pmCard ? pmCard.riders : []; nightRiders = nightCard ? nightCard.riders : []; }
    return {
      v: v,
      runs: [
        { run: 'pm', label: '٤ العصر', riders: pmRiders },
        { run: 'night', label: 'خروج السهر', riders: nightRiders }
      ]
    };
  }

  function rowsFor(riders, run) {
    return riders.map(function (r, i) {
      return {
        idx: C.arNum(i + 1),
        name: r.name + (r.inMaster === false ? ' · مش في الشيت' : ''),
        code: r.code,
        pickup: r.pickup || r.area || '—',
        exit: run === 'pm' ? '٤:٠٠ م' : C.arExit(r.exit),
        meal: r.meal ? '✓' : '—'
      };
    });
  }

  function newCanvas() {
    var cv = document.createElement('canvas');
    cv.width = PW; cv.height = PH;
    return cv;
  }

  function drawHeader(ctx, title, meta) {
    ctx.fillStyle = '#1A7A4C';
    ctx.fillRect(0, 0, PW, 10);
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1A7A4C';
    ctx.font = '600 24px Cairo';
    ctx.fillText('خطوط الورديات', PW - M, 78);
    ctx.fillStyle = '#16241C';
    ctx.font = '700 40px Cairo';
    var tlines = wrapText(ctx, title, PW - 2 * M, 2);
    var y = 132;
    for (var ti = 0; ti < tlines.length; ti++) { ctx.fillText(tlines[ti], PW - M, y); y += 50; }
    ctx.fillStyle = '#6E7F76';
    ctx.font = '400 23px Cairo';
    (meta || []).forEach(function (line) {
      var ml = wrapText(ctx, line, PW - 2 * M, 2);
      for (var mi = 0; mi < ml.length; mi++) { ctx.fillText(ml[mi], PW - M, y); y += 34; }
    });
    return y + 10;
  }

  function drawTable(ctx, y, rows, pageLabel) {
    var x = PW - M;                    // right edge
    ctx.fillStyle = '#E7F3EC';
    ctx.fillRect(M - 14, y - 4, PW - 2 * M + 28, HEAD_H);
    ctx.fillStyle = '#14603B';
    ctx.font = '700 24px Cairo';
    ctx.textAlign = 'right';
    var xs = [];
    COLS.forEach(function (c) {
      ctx.fillText(c.title, x, y + 34, c.w - 12);
      xs.push(x);
      x -= c.w;
    });
    y += HEAD_H + 6;
    ctx.font = '400 24px Cairo';
    rows.forEach(function (r, i) {
      if (r.__group) {
        ctx.fillStyle = '#E7F3EC';
        ctx.fillRect(M - 14, y - 4, PW - 2 * M + 28, ROW_H);
        ctx.fillStyle = '#14603B';
        ctx.font = '700 23px Cairo';
        ctx.textAlign = 'right';
        ctx.fillText(clipText(ctx, r.__group, PW - 2 * M - 20), PW - M, y + 30, PW - 2 * M - 20);
        y += ROW_H;
        return;
      }
      if (i % 2 === 1) { ctx.fillStyle = '#F7FAF8'; ctx.fillRect(M - 14, y - 4, PW - 2 * M + 28, ROW_H); }
      ctx.fillStyle = '#16241C';
      COLS.forEach(function (c, ci) {
        ctx.font = ci === 1 ? '600 24px Cairo' : '400 23px Cairo';
        ctx.fillStyle = ci === 0 ? '#6E7F76' : '#16241C';
        ctx.fillText(String(r[c.key] == null ? '' : r[c.key]), xs[ci], y + 30);
      });
      y += ROW_H;
    });
    ctx.fillStyle = '#E4EAE6';
    ctx.fillRect(M - 14, y - 2, PW - 2 * M + 28, 1.5);
    return y;
  }

  function drawFooter(ctx, label, page, pages) {
    ctx.fillStyle = '#9AA9A1';
    ctx.font = '400 20px Cairo';
    ctx.textAlign = 'center';
    ctx.fillText('خطوط الورديات · ' + label + ' · صفحة ' + C.arNum(page) + ' من ' + C.arNum(pages), PW / 2, PH - 46);
  }

  function rowsPerPage(metaCount) {
    var usable = PH - 120 - (200 + metaCount * 34) - 60;
    return Math.max(6, Math.floor(usable / ROW_H));
  }

  function pagesFor(title, meta, rows) {
    var per = rowsPerPage(meta.length);
    var pages = Math.max(1, Math.ceil(rows.length / per));
    var out = [];
    for (var p = 0; p < pages; p++) {
      var cv = newCanvas();
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, PW, PH);
      var y = drawHeader(ctx, title, meta);
      var slice = rows.slice(p * per, (p + 1) * per);
      if (!slice.length) {
        ctx.fillStyle = '#6E7F76';
        ctx.font = '400 24px Cairo';
        ctx.textAlign = 'right';
        ctx.fillText('مفيش ركاب في الرحلة دي.', PW - M, y + 40);
      } else {
        drawTable(ctx, y, slice, p);
      }
      drawFooter(ctx, meta[0] || '', p + 1, pages);
      out.push(cv);
    }
    return out;
  }

  function canvasPng(cv) {
    return new Promise(function (res) { cv.toBlob(function (b) { res(b); }, 'image/png'); });
  }

  async function canvasesToPdf(canvases) {
    var PDFDocument = global.PDFLib.PDFDocument;
    var pdf = await PDFDocument.create();
    for (var i = 0; i < canvases.length; i++) {
      var blob = await canvasPng(canvases[i]);
      var buf = new Uint8Array(await blob.arrayBuffer());
      var img = await pdf.embedPng(buf);
      var page = pdf.addPage([595.28, 841.89]);
      page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
    }
    return new Uint8Array(await pdf.save());
  }

  /* ---------- بيان السيارات الساهرة (PDF) ---------- */
  var VCOLS = [
    { key: 'name', title: 'العربية', w: 230 },
    { key: 'kindLabel', title: 'النوع', w: 170 },
    { key: 'driver', title: 'السواق', w: 180 },
    { key: 'depart', title: 'التحرك', w: 220 },
    { key: 'seatsTxt', title: 'الركاب', w: 160 }
  ];
  var RCOLS_PM = [
    { key: 'idx', title: '#', w: 60 },
    { key: 'name', title: 'الاسم', w: 420 },
    { key: 'code', title: 'الكود', w: 180 },
    { key: 'pickup', title: 'نقطة الالتقاء', w: 400 }
  ];
  var RCOLS = [
    { key: 'idx', title: '#', w: 60 },
    { key: 'name', title: 'الاسم', w: 330 },
    { key: 'code', title: 'الكود', w: 150 },
    { key: 'pickup', title: 'نقطة الالتقاء', w: 300 },
    { key: 'dept', title: 'القسم', w: 220 }
  ];

  function clipText(ctx, text, w) {
    var t = String(text == null ? '' : text);
    if (ctx.measureText(t).width <= w) return t;
    while (t.length > 1 && ctx.measureText(t + '…').width > w) t = t.slice(0, -1);
    return t + '…';
  }

  function wrapText(ctx, text, w, maxLines) {
    var words = String(text == null ? '' : text).split(' ');
    var lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? (cur + ' ' + words[i]) : words[i];
      if (!cur || ctx.measureText(t).width <= w) { cur = t; }
      else { lines.push(cur); cur = words[i]; if (maxLines && lines.length >= maxLines) break; }
    }
    if (cur && (!maxLines || lines.length < maxLines)) lines.push(cur);
    return lines;
  }

  function groupLines(ctx, text) {
    ctx.font = '700 22px Cairo';
    return wrapText(ctx, text, PW - 2 * M - 24, 3);
  }

  function groupHeight(ctx, text) {
    return 34 * groupLines(ctx, text).length + 12;
  }

  function drawTableCols(ctx, y, rows, cols) {
    var x = PW - M;
    ctx.fillStyle = '#E7F3EC';
    ctx.fillRect(M - 14, y - 4, PW - 2 * M + 28, HEAD_H);
    ctx.fillStyle = '#14603B';
    ctx.font = '700 24px Cairo';
    ctx.textAlign = 'right';
    var xs = [];
    cols.forEach(function (c) {
      ctx.fillText(c.title, x, y + 34);
      xs.push(x);
      x -= c.w;
    });
    y += HEAD_H + 6;
    rows.forEach(function (r, i) {
      if (r.__group) {
        var lines = groupLines(ctx, r.__group);
        var gh = 34 * lines.length + 12;
        ctx.fillStyle = '#E7F3EC';
        ctx.fillRect(M - 14, y - 4, PW - 2 * M + 28, gh);
        ctx.fillStyle = '#14603B';
        ctx.font = '700 22px Cairo';
        ctx.textAlign = 'right';
        for (var li = 0; li < lines.length; li++) ctx.fillText(lines[li], PW - M, y + 24 + li * 34);
        y += gh;
        return;
      }
      if (i % 2 === 1) { ctx.fillStyle = '#F7FAF8'; ctx.fillRect(M - 14, y - 4, PW - 2 * M + 28, ROW_H); }
      cols.forEach(function (c, ci) {
        var bold = c.key === 'name';
        ctx.font = bold ? '600 22px Cairo' : '400 22px Cairo';
        ctx.fillStyle = c.key === 'idx' ? '#6E7F76' : '#16241C';
        ctx.fillText(clipText(ctx, r[c.key], c.w - 18), xs[ci], y + 30, c.w - 18);
      });
      y += ROW_H;
    });
    ctx.fillStyle = '#E4EAE6';
    ctx.fillRect(M - 14, y - 2, PW - 2 * M + 28, 1.5);
    return y;
  }

  function tableCanvases(title, meta, rows, cols) {
    var out = [];
    var i = 0;
    do {
      var cv = newCanvas();
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, PW, PH);
      var y = drawHeader(ctx, title, meta);
      var bottom = PH - 96;
      var used = y + HEAD_H + 6;
      var slice = [];
      while (i < rows.length) {
        var h = rows[i].__group ? groupHeight(ctx, rows[i].__group) : ROW_H;
        if (used + h > bottom) break;
        used += h;
        slice.push(rows[i]);
        i++;
      }
      if (!slice.length) {
        ctx.fillStyle = '#6E7F76';
        ctx.font = '400 24px Cairo';
        ctx.textAlign = 'right';
        ctx.fillText('مفيش بيانات في الكشف ده.', PW - M, y + 40);
      } else {
        drawTableCols(ctx, y, slice, cols);
      }
      out.push(cv);
    } while (i < rows.length);
    out.forEach(function (cv, pi) { drawFooter(cv.getContext('2d'), meta[0] || '', pi + 1, out.length); });
    return out;
  }


  async function nightReportPdf(rep) {
    await document.fonts.ready;
    var isPm = rep.run === 'pm';
    var title = isPm ? 'كشف الوردية العادية' : 'كشف السهر';
    var groups = C.routeGroups(rep);
    var meta = [
      'التاريخ: ' + arDate(rep.date) + (isPm ? '' : ' · القسم: ' + (rep.dept || 'كل الأقسام')),
      (isPm ? 'سيارات: ' : 'سيارات ساهرة: ') + C.arNum(rep.vehicles.length) + ' · ركاب: ' + C.arNum(rep.riders)
    ];
    if (!isPm) meta.push('زيادة عن السعة: ' + C.arNum(rep.over) + ' · من غير عربية: ' + C.arNum(rep.unassigned));

    var coverRows = [];
    groups.forEach(function (g) {
      coverRows.push({ __group: g.label + ' · ' + C.arNum(g.vehicles.length) + ' عربية · ' + C.arNum(g.riders) + ' راكب' });
      g.vehicles.forEach(function (v) {
        var seats = isPm ? v.pmCount : v.nightCount;
        var dep = isPm ? v.pmDepart : v.nightDepart;
        coverRows.push({
          name: v.name,
          kindLabel: v.kindLabel,
          driver: v.driver || '—',
          depart: dep != null ? C.arExit(dep) : '—',
          seatsTxt: C.arNum(seats) + ' / ' + C.arNum(v.seats) + (v.over ? (' (+' + C.arNum(v.over) + ')') : '')
        });
      });
    });
    var canvases = tableCanvases(title, meta, coverRows, VCOLS);

    groups.forEach(function (g) {
      var rows = [];
      g.vehicles.forEach(function (v) {
        var seats = isPm ? v.pmCount : v.nightCount;
        var dep = isPm ? v.pmDepart : v.nightDepart;
        rows.push({
          __group: v.name + ' · ' + v.kindLabel + ' · السواق ' + (v.driver || '—') +
            ' · التحرك ' + (dep != null ? C.arExit(dep) : '—') +
            ' · ' + C.arNum(seats) + ' / ' + C.arNum(v.seats) + ' مقعد'
        });
        v.riders.forEach(function (r, i) {
          rows.push({ idx: C.arNum(i + 1), name: r.name, code: r.code, pickup: r.pickup || r.area || '—', dept: r.dept || '—' });
        });
      });
      var m2 = [
        'عربيات الخط: ' + C.arNum(g.vehicles.length) + ' · ركاب الخط: ' + C.arNum(g.riders),
        'كل عربية وتحتها ركابها ونقطة التحميل'
      ];
      canvases = canvases.concat(tableCanvases(title + ' · ' + g.label, m2, rows, isPm ? RCOLS_PM : RCOLS));
    });

    var bytes = await canvasesToPdf(canvases);
    return {
      bytes: bytes,
      name: (isPm ? 'كشف-الوردية-العادية-' : 'كشف-السهر-') + rep.date + (rep.dept ? '-' + safeName(rep.dept) : '') + '.pdf'
    };
  }


  var FCOLS = [
    { key: 'name', title: 'العربية', w: 185 },
    { key: 'driver', title: 'السواق', w: 135 },
    { key: 'route', title: 'الخط', w: 195 },
    { key: 'statusLabel', title: 'الحالة', w: 185 },
    { key: 'pmTxt', title: 'العصر', w: 95 },
    { key: 'nightTxt', title: 'السهر', w: 95 },
    { key: 'departTxt', title: 'التحرك', w: 215 }
  ];
  var FLEET_STATUS_SHORT = { line: 'على الخط', night: 'ساهرة', both: 'الاتنين', empty: 'فاضية', garage: 'الورشة' };

  async function fleetStatusPdf(rep) {
    await document.fonts.ready;
    var t = rep.totals || {};
    var meta = [
      'التاريخ: ' + arDate(rep.date),
      'على الخط: ' + C.arNum(t.line || 0) + ' · ساهرة: ' + C.arNum(t.night || 0) + ' · الاتنين: ' + C.arNum(t.both || 0),
      'فاضية: ' + C.arNum(t.empty || 0) + ' · في الورشة: ' + C.arNum(t.garage || 0) + ' · إجمالي العربيات: ' + C.arNum(rep.rows.length)
    ];
    var rows = rep.rows.map(function (v, i) {
      var seg = String(v.route || '—').split(' / ');
      return {
        idx: C.arNum(i + 1),
        name: v.name,
        kindLabel: v.kindLabel,
        driver: v.driver || '—',
        route: seg[0] + (seg.length > 1 ? (' +' + C.arNum(seg.length - 1) + ' خط') : ''),
        statusLabel: FLEET_STATUS_SHORT[v.status] || v.statusLabel,
        pmTxt: v.pm ? (C.arNum(v.pm) + '/' + C.arNum(v.seats)) : '—',
        nightTxt: v.night ? (C.arNum(v.night) + '/' + C.arNum(v.seats)) : '—',
        departTxt: v.depart != null ? C.arExit(v.depart) : (v.pm ? '٤:٠٠ م' : '—')
      };
    });
    var canvases = tableCanvases('بيان موقف السيارات', meta, rows, FCOLS);
    var bytes = await canvasesToPdf(canvases);
    return { bytes: bytes, name: 'بيان-موقف-السيارات-' + rep.date + '.pdf' };
  }

  function safeName(s) { return String(s).replace(/[\\/:*?"<>|]/g, '-').trim(); }

  async function vehicleCanvases(day, id) {
    await document.fonts.ready;
    var b = vehicleBundle(day, id);
    var canvases = [];
    b.runs.forEach(function (r) {
      var meta = [
        arDate(day.date) + ' · ' + r.label,
        'الخط: ' + (b.v.kind === 'seven' ? 'طوارئ · أي خط' : b.v.areas.join(' / ')),
        'السواق: ' + (b.v.driver || '—') + ' · السعة: ' + C.arNum(b.v.seats) + ' مقعد · الركاب: ' + C.arNum(r.riders.length) +
        ' · الوجبات: ' + C.arNum(r.riders.filter(function (x) { return x.meal; }).length)
      ];
      canvases = canvases.concat(pagesFor(b.v.name + ' · ' + r.label, meta, rowsFor(r.riders, r.run)));
    });
    return canvases;
  }

  async function vehiclePdf(day, id) {
    var b = vehicleBundle(day, id);
    var canvases = await vehicleCanvases(day, id);
    var bytes = await canvasesToPdf(canvases);
    return { bytes: bytes, name: 'كشف-' + safeName(b.v.name) + '-' + day.date + '.pdf' };
  }

  async function allPdf(day) {
    await document.fonts.ready;
    var s = C.getState();
    var canvases = [];
    // cover
    var cover = newCanvas();
    var ctx = cover.getContext('2d');
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, PW, PH);
    var y = drawHeader(ctx, 'كشف ركاب الوردية', [
      arDate(day.date),
      '٤ العصر: ' + C.arNum(day.pm.totals.riders) + ' راكب · السهر: ' + C.arNum(day.night.totals.riders) + ' راكب',
      'عربيات شغالة: ' + C.arNum(day.vehiclesUsed) + (day.over ? ' · عربيات زيادة عن السعة: ' + C.arNum(day.over) : '')
    ]);
    ctx.textAlign = 'right';
    s.vehicles.forEach(function (v) {
      var b = vehicleBundle(day, v.id);
      var n = b.runs.reduce(function (a, r) { return a + r.riders.length; }, 0);
      if (!n) return;
      ctx.fillStyle = '#16241C';
      ctx.font = '600 26px Cairo';
      ctx.fillText(v.name + '  ·  ' + C.arNum(n) + ' راكب', PW - M, y + 30);
      ctx.fillStyle = '#6E7F76';
      ctx.font = '400 21px Cairo';
      ctx.fillText(v.kind === 'seven' ? 'طوارئ · أي خط' : v.areas.join(' / '), PW - M, y + 62);
      y += 84;
    });
    drawFooter(ctx, 'ملخص', 1, 1);
    canvases.push(cover);

    s.vehicles.forEach(function (v) {
      var b = vehicleBundle(day, v.id);
      b.runs.forEach(function (r) {
        if (!r.riders.length) return;
        var meta = [
          arDate(day.date) + ' · ' + r.label,
          'الخط: ' + (v.kind === 'seven' ? 'طوارئ · أي خط' : v.areas.join(' / ')),
          'السواق: ' + (v.driver || '—') + ' · السعة: ' + C.arNum(v.seats) + ' مقعد · الركاب: ' + C.arNum(r.riders.length)
        ];
        canvases = canvases.concat(pagesFor(v.name + ' · ' + r.label, meta, rowsFor(r.riders, r.run)));
      });
    });
    var bytes = await canvasesToPdf(canvases);
    return { bytes: bytes, name: 'كشف-الوردية-' + day.date + '.pdf' };
  }

  function sheetRows(day, v, run, riders) {
    var aoa = [['#', 'الرحلة', 'الاسم', 'الكود', 'نقطة الالتقاء', 'وقت الخروج', 'القسم']];
    riders.forEach(function (r, i) {
      aoa.push([i + 1, run === 'pm' ? '٤ العصر' : 'خروج السهر', r.name, r.code, r.pickup || r.area || '', run === 'pm' ? '٤:٠٠ م' : C.arTime(r.exit), r.dept || '']);
    });
    return aoa;
  }

  function finishSheet(ws, widths) {
    ws['!cols'] = widths.map(function (w) { return { wch: w }; });
    return ws;
  }

  function vehicleXlsx(day, id) {
    var b = vehicleBundle(day, id);
    var wb = XLSX.utils.book_new();
    wb.Workbook = { Views: [{ RTL: true }] };
    var aoa = [['#', 'الرحلة', 'الاسم', 'الكود', 'نقطة الالتقاء', 'وقت الخروج', 'القسم', 'وجبة']];
    b.runs.forEach(function (r) {
      r.riders.forEach(function (x, i) {
        aoa.push([i + 1, r.label, x.name, x.code, x.pickup || x.area || '', r.run === 'pm' ? '٤:٠٠ م' : C.arExit(x.exit), x.dept || '', x.meal ? 1 : 0]);
      });
    });
    var ws = XLSX.utils.aoa_to_sheet(aoa);
    finishSheet(ws, [5, 12, 22, 12, 24, 16, 14, 8]);
    XLSX.utils.book_append_sheet(wb, ws, safeName(b.v.name).slice(0, 28) || 'كشف');
    var out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    return { bytes: new Uint8Array(out), name: 'كشف-' + safeName(b.v.name) + '-' + day.date + '.xlsx' };
  }

  function allXlsx(day) {
    var s = C.getState();
    var wb = XLSX.utils.book_new();
    wb.Workbook = { Views: [{ RTL: true }] };
    var sum = [['العربية', 'الخط', 'السواق', 'السعة', '٤ العصر', 'خروج السهر', 'الإجمالي']];
    s.vehicles.forEach(function (v) {
      var b = vehicleBundle(day, v.id);
      var pm = b.runs[0].riders.length, nt = b.runs[1].riders.length;
      if (!pm && !nt) return;
      sum.push([v.name, v.kind === 'seven' ? 'طوارئ' : v.areas.join(' / '), v.driver || '', v.seats, pm, nt, pm + nt]);
    });
    if (day.noRoute) sum.push([], ['موظفين من غير خط في الشيت (مش داخلين التوزيع)', '', '', '', '', '', day.noRoute]);
    var ws0 = XLSX.utils.aoa_to_sheet([['كشف ركاب الوردية · ' + arDate(day.date)], []]);
    XLSX.utils.sheet_add_aoa(ws0, sum, { origin: 'A3' });
    finishSheet(ws0, [16, 34, 14, 8, 10, 12, 10]);
    XLSX.utils.book_append_sheet(wb, ws0, 'ملخص');

    s.vehicles.forEach(function (v) {
      var b = vehicleBundle(day, v.id);
      var aoa = [['#', 'الرحلة', 'الاسم', 'الكود', 'نقطة الالتقاء', 'وقت الخروج', 'القسم', 'وجبة']];
      b.runs.forEach(function (r) {
        r.riders.forEach(function (x, i) {
          aoa.push([i + 1, r.label, x.name + (x.inMaster === false ? ' (مش في الشيت)' : ''), x.code, x.pickup || x.area || '', r.run === 'pm' ? '٤:٠٠ م' : C.arExit(x.exit), x.dept || '', x.meal ? 1 : 0]);
        });
      });
      if (aoa.length === 1) return;
      var ws = XLSX.utils.aoa_to_sheet(aoa);
      finishSheet(ws, [5, 12, 22, 12, 24, 16, 14, 8]);
      XLSX.utils.book_append_sheet(wb, ws, safeName(v.name).slice(0, 28) || 'عربية');
    });
    if (day.meals && day.meals.known) {
      var ma = [['القسم', 'موظفين مستحقين', 'وجبات'], ['الإجمالي', day.meals.eligible, day.meals.total]];
      Object.keys(day.meals.byDept).forEach(function (d) { ma.push([d, '', day.meals.byDept[d]]); });
      var wsm = XLSX.utils.aoa_to_sheet(ma);
      finishSheet(wsm, [22, 16, 10]);
      XLSX.utils.book_append_sheet(wb, wsm, 'الوجبات');
    }
    var out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    return { bytes: new Uint8Array(out), name: 'كشف-الوردية-' + day.date + '.xlsx' };
  }

  global.Exporter = {
    nightReportPdf: nightReportPdf,
    fleetStatusPdf: fleetStatusPdf,
    vehiclePdf: vehiclePdf,
    allPdf: allPdf,
    vehicleXlsx: vehicleXlsx,
    allXlsx: allXlsx,
    vehicleBundle: vehicleBundle,
    vehicleCanvases: vehicleCanvases
  };
})(window);
