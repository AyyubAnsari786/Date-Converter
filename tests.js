/* Datewise test suite (no framework). Runs in browser on tests.html.
   Covers parseDate (all formats incl French/Spanish months, invalid dates,
   leap years), safe calculator parser, and month-difference logic. */
(function () {
  'use strict';
  var D = window.Datewise;
  var results = document.getElementById('results');
  var passed = 0, failed = 0;

  function ok(name, cond, detail) {
    var li = document.createElement('li');
    li.className = cond ? 'pass' : 'fail';
    li.textContent = (cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : (detail ? ' — ' + detail : ''));
    results.appendChild(li);
    if (cond) passed++; else failed++;
  }
  function eq(name, got, want) { ok(name, got === want, 'got=' + JSON.stringify(got) + ' want=' + JSON.stringify(want)); }
  function deepEq(name, got, want) { ok(name, JSON.stringify(got) === JSON.stringify(want), 'got=' + JSON.stringify(got) + ' want=' + JSON.stringify(want)); }

  /* ---------- parseDate: ISO ---------- */
  (function () {
    var p = D.parseDate('2025-08-06', {});
    ok('ISO date', p && p.year === 2025 && p.month === 8 && p.day === 6 && !p.hasTime);
    var t = D.parseDate('2025-08-06 14:30', {});
    ok('ISO + time', t && t.hasTime && t.hour === 14 && t.minute === 30 && t.second === 0);
    var s = D.parseDate('2025-08-06T14:30:45', {});
    ok('ISO + seconds', s && s.hour === 14 && s.minute === 30 && s.second === 45 && s.hasSeconds);
    var z = D.parseDate('2025-08-06T14:30:00Z', {});
    ok('ISO Z zone', z && z.hasZone && z.absoluteMs != null);
    var off = D.parseDate('2025-08-06T14:30:00+05:30', {});
    ok('ISO offset zone', off && off.hasZone && off.zoneOffsetMin === 330);
    // UTC instant rendered in UTC zone
    if (off) { var parts = D.toZonedParts(off, 0); ok('offset → UTC convert', parts.hour === 9 && parts.minute === 0); }
  })();

  /* ---------- parseDate: numeric DD/MM vs MM/DD + 2-digit years ---------- */
  (function () {
    var df = D.parseDate('06/08/2025', { dayFirst: true });
    ok('day-first 06/08/2025', df && df.day === 6 && df.month === 8);
    var mf = D.parseDate('06/08/2025', { dayFirst: false });
    ok('month-first 06/08/2025', mf && df && mf.day === 8 && mf.month === 6);
    var dash = D.parseDate('06-08-2025', { dayFirst: true });
    ok('DD-MM-YYYY dashes', dash && dash.day === 6 && dash.month === 8);
    var y2 = D.parseDate('06/08/25', { dayFirst: true });
    ok('2-digit year 25→2025', y2 && y2.year === 2025 && y2.day === 6 && y2.month === 8);
    eq('expandYear 00', D.expandYear(0), 2000);
    eq('expandYear 68', D.expandYear(68), 2068);
    eq('expandYear 69', D.expandYear(69), 1969);
    eq('expandYear 99', D.expandYear(99), 1999);
  })();

  /* ---------- DD-MMM-YYYY ---------- */
  (function () {
    var p = D.parseDate('06-Aug-2025', { dayFirst: true });
    ok('DD-MMM-YYYY', p && p.day === 6 && p.month === 8 && p.year === 2025);
    var p2 = D.parseDate('August 6, 2025', {});
    ok('Month D, YYYY', p2 && p2.day === 6 && p2.month === 8);
  })();

  /* ---------- French months ---------- */
  (function () {
    ok('French août', D.parseDate('6 août 2025', {}).month === 8);
    ok('French aout', D.parseDate('6 aout 2025', {}).month === 8);
    ok('French janvier', D.parseDate('1 janvier 2025', {}).month === 1);
    ok('French février', D.parseDate('1 février 2024', {}).month === 2);
    ok('French fevrier', D.parseDate('1 fevrier 2024', {}).month === 2);
    ok('French mars', D.parseDate('1 mars 2025', {}).month === 3);
    ok('French avril', D.parseDate('1 avril 2025', {}).month === 4);
    ok('French mai', D.parseDate('1 mai 2025', {}).month === 5);
    ok('French juin', D.parseDate('1 juin 2025', {}).month === 6);
    ok('French juillet', D.parseDate('1 juillet 2025', {}).month === 7);
    ok('French septembre', D.parseDate('1 septembre 2025', {}).month === 9);
    ok('French octobre', D.parseDate('1 octobre 2025', {}).month === 10);
    ok('French novembre', D.parseDate('1 novembre 2025', {}).month === 11);
    ok('French décembre', D.parseDate('1 décembre 2025', {}).month === 12);
    ok('French decembre', D.parseDate('1 decembre 2025', {}).month === 12);
  })();

  /* ---------- Spanish months ---------- */
  (function () {
    ok('Spanish agosto', D.parseDate('6 agosto 2025', {}).month === 8);
    ok('Spanish enero', D.parseDate('1 enero 2025', {}).month === 1);
    ok('Spanish febrero', D.parseDate('1 febrero 2024', {}).month === 2);
    ok('Spanish marzo', D.parseDate('1 marzo 2025', {}).month === 3);
    ok('Spanish abril', D.parseDate('1 abril 2025', {}).month === 4);
    ok('Spanish mayo', D.parseDate('1 mayo 2025', {}).month === 5);
    ok('Spanish junio', D.parseDate('1 junio 2025', {}).month === 6);
    ok('Spanish julio', D.parseDate('1 julio 2025', {}).month === 7);
    ok('Spanish septiembre', D.parseDate('1 septiembre 2025', {}).month === 9);
    ok('Spanish octubre', D.parseDate('1 octubre 2025', {}).month === 10);
    ok('Spanish noviembre', D.parseDate('1 noviembre 2025', {}).month === 11);
    ok('Spanish diciembre', D.parseDate('1 diciembre 2025', {}).month === 12);
  })();

  /* ---------- weekday-prefixed ---------- */
  (function () {
    var p = D.parseDate('Friday, August 6, 2025', {});
    ok('weekday-prefixed English', p && p.day === 6 && p.month === 8 && p.year === 2025);
    var p2 = D.parseDate('lundi 6 août 2025', {});
    ok('weekday-prefixed French', p2 && p2.day === 6 && p2.month === 8);
    var p3 = D.parseDate('lunes 6 agosto 2025', {});
    ok('weekday-prefixed Spanish', p3 && p3.day === 6 && p3.month === 8);
    var rfc = D.parseDate('Wed, 06 Aug 2026 14:30:00 +0530', {});
    ok('RFC 2822', rfc && rfc.hasZone && rfc.absoluteMs != null);
  })();

  /* ---------- Unix timestamp ---------- */
  (function () {
    var sec = D.parseDate('1722945000', {});
    ok('Unix seconds', sec && sec.hasZone && sec.absoluteMs === 1722945000000);
    var ms = D.parseDate('1722945000000', {});
    ok('Unix ms', ms && ms.absoluteMs === 1722945000000);
    var yr = D.parseDate('2025', {});
    ok('4-digit year not timestamp', yr && yr.year === 2025 && yr.month === 1 && yr.day === 1);
  })();

  /* ---------- custom pattern ---------- */
  (function () {
    var p = D.parseDate('06.08.2025', { customPattern: 'DD.MM.YYYY' });
    ok('custom DD.MM.YYYY', p && p.day === 6 && p.month === 8 && p.year === 2025);
    var p2 = D.parseDate('2025|08|06', { customPattern: 'YYYY|MM|DD' });
    ok('custom YYYY|MM|DD', p2 && p2.day === 6 && p2.month === 8);
    var p3 = D.parseDate('Aug 6 25', { customPattern: 'MMM D YY' });
    ok('custom MMM D YY', p3 && p3.day === 6 && p3.month === 8 && p3.year === 2025);
  })();

  /* ---------- invalid dates ---------- */
  (function () {
    ok('31/02/2025 invalid', D.parseDate('31/02/2025', { dayFirst: true }) === null);
    ok('31 Feb invalid', D.parseDate('31 February 2025', {}) === null);
    ok('2025-02-29 invalid (non-leap)', D.parseDate('2025-02-29', {}) === null);
    ok('month 13 invalid', D.parseDate('2025-13-01', {}) === null);
    ok('month 00 invalid', D.parseDate('2025-00-10', {}) === null);
    ok('day 00 invalid', D.parseDate('2025-08-00', {}) === null);
    ok('day 32 invalid', D.parseDate('2025-08-32', {}) === null);
    ok('garbage invalid', D.parseDate('not a date', {}) === null);
    ok('empty invalid', D.parseDate('', {}) === null);
    ok('hour 24 invalid', D.parseDate('2025-08-06 24:00', {}) === null);
    ok('minute 60 invalid', D.parseDate('2025-08-06 14:60', {}) === null);
    ok('unknown month name invalid', D.parseDate('1 Brumaire 2025', {}) === null);
  })();

  /* ---------- leap years ---------- */
  (function () {
    eq('isLeapYear 2024', D.isLeapYear(2024), true);
    eq('isLeapYear 2025', D.isLeapYear(2025), false);
    eq('isLeapYear 2000', D.isLeapYear(2000), true);
    eq('isLeapYear 1900', D.isLeapYear(1900), false);
    eq('isLeapYear 2100', D.isLeapYear(2100), false);
    ok('2024-02-29 valid', D.parseDate('2024-02-29', {}) !== null);
    ok('2023-02-29 invalid', D.parseDate('2023-02-29', {}) === null);
    eq('daysInMonth Feb leap', D.daysInMonth(2024, 2), 29);
    eq('daysInMonth Feb non-leap', D.daysInMonth(2025, 2), 28);
    // arithmetic across leap day
    var r = D.addDays({ year: 2024, month: 2, day: 28, hour: 0, minute: 0, second: 0 }, 1);
    ok('addDays into leap day', r.year === 2024 && r.month === 2 && r.day === 29);
    // addYears from leap day clamps
    var y = D.addYears({ year: 2024, month: 2, day: 29, hour: 0, minute: 0, second: 0 }, 1);
    ok('addYears from Feb29 clamps', y.year === 2025 && y.month === 2 && y.day === 28);
  })();

  /* ---------- ISO 8601 output always includes time ---------- */
  (function () {
    var parts = { year: 2026, month: 8, day: 6, hour: 0, minute: 0, second: 0 };
    eq('no time typed → T00:00:00', D.formatISO(parts, {}), '2026-08-06T00:00:00');
    var withTime = { year: 2026, month: 8, day: 6, hour: 14, minute: 30, second: 0 };
    eq('time typed → T14:30:00', D.formatISO(withTime, {}), '2026-08-06T14:30:00');
    eq('no seconds', D.formatISO(withTime, { includeSeconds: false }), '2026-08-06T14:30');
    eq('with Z', D.formatISO(parts, { includeOffset: true, offsetMin: 0 }), '2026-08-06T00:00:00Z');
    eq('with +05:30', D.formatISO(parts, { includeOffset: true, offsetMin: 330 }), '2026-08-06T00:00:00+05:30');
    eq('seconds kept', D.formatISO({ year: 2026, month: 8, day: 6, hour: 14, minute: 30, second: 45 }, {}), '2026-08-06T14:30:45');
    eq('spreadsheet', D.formatSpreadsheet(parts), '2026-08-06');
  })();

  /* ---------- month-difference logic ---------- */
  (function () {
    var a = { year: 2025, month: 1, day: 15 }, b = { year: 2025, month: 3, day: 15 };
    eq('monthsBetween 2', D.monthsBetween(a, b), 2);
    // day-of-month not yet reached → floor
    eq('monthsBetween floor', D.monthsBetween({ year: 2025, month: 1, day: 15 }, { year: 2025, month: 3, day: 14 }), 1);
    eq('monthsBetween reversed', D.monthsBetween(b, a), 2);
    // Bug 6 example: ~3 weeks + 3 days and "0 months, 24 days"
    var start = { year: 2025, month: 1, day: 1 }, end = { year: 2025, month: 1, day: 25 };
    var bd24 = D.calendarBreakdown(start, end);
    deepEq('0y 0m 24d', bd24, { years: 0, months: 0, days: 24 });
    eq('daysBetween 24', D.daysBetween(start, end), 24);
    // 3 weeks 3 days
    eq('3 weeks + 3 days total', D.daysBetween({ year: 2025, month: 1, day: 1 }, { year: 2025, month: 1, day: 25 }), 24);
    // breakdown years/months/days
    deepEq('breakdown 1y 2m 3d', D.calendarBreakdown({ year: 2023, month: 1, day: 10 }, { year: 2024, month: 3, day: 13 }), { years: 1, months: 2, days: 3 });
    // month-end handling
    deepEq('Jan31→Feb28', D.calendarBreakdown({ year: 2025, month: 1, day: 31 }, { year: 2025, month: 2, day: 28 }), { years: 0, months: 0, days: 28 });
    eq('monthsBetween Jan31→Feb28', D.monthsBetween({ year: 2025, month: 1, day: 31 }, { year: 2025, month: 2, day: 28 }), 0);
    // reversed order insensitive
    deepEq('breakdown reversed', D.calendarBreakdown({ year: 2024, month: 3, day: 13 }, { year: 2023, month: 1, day: 10 }), { years: 1, months: 2, days: 3 });
    // business days
    eq('businessDays week', D.businessDaysBetween({ year: 2025, month: 8, day: 4 }, { year: 2025, month: 8, day: 10 }), 5); // Mon–Fri
    // addMonths month-end clamp
    deepEq('addMonths Jan31 +1', D.addMonths({ year: 2025, month: 1, day: 31, hour: 0, minute: 0, second: 0 }, 1), { year: 2025, month: 2, day: 28, hour: 0, minute: 0, second: 0 });
    // working days
    var wd = D.addWorkingDays({ year: 2025, month: 8, day: 1, hour: 0, minute: 0, second: 0 }, 1); // Fri +1 working → Mon Aug 4
    ok('addWorkingDays skips weekend', wd.day === 4 && wd.month === 8);
  })();

  /* ---------- day of week / week number / day of year ---------- */
  (function () {
    eq('dayOfWeek Aug6 2025 (Wed)', D.dayOfWeek(2025, 8, 6), 3);
    eq('dayOfYear Jan1', D.dayOfYear({ year: 2025, month: 1, day: 1 }), 1);
    eq('dayOfYear Dec31 non-leap', D.dayOfYear({ year: 2025, month: 12, day: 31 }), 365);
    eq('dayOfYear Dec31 leap', D.dayOfYear({ year: 2024, month: 12, day: 31 }), 366);
    ok('isoWeek in range', D.isoWeek({ year: 2025, month: 8, day: 6 }) >= 1 && D.isoWeek({ year: 2025, month: 8, day: 6 }) <= 53);
    eq('isoWeek Jan1 2025 = W1', D.isoWeek({ year: 2025, month: 1, day: 1 }), 1);
  })();

  /* ---------- SAFE CALCULATOR ---------- */
  (function () {
    eq('2+2', D.evaluateMath('2+2'), 4);
    eq('precedence', D.evaluateMath('2+3*4'), 14);
    eq('parens', D.evaluateMath('(2+3)*4'), 20);
    eq('unary minus', D.evaluateMath('-5+3'), -2);
    eq('unary minus paren', D.evaluateMath('-(2+3)'), -5);
    eq('nested unary', D.evaluateMath('--5'), 5);
    eq('division', D.evaluateMath('10/4'), 2.5);
    eq('percentage', D.evaluateMath('50%'), 0.5);
    eq('percentage in expr', D.evaluateMath('200 + 10%'), 200.1);
    eq('percentage of', D.evaluateMath('10% * 200'), 20);
    eq('currency $', D.evaluateMath('$1,500 / 3'), 500);
    eq('currency €', D.evaluateMath('€1,000'), 1000);
    eq('comma grouping', D.evaluateMath('1,234.56 + 0.44'), 1235);
    eq('comma grouping big', D.evaluateMath('1,000,000'), 1000000);
    eq('× ÷ symbols', D.evaluateMath('6 × 7 ÷ 2'), 21);
    eq('unicode minus', D.evaluateMath('5 − 3'), 2);
    eq('multiple spaces', D.evaluateMath('  2   +   3 '), 5);
    eq('decimal', D.evaluateMath('0.1 + 0.2'), 0.30000000000000004);
    eq('nested parens', D.evaluateMath('((2+3)*(4-1))/5'), 3);
    eq('unary minus precedence', D.evaluateMath('-2*3'), -6);
    eq('unary minus after op', D.evaluateMath('5 * -2'), -10);
    // safety: no eval, no code execution
    var threw = false; try { D.evaluateMath('alert(1)'); } catch (e) { threw = true; } ok('rejects alert(1)', threw);
    threw = false; try { D.evaluateMath('2;evil()'); } catch (e) { threw = true; } ok('rejects semicolons/code', threw);
    threw = false; try { D.evaluateMath('1 + '); } catch (e) { threw = true; } ok('rejects trailing op', threw);
    threw = false; try { D.evaluateMath('(2+3'); } catch (e) { threw = true; } ok('rejects unbalanced paren', threw);
    threw = false; try { D.evaluateMath('1/0'); } catch (e) { threw = true; } ok('rejects division by zero', threw);
    threw = false; try { D.evaluateMath(''); } catch (e) { threw = true; } ok('rejects empty', threw);
    eq('safeEvaluate alias', D.safeEvaluate('3*3'), 9);
    eq('stripCurrencyAndCommas', D.stripCurrencyAndCommas('$1,234,567.89'), '1234567.89');
  })();

  /* ---------- date expressions in calculator ---------- */
  (function () {
    var r = D.evaluateDateExpression('today + 45 days');
    ok('today + 45 days', r && r.type === 'date' && r.parts);
    if (r) { var today = D.partsFromUtc(Date.now() + D.tzOffsetMin('IST') * 60000); var diff = D.daysBetween(today, r.parts); eq('+45 days diff', diff, 45); }
    var r2 = D.evaluateDateExpression('2025-08-06 + 1 month');
    ok('date + 1 month', r2 && r2.parts.month === 9 && r2.parts.day === 6);
    var r3 = D.evaluateDateExpression('2025-01-31 + 1 month');
    ok('Jan31 + 1 month clamp', r3 && r3.parts.month === 2 && r3.parts.day === 28);
  })();

  /* ---------- text transforms ---------- */
  (function () {
    eq('lower', D.transformText('lower', 'AbC'), 'abc');
    eq('upper', D.transformText('upper', 'aBc'), 'ABC');
    eq('camelCase', D.toCamelCase('Hello world foo'), 'helloWorldFoo');
    eq('snake_case', D.toSnakeCase('Hello world foo'), 'hello_world_foo');
    eq('kebab-case', D.toKebabCase('Hello world foo'), 'hello-world-foo');
    eq('slugify', D.slugify('Héllo, World!'), 'hello-world');
    eq('trimSpaces', D.trimSpaces('  a   b  \n  c  '), 'a b\nc');
    eq('removeDuplicateLines', D.removeDuplicateLines('a\nb\na\nc\nb'), 'a\nb\nc');
    eq('sortLines', D.sortLines('c\na\nb'), 'a\nb\nc');
    eq('alternate', D.transformText('alternate', 'abc'), 'aBc');
  })();

  /* ---------- ambiguity ---------- */
  (function () {
    var a = D.detectAmbiguous('06/08/2025', true);
    ok('ambiguous 06/08/2025', a && a.dayFirst.day === 6 && a.dayFirst.month === 8 && a.monthFirst.day === 8 && a.monthFirst.month === 6);
    ok('not ambiguous 25/08/2025', D.detectAmbiguous('25/08/2025', true) === null);
    ok('not ambiguous ISO', D.detectAmbiguous('2025-08-06', true) === null);
  })();

  /* pure summary emitted first; async DOM tests appended later re-emit */
  emitSummary();

  /* ============ DOM-level async tests (calculator + text tools) ============ */
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function runDomTests() {
    var d = document;
    var calls = []; var clip = { writeText: async function (t) { calls.push(String(t)); } };
    try { Object.defineProperty(navigator, 'clipboard', { value: clip, configurable: true }); } catch (e) { try { navigator.clipboard = clip; } catch (e2) {} }
    var inp = d.getElementById('calcInput'); var result = d.getElementById('calcResult');
    if (!inp || !result) { ok('calc fixture present', false, 'no calcInput'); emitSummary(); return; }
    function setVal(v) { inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); }
    function val() { return result.dataset.value || result.textContent; }

    // empty input -> reset to —, no stale value, after animation finishes
    setVal('12+12'); await sleep(550);
    setVal(''); await sleep(550);
    ok('empty input resets result to —', val() === '—', 'got ' + val());
    ok('no stale value after animation', val() === '—', 'got ' + val());
    setVal('1 +'); ok('no stale value from previous expression', val() === '—' || val() === '1', 'got ' + val());
    setVal(''); await sleep(550);

    // lone number echoes exactly, no copy
    calls = []; setVal('12'); await sleep(550);
    ok('lone "12" -> 12', val() === '12', 'got ' + val());
    ok('lone number NOT copied', calls.length === 0, 'calls=' + JSON.stringify(calls));

    // "12+12" -> 24, exactly one clipboard write after debounce
    setVal(''); await sleep(550); calls.length = 0; setVal('12+12'); await sleep(700); await Promise.resolve();
    ok('"12+12" -> 24', val() === '24', 'got ' + val());
    console.log('CLIP', !!navigator.clipboard, navigator.clipboard===clip, typeof (navigator.clipboard&&navigator.clipboard.writeText)); ok('exactly one clipboard write', calls.length === 1 && calls[0] === '24', 'calls=' + JSON.stringify(calls));

    // "12+12+5" -> one copy of 29, not two (24 then 29)
    calls = []; setVal('12+12'); await sleep(60); setVal('12+12+5'); await sleep(550);
    ok('settled "12+12+5" -> 29', val() === '29', 'got ' + val());
    ok('one copy of 29, not two', calls.filter(function (x) { return x === '29'; }).length === 1 && calls.indexOf('24') < 0, 'calls=' + JSON.stringify(calls));

    // invalid/incomplete muted, no error flash, no copy
    calls = []; setVal('12+12+'); await sleep(50);
    ok('incomplete -> muted, no error', d.getElementById('calcNotice').hidden && result.classList.contains('calc-muted'));
    ok('incomplete -> no copy', calls.length === 0, 'calls=' + JSON.stringify(calls));

    // Clear resets immediately + cancels
    setVal('512+1'); await sleep(50); setVal(''); await sleep(550); ok('Clear resets', val() === '—');

    /* text tools */
    var ti = d.getElementById('textInput'); var to = d.getElementById('textOutput'); var cp = d.getElementById('copyText');
    ti.value = 'hello world'; ti.dispatchEvent(new Event('input', { bubbles: true }));
    calls = []; d.querySelector('[data-case="upper"]').dispatchEvent(new Event('click', { bubbles: true })); await sleep(50);
    ok('text transformation output', to.textContent === 'HELLO WORLD', to.textContent);
    ok('text output auto-copies', calls.indexOf('HELLO WORLD') >= 0, 'calls=' + JSON.stringify(calls));
    ok('copy icon inside output box', !!(cp && cp.closest && cp.closest('.output-wrap')));
    ok('#copyText bottom button removed', !d.querySelector('.text-actions #copyText'));
    ok('#copyText id stable', !!cp && cp.id === 'copyText');
    // active case re-applies live + auto-copies on edit
    calls = []; ti.value = 'hello again'; ti.dispatchEvent(new Event('input', { bubbles: true })); await sleep(500);
    ok('active case re-applies on edit', to.textContent === 'HELLO AGAIN', to.textContent);
    ok('edit auto-copies once', calls.filter(function (x) { return x === 'HELLO AGAIN'; }).length === 1, 'calls=' + JSON.stringify(calls));
    // no auto-copy empty
    calls = []; ti.value = '   '; ti.dispatchEvent(new Event('input', { bubbles: true })); await sleep(500);
    ok('no auto-copy empty', !calls.some(function (t) { return !t.trim(); }), 'calls=' + JSON.stringify(calls));

    emitSummary();
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('DOMContentLoaded', function () { runDomTests(); });
  }

  function emitSummary() {
    var summary = document.getElementById('summary');
    summary.textContent = passed + ' passed, ' + failed + ' failed, ' + (passed + failed) + ' total';
    summary.className = failed === 0 ? 'pass' : 'fail';
    document.title = (failed === 0 ? 'PASS' : 'FAIL') + ' — Datewise tests';
  }
})();
