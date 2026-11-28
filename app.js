/* ============================================================
   Datewise - app.js
   Vanilla JS, no build step. Safe parsing, safe math, accessible UI.
   Pure date/calc logic is exported on window.Datewise for tests.
   ============================================================ */
(function () {
  'use strict';

  var W = typeof window !== 'undefined' ? window : globalThis;
  var doc = typeof document !== 'undefined' ? document : null;

  /* ---------------- utilities ---------------- */
  function pad2(n) { n = String(Math.trunc(n)); return n.length < 2 ? '0' + n : n; }
  function pad4(n) { n = String(Math.trunc(Math.abs(n))); while (n.length < 4) n = '0' + n; return n; }
  function normKey(s) { return String(s || '').trim().toLowerCase().replace(/[.]/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function stripAccents(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  /* ---------------- calendar core ---------------- */
  function isLeapYear(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function daysInMonth(y, m) { return [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] || 0; }

  // UTC ms safe for years 0..99 (Date.UTC maps them to 19xx).
  function utcMs(y, m, d, hh, mm, ss) {
    var dt = new Date(0);
    dt.setUTCFullYear(y, m - 1, d);
    dt.setUTCHours(hh || 0, mm || 0, ss || 0, 0);
    return dt.getTime();
  }
  function partsFromUtc(ms) {
    var d = new Date(ms);
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds() };
  }
  function dayOfWeek(y, m, d) { return new Date(utcMs(y, m, d)).getUTCDay(); } // 0=Sun..6=Sat
  function isWeekday(p) { var w = dayOfWeek(p.year, p.month, p.day); return w !== 0 && w !== 6; }
  function isValidDate(y, m, d) { return isFinite(y) && isFinite(m) && isFinite(d) && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m); }
  function isValidTime(hh, mm, ss) { return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59 && ss >= 0 && ss <= 59; }

  function dayOfYear(p) { return Math.round((utcMs(p.year, p.month, p.day) - utcMs(p.year, 1, 1)) / 86400000) + 1; }

  function isoWeek(p) {
    var d = new Date(utcMs(p.year, p.month, p.day));
    var day = (d.getUTCDay() + 6) % 7; // Mon=0
    d.setUTCDate(d.getUTCDate() - day + 3); // nearest Thursday
    var year = d.getUTCFullYear();
    var first = new Date(utcMs(year, 1, 4));
    var fd = (first.getUTCDay() + 6) % 7;
    first.setUTCDate(first.getUTCDate() - fd + 3);
    return 1 + Math.round((d.getTime() - first.getTime()) / (7 * 86400000));
  }

  function compareDays(a, b) {
    var ka = utcMs(a.year, a.month, a.day), kb = utcMs(b.year, b.month, b.day);
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  }
  function daysBetween(a, b) { return Math.round((utcMs(b.year, b.month, b.day) - utcMs(a.year, a.month, a.day)) / 86400000); }

  // Calendar breakdown -> {years, months, days}; order-insensitive.
  function calendarBreakdown(a, b) {
    var start = { year: a.year, month: a.month, day: a.day };
    var end = { year: b.year, month: b.month, day: b.day };
    if (compareDays(end, start) < 0) { var t = start; start = end; end = t; }
    var years = end.year - start.year;
    var months = end.month - start.month;
    var days = end.day - start.day;
    if (days < 0) {
      months--;
      var pm = end.month === 1 ? 12 : end.month - 1;
      var py = end.month === 1 ? end.year - 1 : end.year;
      days += daysInMonth(py, pm);
    }
    if (months < 0) { years--; months += 12; }
    return { years: years, months: months, days: days };
  }

  // Total whole calendar months between dates (order-insensitive, floor).
  function monthsBetween(a, b) {
    var s = compareDays(a, b) <= 0 ? a : b;
    var e = compareDays(a, b) <= 0 ? b : a;
    var months = (e.year - s.year) * 12 + (e.month - s.month);
    if (e.day < s.day) months--;
    return Math.max(0, months);
  }

  function businessDaysBetween(a, b) {
    var s = compareDays(a, b) <= 0 ? a : b;
    var e = compareDays(a, b) <= 0 ? b : a;
    var count = 0, cur = { year: s.year, month: s.month, day: s.day };
    var endKey = utcMs(e.year, e.month, e.day);
    while (utcMs(cur.year, cur.month, cur.day) <= endKey) {
      if (isWeekday(cur)) count++;
      cur = partsFromUtc(utcMs(cur.year, cur.month, cur.day) + 86400000);
    }
    return count;
  }

  /* ---------------- arithmetic ---------------- */
  function addDays(p, n) {
    n = Math.trunc(n || 0);
    return partsFromUtc(utcMs(p.year, p.month, p.day, p.hour || 0, p.minute || 0, p.second || 0) + n * 86400000);
  }
  function addWeeks(p, n) { return addDays(p, Math.trunc(n || 0) * 7); }
  function addMonths(p, n) {
    n = Math.trunc(n || 0);
    var total = p.year * 12 + (p.month - 1) + n;
    var y = Math.floor(total / 12);
    var m = total - y * 12 + 1; // 1..12
    var day = Math.min(p.day, daysInMonth(y, m));
    return { year: y, month: m, day: day, hour: p.hour || 0, minute: p.minute || 0, second: p.second || 0 };
  }
  function addYears(p, n) { return addMonths(p, Math.trunc(n || 0) * 12); }

  function addWorkingDays(p, n) {
    n = Math.trunc(n || 0);
    if (n === 0) return { year: p.year, month: p.month, day: p.day, hour: p.hour || 0, minute: p.minute || 0, second: p.second || 0 };
    var sign = n < 0 ? -1 : 1, remaining = Math.abs(n), cur = { year: p.year, month: p.month, day: p.day };
    while (remaining > 0) { cur = addDays(cur, sign); if (isWeekday(cur)) remaining--; }
    return { year: cur.year, month: cur.month, day: cur.day, hour: p.hour || 0, minute: p.minute || 0, second: p.second || 0 };
  }

  function applyArithmetic(p, amount, unit, direction, workingOnly) {
    var n = Math.abs(Math.trunc(amount || 0));
    if (direction === 'subtract') n = -n;
    if (unit === 'weeks') { if (workingOnly) return addWorkingDays(p, n * 7); return addWeeks(p, n); }
    if (unit === 'days') { return workingOnly ? addWorkingDays(p, n) : addDays(p, n); }
    if (unit === 'months') return addMonths(p, n);
    if (unit === 'years') return addYears(p, n);
    return addDays(p, n);
  }

  /* ---------------- month names (EN + FR + ES) ---------------- */
  var MONTHS = {};
  function addMonthNames(index, names) { for (var i = 0; i < names.length; i++) MONTHS[normKey(names[i])] = index; }
  // English
  addMonthNames(0, ['January', 'Jan']); addMonthNames(1, ['February', 'Feb']); addMonthNames(2, ['March', 'Mar']);
  addMonthNames(3, ['April', 'Apr']); addMonthNames(4, ['May']); addMonthNames(5, ['June', 'Jun']); addMonthNames(6, ['July', 'Jul']);
  addMonthNames(7, ['August', 'Aug']); addMonthNames(8, ['September', 'Sep', 'Sept']); addMonthNames(9, ['October', 'Oct']);
  addMonthNames(10, ['November', 'Nov']); addMonthNames(11, ['December', 'Dec']);
  // French
  addMonthNames(0, ['janvier', 'janv']); addMonthNames(1, ['février', 'fevrier', 'févr', 'fevr', 'fév', 'fev']);
  addMonthNames(2, ['mars']); addMonthNames(3, ['avril', 'avr']); addMonthNames(4, ['mai']); addMonthNames(5, ['juin']);
  addMonthNames(6, ['juillet', 'juil']); addMonthNames(7, ['août', 'aout']); addMonthNames(8, ['septembre', 'sept']);
  addMonthNames(9, ['octobre', 'oct']); addMonthNames(10, ['novembre', 'nov']); addMonthNames(11, ['décembre', 'decembre', 'déc', 'dec']);
  // Spanish
  addMonthNames(0, ['enero', 'ene']); addMonthNames(1, ['febrero', 'febr', 'feb']); addMonthNames(2, ['marzo']);
  addMonthNames(3, ['abril', 'abr']); addMonthNames(4, ['mayo']); addMonthNames(5, ['junio']); addMonthNames(6, ['julio']);
  addMonthNames(7, ['agosto', 'ago']); addMonthNames(8, ['septiembre', 'setiembre', 'sep', 'set']);
  addMonthNames(9, ['octubre']); addMonthNames(10, ['noviembre']); addMonthNames(11, ['diciembre', 'dic']);

  var WEEKDAYS = {};
  (function () {
    function add(list) { for (var i = 0; i < list.length; i++) WEEKDAYS[normKey(list[i])] = true; }
    add(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
    add(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    add(['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']); // French
    add(['domingo', 'lunes', 'martes', 'miércoles', 'miercoles', 'jueves', 'viernes', 'sábado', 'sabado']); // Spanish
  })();

  function monthFromName(s) { var k = normKey(s); return Object.prototype.hasOwnProperty.call(MONTHS, k) ? MONTHS[k] : -1; }
  function expandYear(y) { y = Math.trunc(y); if (y >= 100) return y; return y <= 68 ? 2000 + y : 1900 + y; }

  /* ---------------- weekday-prefix stripping ---------------- */
  function stripWeekday(raw) {
    var s = raw;
    var m = s.match(/^([\p{L}.]+)\s*,?\s+/u);
    if (m && WEEKDAYS[normKey(m[1])]) s = s.slice(m[0].length);
    m = s.match(/^([\p{L}.]+)\s*,\s*/u);
    if (m && WEEKDAYS[normKey(m[1])]) s = s.slice(m[0].length);
    return s.trim();
  }

  /* ---------------- time parsing ---------------- */
  function parseTimeTail(str) {
    var s = str.trim();
    if (!s) return { hour: 0, minute: 0, second: 0, hasTime: false, hasSeconds: false, rest: '' };
    var m = s.match(/^[T\s]?\s*(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,6}))?)?\s*(am|pm|a\.m\.|p\.m\.)?\s*(.*)$/i);
    if (!m) return null;
    var hour = +m[1], minute = +m[2], second = m[3] ? +m[3] : 0;
    var ampm = m[5] ? m[5].toLowerCase().replace(/\./g, '') : null;
    if (ampm) { if (ampm === 'pm' && hour < 12) hour += 12; if (ampm === 'am' && hour === 12) hour = 0; }
    if (!isValidTime(hour, minute, second)) return null;
    return { hour: hour, minute: minute, second: second, hasTime: true, hasSeconds: !!m[3], rest: (m[6] || '').trim() };
  }

  /* ---------------- timezone ---------------- */
  var TZ_OFFSETS = { IST: 330, UTC: 0, GMT: 0, Z: 0 };
  function tzOffsetMin(tz) { return Object.prototype.hasOwnProperty.call(TZ_OFFSETS, tz) ? TZ_OFFSETS[tz] : 330; }
  function offsetString(min) { var sign = min < 0 ? '-' : '+'; var a = Math.abs(min); return sign + pad2(Math.floor(a / 60)) + ':' + pad2(a % 60); }

  var RFC_ZONES = { UT: 0, UTC: 0, GMT: 0, Z: 0, EST: -300, EDT: -240, CST: -360, CDT: -300, MST: -420, MDT: -360, PST: -480, PDT: -420 };

  /* ---------------- ISO 8601 parsing ---------------- */
  var ISO_RE = /^(\d{4})-?(\d{2})-?(\d{2})(?:[T\s](\d{2})(?::?(\d{2}))?(?::?(\d{2})(?:[.,](\d{1,6}))?)?(Z|z|[+-]\d{2}:?\d{2}|[+-]\d{2})?)?$/;
  var ISO_RE_SEP = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s](\d{1,2})(?::(\d{1,2}))?(?::(\d{1,2})(?:[.,](\d{1,6}))?)?\s*(Z|z|[+-]\d{2}:?\d{2}|[+-]\d{2})?)?$/;

  function zoneToOffsetMin(z) {
    if (!z) return null;
    z = z.trim();
    if (z === 'Z' || z === 'z') return 0;
    var m = z.match(/^([+-])(\d{2}):?(\d{2})?$/);
    if (!m) return null;
    var mins = (+m[2]) * 60 + (m[3] ? +m[3] : 0);
    return m[1] === '-' ? -mins : mins;
  }

  function makeInstant(y, mo, d, hh, mm, ss, zoneOffsetMin) {
    return { year: y, month: mo, day: d, hour: hh, minute: mm, second: ss, hasTime: true, hasSeconds: true, hasZone: true, zoneOffsetMin: zoneOffsetMin, absoluteMs: utcMs(y, mo, d, hh, mm, ss) - zoneOffsetMin * 60000, valid: true };
  }
  function makeTimestamp(ms) { var p = partsFromUtc(ms); return { year: p.year, month: p.month, day: p.day, hour: p.hour, minute: p.minute, second: p.second, hasTime: true, hasSeconds: true, hasZone: true, zoneOffsetMin: 0, absoluteMs: ms, valid: true }; }

  /* ---------------- RFC 2822 ---------------- */
  var RFC_RE = /^(?:[\p{L}.]{3,9},?\s+)?(\d{1,2})\s+([A-Za-z\u00C0-\u00ff]{3,9})\s+(\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?)?(?:\s+(UT|UTC|GMT|Z|[A-Z]{2,4}|[+-]\d{4}|[+-]\d{2}:?\d{2}))?\s*$/iu;

  function parseRFC2822(raw) {
    var s = stripWeekday(raw).trim();
    var m = s.match(RFC_RE);
    if (!m) return null;
    var day = +m[1], month = monthFromName(m[2]); if (month < 0) return null;
    var year = expandYear(+m[3]);
    var hour = m[4] ? +m[4] : 0, minute = m[5] ? +m[5] : 0, second = m[6] ? +m[6] : 0;
    if (m[7]) { var ap = m[7].toLowerCase(); if (ap === 'pm' && hour < 12) hour += 12; if (ap === 'am' && hour === 12) hour = 0; }
    if (!isValidDate(year, month + 1, day) || !isValidTime(hour, minute, second)) return null;
    var hasTime = m[4] != null;
    var zone = m[8];
    var hasZone = zone != null;
    var zoneOffsetMin = 0;
    if (hasZone) {
      var z = zone.toUpperCase();
      if (Object.prototype.hasOwnProperty.call(RFC_ZONES, z)) zoneOffsetMin = RFC_ZONES[z];
      else { var zm = z.match(/^([+-])(\d{2}):?(\d{2})$/); if (zm) { var mm2 = (+zm[2]) * 60 + (+zm[3]); zoneOffsetMin = zm[1] === '-' ? -mm2 : mm2; } }
    }
    if (hasZone) return makeInstant(year, month + 1, day, hour, minute, second, zoneOffsetMin);
    return { year: year, month: month + 1, day: day, hour: hour, minute: minute, second: second, hasTime: hasTime, hasSeconds: m[6] != null, hasZone: false, valid: true };
  }

  /* ---------------- custom pattern ---------------- */
  var CUSTOM_TOKEN_RE = /(YYYY|YY|MMMM|MMM|MM|M|DD|D|dddd|ddd|HH|hh|H|h|mm|ss|m|s)/g;
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function parseCustomPattern(value, pattern) {
    if (!pattern) return null;
    var reSrc = '', order = [], last = 0, m;
    CUSTOM_TOKEN_RE.lastIndex = 0;
    while ((m = CUSTOM_TOKEN_RE.exec(pattern))) {
      reSrc += escRe(pattern.slice(last, m.index));
      var t = m[0];
      if (t === 'YYYY') { reSrc += '(\\d{4})'; order.push('y4'); }
      else if (t === 'YY') { reSrc += '(\\d{1,2})'; order.push('y2'); }
      else if (t === 'MMMM') { reSrc += '([\\p{L}.]+)'; order.push('monthName'); }
      else if (t === 'MMM') { reSrc += '([\\p{L}.]{3,9})'; order.push('monthName'); }
      else if (t === 'MM' || t === 'M') { reSrc += '(\\d{1,2})'; order.push('month'); }
      else if (t === 'DD' || t === 'D') { reSrc += '(\\d{1,2})'; order.push('day'); }
      else if (t === 'dddd' || t === 'ddd') { reSrc += '(?:[\\p{L}.]+)'; } // non-capturing
      else if (t === 'HH' || t === 'H' || t === 'hh' || t === 'h') { reSrc += '(\\d{1,2})'; order.push('hour'); }
      else if (t === 'mm' || t === 'm') { reSrc += '(\\d{1,2})'; order.push('minute'); }
      else if (t === 'ss' || t === 's') { reSrc += '(\\d{1,2})'; order.push('second'); }
      last = m.index + t.length;
    }
    reSrc += escRe(pattern.slice(last));
    var re;
    try { re = new RegExp('^' + reSrc + '$', 'iu'); } catch (e) { return null; }
    var match = value.trim().match(re);
    if (!match) return null;
    var year = null, month = null, day = null, hour = 0, minute = 0, second = 0, hasTime = false, hasSeconds = false;
    var capIdx = 1;
    for (var i = 0; i < order.length; i++) {
      var val = match[capIdx++];
      switch (order[i]) {
        case 'y4': year = +val; break;
        case 'y2': year = expandYear(+val); break;
        case 'monthName': month = monthFromName(val) + 1; if (month < 1) return null; break;
        case 'month': month = +val; break;
        case 'day': day = +val; break;
        case 'hour': hour = +val; hasTime = true; break;
        case 'minute': minute = +val; hasTime = true; break;
        case 'second': second = +val; hasTime = true; hasSeconds = true; break;
      }
    }
    if (year == null || month == null || day == null) return null;
    if (!isValidDate(year, month, day) || !isValidTime(hour, minute, second)) return null;
    return { year: year, month: month, day: day, hour: hour, minute: minute, second: second, hasTime: hasTime, hasSeconds: hasSeconds, hasZone: false, valid: true };
  }

  function trailingTime(tail) {
    tail = (tail || '').trim();
    if (!tail) return { hour: 0, minute: 0, second: 0, hasTime: false, hasSeconds: false };
    var pt = parseTimeTail(tail);
    if (!pt) return null;
    return { hour: pt.hour, minute: pt.minute, second: pt.second, hasTime: pt.hasTime, hasSeconds: pt.hasSeconds };
  }

  /* ---------------- main parseDate ---------------- */
  function parseDate(value, options) {
    options = options || {};
    var dayFirst = options.dayFirst !== false; // default day-first (dmy)
    var customPattern = options.customPattern || null;
    var raw0 = String(value == null ? '' : value).trim().replace(/\s+/g, ' ');
    if (!raw0) return null;

    if (customPattern) { var c = parseCustomPattern(raw0, customPattern); if (c) return c; }

    // ---- Unix timestamp (10-digit s / 13-digit ms; negative; not 4-digit year / 8-digit date) ----
    var tsCandidate = raw0.replace(/^@/, '');
    if (/^-?\d+$/.test(tsCandidate) && !/^\d{4}$/.test(tsCandidate) && !/^\d{8}$/.test(tsCandidate)) {
      var digits = tsCandidate.replace(/^-/, '').length;
      var num = Number(tsCandidate);
      if (isFinite(num) && (digits >= 10 || num < 0)) {
        var ms = digits >= 12 ? num : num * 1000;
        if (isFinite(ms)) return makeTimestamp(ms);
      }
    }

    var raw = stripWeekday(raw0);

    // ---- RFC 2822 ----
    var rfc = parseRFC2822(raw0); if (rfc) return rfc;

    // ---- ISO 8601 (optional time + zone) ----
    var iso = raw.match(ISO_RE_SEP) || raw.match(ISO_RE);
    if (iso) {
      var y = +iso[1], mo = +iso[2], d = +iso[3];
      var hh = iso[4] != null ? +iso[4] : 0;
      var mi = iso[5] != null ? +iso[5] : 0;
      var ss = iso[6] != null ? +iso[6] : 0;
      var zone = iso[8] || null;
      if (!isValidDate(y, mo, d) || !isValidTime(hh, mi, ss)) return null;
      var zoneMin = zoneToOffsetMin(zone);
      var hasTime = iso[4] != null;
      var hasSeconds = iso[6] != null;
      if (zoneMin != null) return makeInstant(y, mo, d, hh, mi, ss, zoneMin);
      return { year: y, month: mo, day: d, hour: hh, minute: mi, second: ss, hasTime: hasTime, hasSeconds: hasSeconds, hasZone: false, valid: true };
    }

    // ---- ISO week date: YYYY-Www-D ----
    var wk = raw.match(/^(\d{4})-?W(\d{1,2})(?:-?(\d))?$/i);
    if (wk) {
      var wy = +wk[1], ww = +wk[2], wd = wk[3] ? +wk[3] : 1;
      if (ww >= 1 && ww <= 53 && wd >= 1 && wd <= 7) {
        var jan4 = new Date(utcMs(wy, 1, 4));
        var jan4day = (jan4.getUTCDay() + 6) % 7;
        var monday = new Date(utcMs(wy, 1, 4) - jan4day * 86400000 + (ww - 1) * 7 * 86400000 + (wd - 1) * 86400000);
        var wp = partsFromUtc(monday.getTime());
        return { year: wp.year, month: wp.month, day: wp.day, hour: 0, minute: 0, second: 0, hasTime: false, hasSeconds: false, hasZone: false, valid: true };
      }
    }

    // ---- numeric DD/MM/YYYY | MM/DD/YYYY (sep / . -, 2/4-digit year, optional time) ----
    var numRe = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})(.*)$/;
    var nm = raw.match(numRe);
    if (nm) {
      var a = +nm[1], b = +nm[2], year = expandYear(+nm[3]);
      var day, month;
      if (dayFirst) { day = a; month = b; } else { month = a; day = b; }
      var tail = (nm[4] || '').trim();
      var time = { hour: 0, minute: 0, second: 0, hasTime: false, hasSeconds: false };
      if (tail) { var pt = parseTimeTail(tail); if (!pt) return null; time = pt; }
      if (!isValidDate(year, month, day)) return null;
      return { year: year, month: month, day: day, hour: time.hour, minute: time.minute, second: time.second, hasTime: time.hasTime, hasSeconds: time.hasSeconds, hasZone: false, valid: true };
    }

    // ---- ISO-like YYYY/MM/DD & YYYY.MM.DD ----
    var isoSlash = raw.match(/^(\d{4})[\/.](\d{1,2})[\/.](\d{1,2})(.*)$/);
    if (isoSlash) {
      var sy = +isoSlash[1], sm = +isoSlash[2], sd = +isoSlash[3], stail = (isoSlash[4] || '').trim();
      var stime = { hour: 0, minute: 0, second: 0, hasTime: false, hasSeconds: false };
      if (stail) { var sp = parseTimeTail(stail); if (!sp) return null; stime = sp; }
      if (!isValidDate(sy, sm, sd)) return null;
      return { year: sy, month: sm, day: sd, hour: stime.hour, minute: stime.minute, second: stime.second, hasTime: stime.hasTime, hasSeconds: stime.hasSeconds, hasZone: false, valid: true };
    }

    // ---- month-name formats ----
    // Month D, YYYY | Month D YYYY
    var m1 = raw.match(/^([\p{L}.]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\s*,?\s+(\d{4}|\d{2})(.*)$/u);
    if (m1) {
      var mon1 = monthFromName(m1[1]); if (mon1 >= 0) {
        var yr1 = expandYear(+m1[3]); var d1 = +m1[2];
        var t1 = trailingTime(m1[4]); if (t1 === null) return null;
        if (!isValidDate(yr1, mon1 + 1, d1)) return null;
        return { year: yr1, month: mon1 + 1, day: d1, hour: t1.hour, minute: t1.minute, second: t1.second, hasTime: t1.hasTime, hasSeconds: t1.hasSeconds, hasZone: false, valid: true };
      }
    }
    // D[st...] Month YYYY | DD-MMM-YYYY | DD.MMM.YYYY
    var m2 = raw.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s\-.]+([\p{L}.]+)\.?[\s\-.]+(\d{4}|\d{2})(.*)$/u);
    if (m2) {
      var mon2 = monthFromName(m2[2]); if (mon2 >= 0) {
        var yr2 = expandYear(+m2[3]); var d2 = +m2[1];
        var t2 = trailingTime(m2[4]); if (t2 === null) return null;
        if (!isValidDate(yr2, mon2 + 1, d2)) return null;
        return { year: yr2, month: mon2 + 1, day: d2, hour: t2.hour, minute: t2.minute, second: t2.second, hasTime: t2.hasTime, hasSeconds: t2.hasSeconds, hasZone: false, valid: true };
      }
    }
    // Month YYYY (no day) -> 1st
    var m3 = raw.match(/^([\p{L}.]+)\.?\s+(\d{4})$/u);
    if (m3) { var mon3 = monthFromName(m3[1]); if (mon3 >= 0) return { year: +m3[2], month: mon3 + 1, day: 1, hour: 0, minute: 0, second: 0, hasTime: false, hasSeconds: false, hasZone: false, valid: true }; }

    // ---- bare year ----
    if (/^\d{4}$/.test(raw)) return { year: +raw, month: 1, day: 1, hour: 0, minute: 0, second: 0, hasTime: false, hasSeconds: false, hasZone: false, valid: true };

    // ---- final fallback for explicitly-zoned strings ----
    if (/Z|[+-]\d{2}:?\d{2}$/.test(raw) || /\b(GMT|UTC)\b/i.test(raw)) {
      var nativeMs = Date.parse(raw);
      if (!isNaN(nativeMs)) { var p = partsFromUtc(nativeMs); return { year: p.year, month: p.month, day: p.day, hour: p.hour, minute: p.minute, second: p.second, hasTime: true, hasSeconds: true, hasZone: true, zoneOffsetMin: 0, absoluteMs: nativeMs, valid: true }; }
    }
    return null;
  }

  /* ---------------- zoned rendering ---------------- */
  function toZonedParts(parsed, tzOffsetMin_) {
    if (parsed.absoluteMs != null) return partsFromUtc(parsed.absoluteMs + tzOffsetMin_ * 60000);
    return { year: parsed.year, month: parsed.month, day: parsed.day, hour: parsed.hour || 0, minute: parsed.minute || 0, second: parsed.second || 0 };
  }
  function toAbsoluteMs(parsed, tzOffsetMin_) {
    if (parsed.absoluteMs != null) return parsed.absoluteMs;
    return utcMs(parsed.year, parsed.month, parsed.day, parsed.hour || 0, parsed.minute || 0, parsed.second || 0) - tzOffsetMin_ * 60000;
  }

  var WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // ISO 8601 output (always includes time)
  function formatISO(parts, opts) {
    opts = opts || {};
    var includeSeconds = opts.includeSeconds !== false;
    var includeOffset = !!opts.includeOffset;
    var offsetMin = opts.offsetMin || 0;
    var out = pad4(parts.year) + '-' + pad2(parts.month) + '-' + pad2(parts.day) + 'T' + pad2(parts.hour || 0) + ':' + pad2(parts.minute || 0);
    if (includeSeconds) out += ':' + pad2(parts.second || 0);
    if (includeOffset) out += offsetMin === 0 ? 'Z' : offsetString(offsetMin);
    return out;
  }

  function formatFriendly(parts, hasTime) {
    var s = WEEKDAY_LONG[dayOfWeek(parts.year, parts.month, parts.day)] + ', ' + MONTH_LONG[parts.month - 1] + ' ' + parts.day + ', ' + parts.year;
    if (hasTime) {
      var h = parts.hour || 0, h12 = ((h + 11) % 12) + 1, ampm = h < 12 ? 'AM' : 'PM';
      s += ' at ' + h12 + ':' + pad2(parts.minute || 0) + ' ' + ampm;
    }
    return s;
  }
  function formatSpreadsheet(parts) { return pad4(parts.year) + '-' + pad2(parts.month) + '-' + pad2(parts.day); }

  /* ---------------- ambiguity detection ---------------- */
  function detectAmbiguous(value, dayFirst) {
    var raw = stripWeekday(String(value || '').trim().replace(/\s+/g, ' '));
    var m = raw.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})/);
    if (!m) return null;
    var a = +m[1], b = +m[2];
    if (a < 1 || a > 12 || b < 1 || b > 12 || a === b) return null;
    var year = expandYear(+m[3]);
    var dayFirstReading = { year: year, month: b, day: a };
    var monthFirstReading = { year: year, month: a, day: b };
    if (!isValidDate(year, b, a) || !isValidDate(year, a, b)) return null;
    return { dayFirst: dayFirstReading, monthFirst: monthFirstReading, chosenDayFirst: !!dayFirst };
  }

  /* ============================================================
     SAFE CALCULATOR - recursive descent (no Function/eval)
       expression := term (('+'|'-') term)*
       term       := unary (('*'|'/') unary)*
       unary      := ('-'|'+') unary | postfix
       postfix    := primary ('%')*
       primary    := NUMBER | '(' expression ')'
     x% -> x/100. unary minus. 
     ============================================================ */
  var CURRENCY_RE = /[$€£¥₹₩₽₺₪₴₦₱฿¢]/g;
  function stripCurrencyAndCommas(s) { return String(s || '').replace(CURRENCY_RE, '').replace(/,/g, ''); }

  function tokenizeMath(input) {
    var s = stripCurrencyAndCommas(input).replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–—]/g, '-');
    var tokens = [], i = 0, len = s.length;
    while (i < len) {
      var ch = s[i];
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') { i++; continue; }
      if ((ch >= '0' && ch <= '9') || ch === '.') {
        var numStr = '', seenDot = false, seenE = false;
        while (i < len) {
          var c = s[i];
          if (c >= '0' && c <= '9') { numStr += c; i++; }
          else if (c === '.' && !seenDot && !seenE) { seenDot = true; numStr += c; i++; }
          else if ((c === 'e' || c === 'E') && !seenE && numStr.length && /[\d.]/.test(numStr[numStr.length - 1])) {
            seenE = true; numStr += 'e'; i++;
            if (i < len && (s[i] === '+' || s[i] === '-')) { numStr += s[i]; i++; }
          } else break;
        }
        var num = Number(numStr);
        if (!isFinite(num) || numStr === '' || numStr === '.') throw new Error('Bad number: ' + numStr);
        tokens.push({ type: 'num', value: num }); continue;
      }
      if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%' || ch === '(' || ch === ')') { tokens.push({ type: ch, value: ch }); i++; continue; }
      throw new Error('Unexpected character: ' + ch);
    }
    return tokens;
  }

  function evaluateMath(input) {
    var tokens = tokenizeMath(input);
    var pos = 0;
    function peek() { return tokens[pos]; }
    function eat(type) { var t = tokens[pos]; if (!t || t.type !== type) throw new Error('Expected ' + type); pos++; return t; }
    function parsePrimary() {
      var t = peek();
      if (!t) throw new Error('Unexpected end');
      if (t.type === 'num') { pos++; return t.value; }
      if (t.type === '(') { pos++; var v = parseExpression(); eat(')'); return v; }
      throw new Error('Unexpected token ' + t.type);
    }
    function parsePostfix() { return parsePrimary(); }
    function parseUnary() {
      var t = peek();
      if (t && t.type === '-') { pos++; return -parseUnary(); }
      if (t && t.type === '+') { pos++; return parseUnary(); }
      return parsePostfix();
    }
    function parseTerm() {
      var v = parseUnary();
      while (peek()) {
        var op = peek().type;
        if (op === '*' || op === '/') { pos++; var r1 = parseUnary(); if (op === '*') v = v * r1; else { if (r1 === 0) throw new Error('Division by zero'); v = v / r1; } }
        else if (op === '%') {
          var next = tokens[pos + 1];
          var startsOperand = next && (next.type === 'num' || next.type === '(');
          if (startsOperand) { pos++; var r2 = parseUnary(); if (r2 === 0) throw new Error('Modulo by zero'); v = v % r2; } // binary modulo
          else { pos++; v = v / 100; } // postfix percentage: x% -> x/100
        } else break;
      }
      return v;
    }
    function parseExpression() {
      var v = parseTerm();
      while (peek() && (peek().type === '+' || peek().type === '-')) { var op = peek().type; pos++; var r = parseTerm(); v = op === '+' ? v + r : v - r; }
      return v;
    }
    if (tokens.length === 0) throw new Error('Empty expression');
    var result = parseExpression();
    if (pos !== tokens.length) throw new Error('Trailing tokens');
    if (!isFinite(result)) throw new Error('Not finite');
    return result;
  }

  /* ---------------- date expressions in calculator ---------------- */
  function currentTz() { return (doc && doc.getElementById('timezone') && doc.getElementById('timezone').value) || 'IST'; }
  function todayParts() { return partsFromUtc(Date.now() + tzOffsetMin(currentTz()) * 60000); }

  var DATE_EXPR_RE = /^(today|tomorrow|yesterday|\d{4}-\d{1,2}-\d{1,2})\s*([+-])\s*(\d+)\s*(day|days|week|weeks|month|months|year|years)$/i;
  function evaluateDateExpression(expr) {
    var raw = expr.trim();
    if (/^today$/i.test(raw)) return { type: 'date', parts: todayParts() };
    if (/^tomorrow$/i.test(raw)) return { type: 'date', parts: addDays(todayParts(), 1) };
    if (/^yesterday$/i.test(raw)) return { type: 'date', parts: addDays(todayParts(), -1) };
    var m = raw.match(DATE_EXPR_RE);
    if (!m) return null;
    var base, kw = m[1].toLowerCase();
    if (kw === 'today') base = todayParts();
    else if (kw === 'tomorrow') base = addDays(todayParts(), 1);
    else if (kw === 'yesterday') base = addDays(todayParts(), -1);
    else { var pd = parseDate(m[1], { dayFirst: false }); if (!pd) return null; base = pd; }
    var n = +m[3]; if (m[2] === '-') n = -n;
    var unit = m[4].toLowerCase().replace(/s$/, '');
    var result;
    if (unit === 'day') result = addDays(base, n);
    else if (unit === 'week') result = addWeeks(base, n);
    else if (unit === 'month') result = addMonths(base, n);
    else if (unit === 'year') result = addYears(base, n);
    else result = addDays(base, n);
    return { type: 'date', parts: result };
  }

  function formatNumber(n) { if (!isFinite(n)) return '—'; return new Intl.NumberFormat('en-US', { maximumFractionDigits: 10 }).format(n); }

  /* ============================================================ TEXT TRANSFORMS ============================================================ */
  function wordsOf(s) { return stripAccents(s).split(/[^A-Za-z0-9]+/).filter(Boolean); }
  function capFirst(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function sentenceCase(s) { return s.toLowerCase().replace(/(^\s*|[.!?]\s+)([a-z\u00e0-\u00ff])/g, function (_, a, b) { return a + b.toUpperCase(); }); }
  function capitalCase(s) { return s.toLowerCase().split(/(\s+)/).map(function (w) { return /^\s+$/.test(w) ? w : capFirst(w); }).join(''); }
  function titleCase(s) {
    var minor = ['a', 'an', 'the', 'and', 'but', 'or', 'for', 'nor', 'on', 'at', 'to', 'from', 'by', 'in', 'of'];
    return s.toLowerCase().split(/(\s+)/).map(function (w, i) { if (/^\s+$/.test(w)) return w; if (i !== 0 && minor.indexOf(w) >= 0) return w; return capFirst(w); }).join('');
  }
  function alternateCase(s) { return Array.from(s).map(function (c, i) { return i % 2 ? c.toUpperCase() : c.toLowerCase(); }).join(''); }
  function toCamelCase(s) { var w = wordsOf(s); if (!w.length) return ''; return w[0].toLowerCase() + w.slice(1).map(function (x) { return capFirst(x.toLowerCase()); }).join(''); }
  function toSnakeCase(s) { return wordsOf(s).map(function (x) { return x.toLowerCase(); }).join('_'); }
  function toKebabCase(s) { return wordsOf(s).map(function (x) { return x.toLowerCase(); }).join('-'); }
  function slugify(s) { return toKebabCase(s); }
  function trimSpaces(s) { return s.split('\n').map(function (line) { return line.replace(/\s+/g, ' ').trim(); }).join('\n').replace(/\n{3,}/g, '\n\n').trim(); }
  function removeDuplicateLines(s) { var seen = {}, out = []; s.split('\n').forEach(function (line) { if (!Object.prototype.hasOwnProperty.call(seen, line)) { seen[line] = true; out.push(line); } }); return out.join('\n'); }
  function sortLines(s) { return s.split('\n').sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }); }).join('\n'); }

  function transformText(type, source) {
    switch (type) {
      case 'lower': return source.toLowerCase();
      case 'upper': return source.toUpperCase();
      case 'sentence': return sentenceCase(source);
      case 'capital': return capitalCase(source);
      case 'title': return titleCase(source);
      case 'alternate': return alternateCase(source);
      case 'camel': return toCamelCase(source);
      case 'snake': return toSnakeCase(source);
      case 'kebab': return toKebabCase(source);
      case 'slug': return slugify(source);
      case 'trim': return trimSpaces(source);
      case 'dedupe': return removeDuplicateLines(source);
      case 'sort': return sortLines(source);
      default: return source;
    }
  }

  /* ============================================================ persistence ============================================================ */
  function store(key, val) { try { W.localStorage.setItem(key, typeof val === 'string' ? val : JSON.stringify(val)); } catch (e) {} }
  function load(key, dflt) { try { var v = W.localStorage.getItem(key); return v == null ? dflt : JSON.parse(v); } catch (e) { return dflt; } }
  function loadStr(key, dflt) { try { var v = W.localStorage.getItem(key); return v == null ? dflt : v; } catch (e) { return dflt; } }

  /* ============================================================ motion ============================================================ */
  var reducedMotion = false;
  try { reducedMotion = W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  function isReduced() { try { return W.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return reducedMotion; } }

  /* ============================================================ DOM helpers ============================================================ */
  function $(id) { return doc ? doc.getElementById(id) : null; }
  function el(tag, cls, text) { var n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function clearNode(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  var COPY_ICON = '<svg class="icon-copy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
  var CHECK_ICON = '<svg class="icon-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m5 12 5 5 9-11"/></svg>';
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ============================================================ toast + copy ============================================================ */
  var toastTimer = null;
  function toast(message) { var t = $('toast'); if (!t) return; t.textContent = message || 'Copied to clipboard'; t.hidden = false; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); t.hidden = true; }, 2100); }

  /* One shared copyToClipboard() helper (navigator.clipboard + execCommand fallback). */
  async function copyToClipboard(text, btn, opts) {
    opts = opts || {};
    text = String(text == null ? '' : text);
    if (text === '') return false; // never copy empty output
    var ok = false;
    try { if (W.navigator && W.navigator.clipboard && W.navigator.clipboard.writeText) { await W.navigator.clipboard.writeText(text); ok = true; } } catch (e) { ok = false; }
    if (!ok) ok = fallbackCopy(text);
    if (btn) { btn.classList.add('copied'); clearTimeout(btn._copiedT); btn._copiedT = setTimeout(function () { btn.classList.remove('copied'); }, 1400); }
    if (ok) { toast(opts.message || 'Copied'); announce(opts.announce || 'Result copied'); if (opts.badgeId) flashBadge(opts.badgeId); }
    else { if (!opts.quietFail) toast(opts.failMessage || 'Copy failed - use the Copy button'); announce('Copy failed'); }
    return ok;
  }
  function fallbackCopy(text) { try { var ta = doc.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; ta.setAttribute('readonly', ''); doc.body.appendChild(ta); ta.select(); var ok = doc.execCommand('copy'); doc.body.removeChild(ta); return !!ok; } catch (e) { return false; } }
  function announce(msg) { var r = $('copyLive'); if (!r) return; r.textContent = ''; r.textContent = msg; }
  function flashBadge(id) { var b = $(id); if (!b) return; b.hidden = false; clearTimeout(b._t); b._t = setTimeout(function () { b.hidden = true; }, 1400); }
  /* Back-compat alias. */
  var copyText = copyToClipboard;

  /* ============================================================ theme ============================================================ */
  var THEMES = ['light', 'dark', 'system'];
  function applyTheme(theme) { if (doc) doc.documentElement.setAttribute('data-theme', theme); }
  function getTheme() { return doc ? doc.documentElement.getAttribute('data-theme') || 'system' : 'system'; }
  function setTheme(theme) { applyTheme(theme); store('datewise.theme', theme); }
  function cycleTheme() { var cur = getTheme(); var next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length]; setTheme(next); updateThemeLabel(next); }
  function updateThemeLabel(theme) { var b = $('themeToggle'); if (b) b.setAttribute('aria-label', 'Theme: ' + theme + '. Toggle theme'); }

  /* ============================================================ TABS ============================================================ */
  var TAB_KEYS = ['convert', 'compare', 'text', 'calc'];
  var TAB_ALIASES = { difference: 'compare', calculator: 'calc', convert: 'convert', compare: 'compare', text: 'text', calc: 'calc' };
  var currentTab = 'convert';

  function tabsEls() { return Array.prototype.slice.call(doc.querySelectorAll('[role="tab"]')); }
  function tabKey(tab) { return tab.getAttribute('data-panel'); }

  function orderedKeys() {
    var order = load('datewise.order', TAB_KEYS);
    if (!Array.isArray(order)) order = TAB_KEYS.slice();
    order = order.filter(function (k) { return TAB_KEYS.indexOf(k) >= 0; });
    TAB_KEYS.forEach(function (k) { if (order.indexOf(k) < 0) order.push(k); });
    return order;
  }

  function renderTabsOrder() { var list = $('tablist'); if (!list) return; var order = orderedKeys(); order.forEach(function (k) { var t = $('tab-' + k); if (t) list.insertBefore(t, $('tabPill')); }); updatePill(); }

  function moveTab(key, delta) {
    var order = orderedKeys(); var i = order.indexOf(key); if (i < 0) return; var j = i + delta; if (j < 0 || j >= order.length) return;
    var tmp = order[i]; order[i] = order[j]; order[j] = tmp; store('datewise.order', order); renderTabsOrder(); selectTab(key, true);
    var idx = orderedKeys().indexOf(key); var tabs = tabsEls(); if (tabs[idx]) tabs[idx].focus();
  }

  function updatePill() {
    var pill = $('tabPill'); if (!pill) return; var active = doc.querySelector('[role="tab"][aria-selected="true"]'); if (!active) return;
    var list = $('tablist'); var lr = list.getBoundingClientRect(); var ar = active.getBoundingClientRect();
    pill.style.width = ar.width + 'px'; pill.style.transform = 'translateX(' + (ar.left - lr.left + list.scrollLeft) + 'px)';
  }

  function selectTab(key, pushHash) {
    key = TAB_ALIASES[key] || key; if (TAB_KEYS.indexOf(key) < 0) key = 'convert'; currentTab = key;
    tabsEls().forEach(function (t) { var on = tabKey(t) === key; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1; });
    TAB_KEYS.forEach(function (k) { var panel = $('panel-' + k); if (!panel) return; var on = k === key; panel.hidden = !on; panel.classList.remove('entering'); if (on && !isReduced()) { void panel.offsetWidth; panel.classList.add('entering'); } });
    store('datewise.lastTab', key);
    if (pushHash) { try { history.replaceState(null, '', '#' + key); } catch (e) { W.location.hash = key; } }
    updatePill(); W.requestAnimationFrame(updatePill);
  }

  function keyFromHash() { var h = ((W.location && W.location.hash) || '').replace(/^#/, '').toLowerCase(); return TAB_ALIASES[h] || null; }

  function initTabs() {
    var list = $('tablist');
    tabsEls().forEach(function (t) { t.addEventListener('click', function () { selectTab(tabKey(t), true); }); });
    if (list) {
      list.addEventListener('keydown', function (e) {
        var tabs = tabsEls(); var idx = tabs.indexOf(doc.activeElement); if (idx < 0) return; var key = e.key;
        if (e.ctrlKey && (key === 'ArrowLeft' || key === 'ArrowRight')) { e.preventDefault(); moveTab(tabKey(tabs[idx]), key === 'ArrowLeft' ? -1 : 1); return; }
        if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'Home' || key === 'End') {
          e.preventDefault(); var ni;
          if (key === 'Home') ni = 0; else if (key === 'End') ni = tabs.length - 1; else ni = (idx + (key === 'ArrowLeft' ? -1 : 1) + tabs.length) % tabs.length;
          var target = tabs[ni]; selectTab(tabKey(target), true); target.focus(); updatePill();
        }
      });
      tabsEls().forEach(function (t) {
        t.setAttribute('draggable', 'true');
        t.addEventListener('dragstart', function (e) { e.dataTransfer.setData('text/plain', tabKey(t)); });
        t.addEventListener('dragover', function (e) { e.preventDefault(); });
        t.addEventListener('drop', function (e) {
          e.preventDefault(); var dragged = e.dataTransfer.getData('text/plain'); var targetKey = tabKey(t);
          if (dragged && dragged !== targetKey) { var order = orderedKeys(); var from = order.indexOf(dragged), to = order.indexOf(targetKey); order.splice(from, 1); order.splice(to, 0, dragged); store('datewise.order', order); renderTabsOrder(); selectTab(currentTab, false); }
        });
      });
    }
    W.addEventListener('hashchange', function () { var k = keyFromHash(); if (k) selectTab(k, false); });
    W.addEventListener('resize', updatePill);
    renderTabsOrder();
    var initial = keyFromHash() || loadStr('datewise.lastTab', 'convert') || 'convert';
    selectTab(initial, false);
  }

  /* ============================================================ motion helpers ============================================================ */
  function renderFlap(node, text) {
    clearNode(node); var chars = Array.from(String(text)); var animate = !isReduced();
    chars.forEach(function (c, i) { var span = el('span', 'flap', c === ' ' ? ' ' : c); if (animate) { span.classList.add('flip'); span.style.animationDelay = (i * 18) + 'ms'; } node.appendChild(span); });
  }

  function animateCounter(node, to) {
    if (!node) return; to = Math.round(to);
    if (isReduced() || node._last == null || node._last === to) { node.textContent = formatNumber(to); node._last = to; return; }
    var from = node._last || 0, start = null, dur = 500; node._last = to;
    function step(ts) { if (start == null) start = ts; var p = Math.min(1, (ts - start) / dur); var eased = 1 - Math.pow(1 - p, 3); node.textContent = formatNumber(Math.round(from + (to - from) * eased)); if (p < 1) requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }

  function odometerRoll(node, text) {
    if (!node) return; text = String(text); cancelOdometer(node); node.dataset.value = text; node.setAttribute('aria-label', text);
    if (isReduced()) { node.textContent = text; return; }
    clearNode(node);
    node.appendChild(el('span', 'sr-only', text));
    var vis = el('span', 'odo-visual'); vis.setAttribute('aria-hidden', 'true'); node.appendChild(vis);
    var chars = Array.from(text); node._rafs = [];
    chars.forEach(function (c) {
      if (c >= '0' && c <= '9') { var d = el('span', 'odo-digit'); var strip = el('span', 'odo-strip'); for (var i = 0; i <= 9; i++) strip.appendChild(el('span', null, String(i))); d.appendChild(strip); vis.appendChild(d); var digit = +c; var id = W.requestAnimationFrame(function () { strip.style.transform = 'translateY(' + (-digit) + 'em)'; }); node._rafs.push(id); }
      else vis.appendChild(el('span', 'odo-static', c));
    });
  }
  function cancelOdometer(node) { if (!node) return; if (node._rafs && node._rafs.length) { node._rafs.forEach(function (id) { W.cancelAnimationFrame(id); }); node._rafs = []; } if (node._raf != null) { W.cancelAnimationFrame(node._raf); node._raf = null; } }

  function renderCharFlip(node, text) {
    clearNode(node); text = String(text); node.dataset.raw = text; var chars = Array.from(text);
    if (isReduced() || chars.length > 200) { node.textContent = text; return; }
    chars.forEach(function (c, i) { var span = el('span', 'flip-char', c); span.style.animationDelay = (i * 12) + 'ms'; node.appendChild(span); });
  }
  function outputText(node) { return node ? (node.dataset.raw != null ? node.dataset.raw : node.textContent) : ''; }

  function initTilt() {
    doc.querySelectorAll('[data-tilt]').forEach(function (card) {
      card.addEventListener('pointermove', function (e) { if (isReduced()) return; var r = card.getBoundingClientRect(); var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height; card.style.setProperty('--mx', (px * 100) + '%'); card.style.setProperty('--my', (py * 100) + '%'); card.style.setProperty('--ry', ((px - 0.5) * 10).toFixed(2) + 'deg'); card.style.setProperty('--rx', ((0.5 - py) * 10).toFixed(2) + 'deg'); });
      card.addEventListener('pointerleave', function () { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
    });
  }

  function initParallax() {
    if (isReduced()) return; var shapes = doc.querySelectorAll('.bg-shape'); if (!shapes.length) return;
    W.addEventListener('pointermove', function (e) { var x = (e.clientX / W.innerWidth - 0.5), y = (e.clientY / W.innerHeight - 0.5); shapes.forEach(function (s, i) { var depth = (i % 3 + 1) * 8; s.style.transform = 'translate3d(' + (x * depth) + 'px,' + (y * depth) + 'px,0)'; }); }, { passive: true });
    W.addEventListener('scroll', function () { var sy = W.scrollY || 0; shapes.forEach(function (s, i) { s.style.marginTop = (-sy * (i % 3 + 1) * 0.02) + 'px'; }); }, { passive: true });
  }

  /* ============================================================ CONVERT ============================================================ */
  function currentDayFirst() { var s = $('dateOrder'); return !s || s.value !== 'mdy'; }
  function currentTzOffset() { return tzOffsetMin(currentTz()); }

  var convertDebounce = null;
  function scheduleConvert() { clearTimeout(convertDebounce); convertDebounce = setTimeout(runConvert, 140); }

  function getParsed() {
    var input = $('dateInput'); if (!input) return null;
    var format = $('dateFormat') ? $('dateFormat').value : 'auto';
    var customPattern = $('customPattern') ? $('customPattern').value : null;
    var opts = { dayFirst: currentDayFirst() };
    if (format === 'custom') opts.customPattern = customPattern;
    if (format === 'MM/DD/YYYY') opts.dayFirst = false;
    if (format === 'DD/MM/YYYY') opts.dayFirst = true;
    return parseDate(input.value, opts);
  }

  function writeResult(id, text, flap) { var node = $(id); if (!node) return; if (flap) renderFlap(node, text); else node.textContent = text; var card = node.closest ? node.closest('.result-card') : null; if (card) card.classList.remove('empty'); }
  function setEmpty(id, text) { var n = $(id); if (!n) return; clearNode(n); n.textContent = text; var c = n.closest ? n.closest('.result-card') : null; if (c) c.classList.add('empty'); }
  function setText(id, text) { var n = $(id); if (n) n.textContent = text; }
  function hide(n) { if (n) n.hidden = true; }
  function showError(n, msg) { if (!n) return; n.textContent = msg; n.hidden = false; }

  function runConvert() {
    var input = $('dateInput'); if (!input) return;
    var notice = $('dateNotice'); var amb = $('ambiguityNotice');
    if (notice) { notice.hidden = true; notice.textContent = ''; }
    var raw = input.value.trim();
    if (!raw) { setEmpty('isoResult', 'Awaiting a date'); setEmpty('friendlyResult', 'A readable date will appear here'); setEmpty('sheetResult', 'YYYY-MM-DD'); hide($('convertDetails')); if (amb) { amb.hidden = true; amb.textContent = ''; } return; }
    var parsed = getParsed();
    if (!parsed) {
      showError(notice, 'We couldn’t read that date. Use a format such as 06/08/2025, August 6 2025, 2025-08-06 14:30, DD-MMM-YYYY, a Unix timestamp, or RFC 2822.');
      setEmpty('isoResult', 'Awaiting a date'); setEmpty('friendlyResult', 'A readable date will appear here'); setEmpty('sheetResult', 'YYYY-MM-DD'); hide($('convertDetails')); if (amb) { amb.hidden = true; amb.textContent = ''; } return;
    }
    var tz = currentTzOffset(); var parts = toZonedParts(parsed, tz);
    var includeSeconds = $('isoSeconds') ? $('isoSeconds').checked : true;
    var includeOffset = $('isoOffset') ? $('isoOffset').checked : false;
    var iso = formatISO(parts, { includeSeconds: includeSeconds, includeOffset: includeOffset, offsetMin: tz });
    writeResult('isoResult', iso, true);
    writeResult('friendlyResult', formatFriendly(parts, parsed.hasTime));
    writeResult('sheetResult', formatSpreadsheet(parts), true);
    var details = $('convertDetails');
    if (details) { details.hidden = false; setText('weekdayResult', WEEKDAY_LONG[dayOfWeek(parts.year, parts.month, parts.day)]); setText('weekNumberResult', 'W' + pad2(isoWeek(parts))); setText('dayOfYearResult', String(dayOfYear(parts))); setText('yearResult', String(parts.year)); }
    if (amb) {
      var ambiguous = detectAmbiguous(raw, currentDayFirst());
      if (ambiguous) { var df = ambiguous.dayFirst, mf = ambiguous.monthFirst; amb.textContent = 'Ambiguous date. Showing ' + (ambiguous.chosenDayFirst ? 'day-first' : 'month-first') + '. Both readings: day-first = ' + formatFriendly(df, false) + '; month-first = ' + formatFriendly(mf, false) + '.'; amb.hidden = false; }
      else { amb.hidden = true; amb.textContent = ''; }
    }
  }

  /* ---- arithmetic ---- */
  function runArithmetic() {
    var out = $('arithResult'); if (!out) return;
    var baseInput = $('arithDate'); var base = parseDate(baseInput ? baseInput.value : '', { dayFirst: currentDayFirst() });
    var amount = parseInt($('arithAmount') ? $('arithAmount').value : '0', 10) || 0;
    var unit = $('arithUnit') ? $('arithUnit').value : 'days';
    var direction = $('arithDirection') ? $('arithDirection').value : 'add';
    var workingOnly = $('arithWorking') ? $('arithWorking').checked : false;
    var tz = currentTzOffset();
    if (!base) { out.innerHTML = '<article class="result-card empty"><small>Result</small><div class="result-value mono">Enter a valid base date</div></article>'; return; }
    var src = toZonedParts(base, tz);
    var result = applyArithmetic(src, amount, unit, direction, workingOnly);
    var sheet = formatSpreadsheet(result); var iso = formatISO(result, { includeSeconds: false });
    clearNode(out); var card = el('article', 'result-card');
    card.appendChild(el('small', null, direction === 'subtract' ? 'Subtract' : 'Add'));
    var v = el('div', 'result-value mono'); v.textContent = sheet + '  ·  ' + WEEKDAY_LONG[dayOfWeek(result.year, result.month, result.day)]; card.appendChild(v);
    var meta = el('div', 'muted'); meta.style.fontSize = '12px'; meta.style.marginTop = '6px'; meta.textContent = 'ISO ' + iso + ' · ' + formatFriendly(result, !!(src.hour || src.minute)); card.appendChild(meta);
    var btn = el('button', 'copy'); btn.type = 'button'; btn.setAttribute('aria-label', 'Copy result'); btn.innerHTML = COPY_ICON + CHECK_ICON + '<span class="copy-label">Copy</span>'; btn.addEventListener('click', function () { copyToClipboard(sheet, btn); }); card.appendChild(btn);
    out.appendChild(card);
  }

  /* ---- bulk ---- */
  function runBulk() {
    var inp = $('bulkInput'); var out = $('bulkOutput'); var notice = $('bulkNotice'); if (!inp || !out) return;
    var lines = inp.value.split('\n'); var results = [], errors = 0, tz = currentTzOffset(); var includeSeconds = $('isoSeconds') ? $('isoSeconds').checked : true;
    lines.forEach(function (line) {
      var trimmed = line.trim(); if (!trimmed) return;
      var p = parseDate(trimmed, { dayFirst: currentDayFirst() });
      if (!p) { errors++; results.push({ input: trimmed, iso: '', ok: false }); return; }
      var parts = toZonedParts(p, tz); results.push({ input: trimmed, iso: formatISO(parts, { includeSeconds: includeSeconds }), ok: true });
    });
    out.value = results.map(function (r) { return r.ok ? r.iso : r.input + ' → (invalid)'; }).join('\n');
    W.__bulkResults = results.filter(function (r) { return r.ok; });
    if (notice) { if (errors) { notice.textContent = errors + ' line' + (errors > 1 ? 's' : '') + ' could not be read.'; notice.hidden = false; } else notice.hidden = true; }
    return results;
  }
  function bulkCopyAll() { var out = $('bulkOutput'); copyToClipboard(out ? out.value : '', $('bulkCopy')); }
  function bulkCSV() {
    var results = W.__bulkResults || runBulk() || [];
    var rows = [['input', 'iso']].concat(results.map(function (r) { return [r.input, r.iso]; }));
    var csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
    var blob = new Blob([csv], { type: 'text/csv' }); var url = URL.createObjectURL(blob); var a = doc.createElement('a'); a.href = url; a.download = 'datewise-bulk.csv'; doc.body.appendChild(a); a.click(); doc.body.removeChild(a); URL.revokeObjectURL(url);
  }

  /* ============================================================ COMPARE ============================================================ */
  function readDateInput(id) { var v = $(id); if (!v || !v.value) return null; var p = parseDate(v.value, { dayFirst: false }); return p ? { year: p.year, month: p.month, day: p.day } : null; }

  function runCompare() {
    var notice = $('differenceNotice'); if (notice) { notice.hidden = true; notice.textContent = ''; }
    var start = readDateInput('startDate'); var end = readDateInput('endDate');
    if (!start || !end) { showError(notice, 'Choose both dates to compare them.'); return; }
    var days = daysBetween(start, end); var absDays = Math.abs(days);
    var weeks = Math.floor(absDays / 7), rem = absDays % 7; var bd = calendarBreakdown(start, end);
    animateCounter($('daysGap'), absDays);
    setText('weeksGap', weeks + (weeks === 1 ? ' week, ' : ' weeks, ') + rem + (rem === 1 ? ' day' : ' days'));
    setText('monthsGap', breakdownText(bd));
    animateCounter($('businessGap'), businessDaysBetween(start, end));
    var today = todayParts(); var untilToday = daysBetween(today, end);
    var extra = $('compareExtra');
    if (extra) { var relEnd = untilToday === 0 ? 'End date is today.' : (untilToday > 0 ? untilToday + ' days until ' + formatSpreadsheet(end) + '.' : Math.abs(untilToday) + ' days since ' + formatSpreadsheet(end) + '.'); var direction = days === 0 ? 'Same day.' : (days > 0 ? 'End is after start.' : 'End is before start.'); extra.textContent = direction + ' ' + relEnd; }
    var ageOut = $('ageOutput'); if (ageOut) ageOut.textContent = breakdownText(calendarBreakdown(start, end));
    renderDayBlocks(start, end, absDays);
  }

  function breakdownText(bd) { return bd.years + ' ' + (bd.years === 1 ? 'year' : 'years') + ', ' + bd.months + ' ' + (bd.months === 1 ? 'month' : 'months') + ', ' + bd.days + ' ' + (bd.days === 1 ? 'day' : 'days'); }

  function renderDayBlocks(start, end, absDays) {
    var container = $('dayBlocks'); if (!container) return; clearNode(container);
    var s = compareDays(start, end) <= 0 ? start : end; var cap = Math.min(absDays + 1, 120); var reduced = isReduced();
    for (var i = 0; i < cap; i++) { var day = addDays(s, i); var block = el('span', 'dayblock' + (isWeekday(day) ? '' : ' weekend')); if (reduced) block.classList.add('in'); container.appendChild(block); if (!reduced) { (function (b, idx) { setTimeout(function () { b.classList.add('in'); }, idx * 12); })(block, i); } }
  }

  function compareSwap() { var s = $('startDate'), e = $('endDate'); if (!s || !e) return; var t = s.value; s.value = e.value; e.value = t; runCompare(); }
  function applyPreset(preset) {
    var s = $('startDate'); var e = $('endDate'); if (!e) return;
    var base = (s && s.value) ? parseDate(s.value, { dayFirst: false }) : todayParts(); if (!base) base = todayParts();
    var b = { year: base.year, month: base.month, day: base.day }; var out;
    if (preset === '7') out = addDays(b, 7); else if (preset === '30') out = addDays(b, 30); else if (preset === 'eoy') out = { year: b.year, month: 12, day: 31 }; else out = b;
    e.value = formatSpreadsheet(out); runCompare();
  }

  /* ============================================================ TEXT ============================================================ */
  var undoStack = [], redoStack = [], undoTimer = null, lastSnapshot = '';
  function textCounts(s) { var words = s.trim() ? s.trim().split(/\s+/).length : 0; var chars = Array.from(s).length; var lines = s === '' ? 0 : s.split('\n').length; return words + ' ' + (words === 1 ? 'word' : 'words') + ' · ' + chars + ' ' + (chars === 1 ? 'character' : 'characters') + ' · ' + lines + ' ' + (lines === 1 ? 'line' : 'lines'); }
  function updateCounts() { var c = $('textCounts'); var inp = $('textInput'); if (c && inp) c.textContent = textCounts(inp.value); }
  function snapshotUndo() { var inp = $('textInput'); if (!inp) return; var v = inp.value; clearTimeout(undoTimer); undoTimer = setTimeout(function () { if (v !== lastSnapshot) { undoStack.push(lastSnapshot); if (undoStack.length > 100) undoStack.shift(); redoStack = []; lastSnapshot = v; } }, 350); }
  function undoText() { var inp = $('textInput'); if (!inp || !undoStack.length) return; redoStack.push(inp.value); inp.value = undoStack.pop(); lastSnapshot = inp.value; updateCounts(); }
  function redoText() { var inp = $('textInput'); if (!inp || !redoStack.length) return; undoStack.push(inp.value); inp.value = redoStack.pop(); lastSnapshot = inp.value; updateCounts(); }
  var activeCase = null, textApplyTimer = null, textCopyTimer = null, lastTextCopied = '';
  function setActiveCase(type) {
    activeCase = type || null;
    doc.querySelectorAll('[data-case]').forEach(function (b) { var on = b.getAttribute('data-case') === type; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }
  function applyTransform(type, opts) {
    opts = opts || {}; var inp = $('textInput'); var out = $('textOutput'); if (!inp || !out) return;
    var effective = type || activeCase; if (!effective) return;
    if (type) setActiveCase(type);
    var source = inp.value; if (!source.trim() && effective !== 'trim') { /* nothing to transform; don't copy empty */ }
    var result = transformText(effective, source); renderCharFlip(out, result); out.classList.remove('placeholder');
    scheduleTextCopy(result, !!opts.immediate);
  }
  /* re-apply active case live on edit (no-op if no case selected) */
  function reapplyActive() { if (!activeCase) return; var inp = $('textInput'); if (!inp) return; applyTransform(activeCase, { immediate: false }); }
  function scheduleTextCopy(text, immediate) {
    text = String(text == null ? '' : text); clearTimeout(textCopyTimer);
    if (!text.trim()) return; // never copy empty
    if (immediate) { doTextCopy(text); return; }
    textCopyTimer = setTimeout(function () { doTextCopy(text); }, 400); // debounce ~400ms
  }
  function doTextCopy(text) { if (!String(text).trim()) return; if (text === lastTextCopied) return; lastTextCopied = text; copyToClipboard(text, $('copyText'), { message: 'Copied', announce: 'Result copied', quietFail: true }); }

  function findReplace(all) {
    var inp = $('textInput'); var out = $('textOutput'); if (!inp || !out) return; var find = $('findInput') ? $('findInput').value : ''; var repl = $('replaceInput') ? $('replaceInput').value : ''; if (find === '') { toast('Enter text to find'); return; }
    var source = inp.value; var result; if (all) result = source.split(find).join(repl); else { var idx = source.indexOf(find); result = idx < 0 ? source : source.slice(0, idx) + repl + source.slice(idx + find.length); }
    inp.value = result; lastSnapshot = result; renderCharFlip(out, result); out.classList.remove('placeholder'); updateCounts();
  }

  /* ============================================================ CALCULATOR ============================================================ */
  var calcHistory = [];
  var CALC_HISTORY_MAX = 20;
  var calcLastGood = '';

  function renderHistory() {
    var list = $('calcHistory'); if (!list) return; clearNode(list);
    if (!calcHistory.length) { list.appendChild(el('li', 'muted empty-hist', 'No calculations yet.')); return; }
    calcHistory.slice(0, CALC_HISTORY_MAX).forEach(function (h) {
      var li = el('li'); li.tabIndex = 0; li.className = 'history-row';
      li.innerHTML = '<span class="hist-expr">' + escapeHtml(h.expr) + '</span><span class="hist-eq">=</span><b class="hist-result mono">' + escapeHtml(h.result) + '</b>';
      var copyBtn = el('button', 'copy hist-copy'); copyBtn.type = 'button'; copyBtn.setAttribute('aria-label', 'Copy result ' + h.result); copyBtn.innerHTML = COPY_ICON + CHECK_ICON;
      copyBtn.addEventListener('click', function (ev) { ev.stopPropagation(); copyToClipboard(h.result, copyBtn); });
      li.appendChild(copyBtn);
      li.addEventListener('click', function () { reuseHistory(h.expr); });
      li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reuseHistory(h.expr); } });
      list.appendChild(li);
    });
  }
  function reuseHistory(expr) { var inp = $('calcInput'); if (!inp) return; inp.value = expr; inp.focus(); resetCalcResult(); updateCalcLive(); }
  function pushHistory(expr, result) { calcHistory.unshift({ expr: expr, result: result }); calcHistory = calcHistory.slice(0, CALC_HISTORY_MAX); renderHistory(); }
  function clearHistory() { calcHistory = []; renderHistory(); }

  /* Compute a calc result without touching the DOM. */
  function computeCalc(raw) {
    raw = (raw || '').trim(); if (!raw) return { ok: false, empty: true };
    var dateExpr = evaluateDateExpression(raw);
    if (dateExpr) { var p = dateExpr.parts; var out = formatSpreadsheet(p); return { ok: true, kind: 'date', value: out, copy: out, title: out + ' · ' + WEEKDAY_LONG[dayOfWeek(p.year, p.month, p.day)] }; }
    try { var value = evaluateMath(raw); var formatted = formatNumber(value); return { ok: true, kind: 'number', value: formatted, copy: formatted, numeric: value }; }
    catch (e) { return { ok: false }; }
  }

  function cancelResult(node) { cancelOdometer(node); if (node) { clearTimeout(node._pulseT); } clearTimeout(node && node._t); }
  function pulseResult(el) {
    // reduced-motion: simple color change instead of blink/roll
    el.classList.remove('calc-pulse', 'calc-changed'); void el.offsetWidth;
    el.classList.add(isReduced() ? 'calc-changed' : 'calc-pulse');
    clearTimeout(el._pulseT); el._pulseT = setTimeout(function () { el.classList.remove('calc-pulse', 'calc-changed'); }, 500);
  }
  function setCalcResult(text, title) {
    var resultEl = $('calcResult'); if (!resultEl) return;
    if (title) resultEl.title = title; else resultEl.removeAttribute('title');
    var prev = resultEl.dataset.value; cancelResult(resultEl); odometerRoll(resultEl, text); if (prev !== text) pulseResult(resultEl);
  }

  /* Reset result + clear last-good + cancel pending timers/animation. */
  var RESET_LABEL = '—';
  function resetCalcResult() {
    var resultEl = $('calcResult'); cancelAutoCopy(); cancelResult(resultEl); calcLastGood = ''; lastCopied = '';
    if (resultEl) { resultEl.dataset.value = RESET_LABEL; resultEl.setAttribute('aria-label', RESET_LABEL); resultEl.textContent = RESET_LABEL; resultEl.removeAttribute('title'); resultEl.classList.remove('calc-pulse', 'calc-changed', 'calc-muted'); }
  }

  /* LIVE update while typing/tapping. Exact echo; muted preview; never error; never stale. */
  function updateCalcLive() {
    var inp = $('calcInput'); var resultEl = $('calcResult'); var notice = $('calcNotice'); if (!inp || !resultEl) return;
    if (notice) { notice.hidden = true; notice.textContent = ''; }
    renderCalcMirror();
    var raw = inp.value;
    // EMPTY -> immediate reset, cancel pending animation/copy, no stale value
    if (!raw.trim()) { resetCalcResult(); return; }
    var res = computeCalc(raw);
    if (res.ok) {
      cancelResult(resultEl); odometerRoll(resultEl, res.value); resultEl.classList.remove('calc-muted');
      var prev = resultEl.dataset.prev; resultEl.dataset.prev = res.value; if (prev !== res.value) pulseResult(resultEl);
      calcLastGood = res.value;
      // AUTO-COPY when a real operation is present; debounced ~400ms; once per settled value
      if (hasOperator(raw)) scheduleAutoCopy(raw.trim(), res.copy);
      else cancelAutoCopy();
    } else {
      cancelAutoCopy(); // invalid/incomplete: no copy
      // muted last good for THIS expression; never error; never stale other expression
      resultEl.dataset.value = calcLastGood || RESET_LABEL; resultEl.setAttribute('aria-label', calcLastGood || RESET_LABEL); resultEl.textContent = calcLastGood || RESET_LABEL; resultEl.classList.add('calc-muted');
    }
  }

  /* COMPLETION: '=', Enter, or Calculate. Result + history once + AUTO-COPY. */
  function completeCalc() {
    var inp = $('calcInput'); var resultEl = $('calcResult'); var notice = $('calcNotice'); if (!inp || !resultEl) return;
    if (notice) { notice.hidden = true; notice.textContent = ''; }
    var raw = inp.value.trim(); if (!raw) { resetCalcResult(); return; }
    cancelAutoCopy();
    var res = computeCalc(raw);
    if (!res.ok) { showError(notice, 'That expression can’t be calculated. Use numbers, +, −, ×, ÷, %, parentheses, and unary minus.'); resultEl.classList.add('calc-muted'); return; }
    setCalcResult(res.value, res.title || null); resultEl.classList.remove('calc-muted'); calcLastGood = res.value;
    pushHistoryOnce(raw, res.copy); if (hasOperator(raw)) autoCopy(res.copy);
  }

  /* auto-copy plumbing */
  var autoCopyTimer = null, lastCopied = '', lastHistorySig = '';
  function cancelAutoCopy() { clearTimeout(autoCopyTimer); autoCopyTimer = null; }
  function hasOperator(expr) { var s = stripCurrencyAndCommas(expr); return /[+*/%]/.test(s) || /\d\s*-/.test(s) || /\)\s*-/.test(s) || /\d\s*-\s*[\d(.]/.test(s); }
  function scheduleAutoCopy(raw, copyVal) {
    copyVal = String(copyVal == null ? '' : copyVal);
    cancelAutoCopy();
    autoCopyTimer = setTimeout(function () {
      autoCopyTimer = null; var inp = $('calcInput'); if (!inp) return; var cur = inp.value.trim(); if (!cur) return;
      var res = computeCalc(cur); if (!res.ok) return; if (!hasOperator(cur)) return; // lone number -> not copied
      pushHistoryOnce(cur, res.copy); autoCopy(res.copy);
    }, 400);
  }
  function autoCopy(copyVal) {
    copyVal = String(copyVal == null ? '' : copyVal);
    if (!copyVal.trim() || copyVal === RESET_LABEL || copyVal === '—') return; // never copy empty/invalid
    if (copyVal === lastCopied) return; // skip if equals last copied
    lastCopied = copyVal; doCopy(copyVal);
  }
  async function doCopy(text) {
    var ok = false;
    try { ok = await copyToClipboard(text, $('calcCopy'), { badgeId: 'calcCopied', message: 'Copied', announce: 'Result copied', quietFail: true }); } catch (e) { ok = false; }
    if (!ok) { lastCopied = ''; showPressCopyHint(); } // both failed: subtle hint, no error toast every keystroke
  }
  function showPressCopyHint() { var h = $('calcCopyHint'); if (!h) return; h.hidden = false; clearTimeout(h._t); h._t = setTimeout(function () { h.hidden = true; }, 2500); }
  function pushHistoryOnce(raw, result) { raw = (raw || '').trim(); var sig = raw + '=' + result; if (calcHistory[0] && calcHistory[0].expr === raw && calcHistory[0].result === result) return; if (sig === lastHistorySig) return; lastHistorySig = sig; pushHistory(raw, result); }

  /* reset on clear/backspace/history */
  function calcInsert(str) { var inp = $('calcInput'); if (!inp) return; inp.value = inp.value + str; inp.focus(); updateCalcLive(); flashNewChar(); }
  function calcBackspace() { var inp = $('calcInput'); if (!inp) return; inp.value = inp.value.slice(0, -1); inp.focus(); updateCalcLive(); flashNewChar(); }
  function calcClear() { var inp = $('calcInput'); if (!inp) return; inp.value = ''; inp.focus(); resetCalcResult(); renderCalcMirror(); if ($('calcNotice')) $('calcNotice').hidden = true; }

  /* Back-compat alias used elsewhere. */
  function runCalc() { completeCalc(); }

  function autoCopyResult(text) {
    var text2 = String(text == null ? '' : text); if (text2.trim() === '') return; // never copy empty
    copyToClipboard(text2, $('calcCopy'), { badgeId: 'calcCopied', message: 'Copied', announce: 'Result copied', failMessage: 'Copy failed - use the Copy button' });
  }

  function calcInsert(str) { var inp = $('calcInput'); if (!inp) return; inp.value = inp.value + str; inp.focus(); updateCalcLive(); flashNewChar(); }
  function calcBackspace() { var inp = $('calcInput'); if (!inp) return; inp.value = inp.value.slice(0, -1); inp.focus(); updateCalcLive(); flashNewChar(); }
  function calcClear() { var inp = $('calcInput'); if (!inp) return; inp.value = ''; inp.focus(); var r = $('calcResult'); if (r) { r.textContent = '—'; r.classList.remove('calc-muted'); } renderCalcMirror(); if ($('calcNotice')) $('calcNotice').hidden = true; }

  /* ---- keypad key glow + physical keyboard mapping ---- */
  function flashKey(btn) { if (!btn) return; btn.classList.add('pressed', 'glow'); clearTimeout(btn._kt); btn._kt = setTimeout(function () { btn.classList.remove('pressed', 'glow'); }, 150); }
  function cssEscapeStr(s) { return String(s).replace(/["\\\]]/g, '\\$&'); }
  function flashKeyForPhysical(e) {
    var key = e.key; var sel = null;
    if (key.length === 1 && key >= '0' && key <= '9') sel = '[data-key="' + key + '"]';
    else if (key === '+' || key === '-' || key === '*' || key === '/' || key === '%' || key === '(' || key === ')' || key === '.') sel = '[data-key="' + cssEscapeStr(key) + '"]';
    else if (key === 'Backspace') sel = '[data-key="backspace"]';
    else if (key === 'Enter' || key === '=') sel = '[data-key="="]';
    else if (key === 'Escape') sel = '[data-key="clear"]';
    if (sel) { var btn = doc.querySelector('.numpad ' + sel); if (btn) flashKey(btn); }
  }

  /* ---- in-field newly-typed-character highlight (mirror overlay) ---- */
  function renderCalcMirror(hlPos) {
    var inp = $('calcInput'); var m = $('calcMirror'); if (!inp || !m) return;
    var v = inp.value;
    if (hlPos == null) { m.innerHTML = escapeHtml(v); return; }
    var before = escapeHtml(v.slice(0, hlPos)); var mid = escapeHtml(v.slice(hlPos, hlPos + 1)); var after = escapeHtml(v.slice(hlPos + 1));
    m.innerHTML = before + (mid ? '<mark class="new-char">' + mid + '</mark>' : '') + after;
  }
  var mirrorClearT = null;
  function flashNewChar() {
    var inp = $('calcInput'); if (!inp) return; var v = inp.value; var caret = inp.selectionStart == null ? v.length : inp.selectionStart; var pos = caret - 1; if (pos < 0) pos = v.length - 1;
    renderCalcMirror(pos); clearTimeout(mirrorClearT); mirrorClearT = setTimeout(function () { renderCalcMirror(); }, 400);
  }

  /* ============================================================ copy wiring ============================================================ */
  function initCopy() {
    doc.querySelectorAll('.copy[data-copy]').forEach(function (btn) { btn.addEventListener('click', function () { var src = $(btn.getAttribute('data-copy')); var text = src ? src.textContent : ''; if (!text || /Awaiting|appear here|YYYY-MM-DD/.test(text)) return; copyToClipboard(text, btn); }); });
    var copyTextBtn = $('copyText'); if (copyTextBtn) copyTextBtn.addEventListener('click', function () { var out = $('textOutput'); if (!out || out.classList.contains('placeholder')) return; copyToClipboard(outputText(out), copyTextBtn); });
    var bulkCopy = $('bulkCopy'); if (bulkCopy) bulkCopy.addEventListener('click', bulkCopyAll);
  }

  /* ============================================================ hero 3D ============================================================ */
  var MONTH_LONG3 = MONTH_LONG;
  function setCubeToday() { var t = todayParts(); var d = $('cubeDay'); var m = $('cubeMonth'); if (d) d.textContent = String(t.day); if (m) m.textContent = (MONTH_LONG3[t.month - 1] || '').slice(0, 3); }
  var THREE_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js';
  function initHeroScene() {
    setCubeToday(); var scene = $('heroScene'); if (!scene) return;
    if (isReduced()) { scene.classList.add('no-webgl'); return; }
    var lowEnd = (W.navigator.hardwareConcurrency && W.navigator.hardwareConcurrency <= 2) || (W.navigator.deviceMemory && W.navigator.deviceMemory <= 2) || W.innerWidth < 360;
    if (lowEnd) { scene.classList.add('no-webgl'); return; }
    try { var tc = doc.createElement('canvas'); var gl = tc.getContext('webgl') || tc.getContext('experimental-webgl'); if (!gl) { scene.classList.add('no-webgl'); return; } } catch (e) { scene.classList.add('no-webgl'); return; }
    var started = false;
    function load() { if (started) return; started = true; var s = doc.createElement('script'); s.src = THREE_SRC; s.async = true; s.onload = function () { try { if (W.THREE) { var hero = doc.createElement('script'); hero.src = 'hero3d.js'; hero.async = true; hero.onerror = function () { scene.classList.add('no-webgl'); }; doc.body.appendChild(hero); } else scene.classList.add('no-webgl'); } catch (e) { scene.classList.add('no-webgl'); } }; s.onerror = function () { scene.classList.add('no-webgl'); }; doc.body.appendChild(s); }
    if ('IntersectionObserver' in W) { var io = new IntersectionObserver(function (entries) { entries.forEach(function (e) { if (e.isIntersecting) { load(); io.disconnect(); } }); }, { rootMargin: '200px' }); io.observe(scene); } else load();
  }

  /* ============================================================ service worker ============================================================ */
  function registerSW() { if ('serviceWorker' in W.navigator && (W.location.protocol === 'https:' || W.location.hostname === 'localhost' || W.location.hostname === '127.0.0.1')) { W.addEventListener('load', function () { W.navigator.serviceWorker.register('sw.js').catch(function () {}); }); } }

  /* ============================================================ init ============================================================ */
  function init() {
    if (!doc) return;
    setTheme(loadStr('datewise.theme', 'system')); updateThemeLabel(getTheme());
    var themeBtn = $('themeToggle'); if (themeBtn) themeBtn.addEventListener('click', cycleTheme);
    try { W.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { if (getTheme() === 'system') applyTheme('system'); }); } catch (e) {}

    initTabs();

    var convertButton = $('convertButton'); if (convertButton) convertButton.addEventListener('click', runConvert);
    var dateInput = $('dateInput');
    if (dateInput) { dateInput.addEventListener('input', scheduleConvert); dateInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); runConvert(); } }); }
    ['dateOrder', 'dateFormat', 'timezone', 'customPattern'].forEach(function (id) { var n = $(id); if (n) n.addEventListener('change', runConvert); });
    var customField = $('customPatternField'); var formatSel = $('dateFormat'); if (formatSel && customField) formatSel.addEventListener('change', function () { customField.hidden = formatSel.value !== 'custom'; });
    ['isoSeconds', 'isoOffset'].forEach(function (id) { var n = $(id); if (n) n.addEventListener('change', runConvert); });
    var customPattern = $('customPattern'); if (customPattern) customPattern.addEventListener('input', scheduleConvert);
    doc.querySelectorAll('.example').forEach(function (btn) { btn.addEventListener('click', function () { var inp = $('dateInput'); if (inp) inp.value = btn.getAttribute('data-example') || ''; runConvert(); }); });

    ['arithDate', 'arithAmount', 'arithUnit', 'arithDirection', 'arithWorking'].forEach(function (id) { var n = $(id); if (n) { n.addEventListener('input', runArithmetic); n.addEventListener('change', runArithmetic); } });
    var arithDate = $('arithDate'); if (arithDate && !arithDate.value) arithDate.value = formatSpreadsheet(todayParts());

    var bulkConvert = $('bulkConvert'); if (bulkConvert) bulkConvert.addEventListener('click', runBulk);
    var bulkCsv = $('bulkCsv'); if (bulkCsv) bulkCsv.addEventListener('click', bulkCSV);

    initCopy();

    var differenceButton = $('differenceButton'); if (differenceButton) differenceButton.addEventListener('click', runCompare);
    var swap = $('swapDates'); if (swap) swap.addEventListener('click', compareSwap);
    doc.querySelectorAll('[data-preset]').forEach(function (btn) { btn.addEventListener('click', function () { applyPreset(btn.getAttribute('data-preset')); }); });
    ['startDate', 'endDate'].forEach(function (id) { var n = $(id); if (n) n.addEventListener('change', runCompare); });
    var s = $('startDate'), e = $('endDate');
    if (s && !s.value) s.value = formatSpreadsheet(todayParts());
    if (e && !e.value) e.value = formatSpreadsheet(addDays(todayParts(), 30));

    var textInput = $('textInput');
    if (textInput) {
      lastSnapshot = textInput.value; undoStack.push('');
      textInput.addEventListener('input', function () { updateCounts(); snapshotUndo(); reapplyActive(); });
      textInput.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undoText(); } if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); redoText(); } });
    }
    doc.querySelectorAll('[data-case]').forEach(function (btn) { btn.addEventListener('click', function () { applyTransform(btn.getAttribute('data-case'), { immediate: true }); }); btn.setAttribute('aria-pressed', 'false'); });
    var undoBtn = $('undoText'); if (undoBtn) undoBtn.addEventListener('click', undoText);
    var redoBtn = $('redoText'); if (redoBtn) redoBtn.addEventListener('click', redoText);
    var clearText = $('clearText');
    if (clearText) clearText.addEventListener('click', function () { var inp = $('textInput'); var out = $('textOutput'); if (inp) { undoStack.push(inp.value); inp.value = ''; } if (out) { out.textContent = 'Your transformed text will appear here.'; out.classList.add('placeholder'); delete out.dataset.raw; } lastSnapshot = ''; lastTextCopied = ''; updateCounts(); });
    var findReplaceBtn = $('findReplaceBtn'); if (findReplaceBtn) findReplaceBtn.addEventListener('click', function () { findReplace(false); });
    var findReplaceAllBtn = $('findReplaceAllBtn'); if (findReplaceAllBtn) findReplaceAllBtn.addEventListener('click', function () { findReplace(true); });

    var calculateButton = $('calculateButton'); if (calculateButton) calculateButton.addEventListener('click', completeCalc);
    doc.querySelectorAll('[data-operator]').forEach(function (btn) { btn.addEventListener('click', function () { calcInsert(btn.getAttribute('data-operator')); flashKey(btn); }); });
    doc.querySelectorAll('.key').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var k = btn.getAttribute('data-key'); flashKey(btn);
        if (k === '=') return completeCalc(); if (k === 'backspace') return calcBackspace(); if (k === 'clear') return calcClear();
        if (k === '*') return calcInsert(' * '); if (k === '/') return calcInsert(' / '); if (k === '+') return calcInsert(' + '); if (k === '-') return calcInsert(' - ');
        return calcInsert(k);
      });
    });
    var calcInput = $('calcInput');
    if (calcInput) {
      // LIVE result as you type
      calcInput.addEventListener('input', function () { updateCalcLive(); flashNewChar(); });
      // physical keyboard support + key glow + '=' / Enter completion
      calcInput.addEventListener('keydown', function (e) {
        flashKeyForPhysical(e);
        if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); completeCalc(); }
        else if (e.key === 'Escape') { e.preventDefault(); calcClear(); }
      });
    }
    var calcCopy = $('calcCopy'); if (calcCopy) calcCopy.addEventListener('click', function () { var r = $('calcResult'); var t = r ? (r.dataset.value || r.textContent) : ''; copyToClipboard(t, calcCopy, { badgeId: 'calcCopied', message: 'Copied', announce: 'Result copied' }); });
    var clearHistoryBtn = $('clearHistory'); if (clearHistoryBtn) clearHistoryBtn.addEventListener('click', clearHistory);
    var historyToggle = $('historyToggle'); var historyDrawer = $('historyDrawer');
    if (historyToggle && historyDrawer) historyToggle.addEventListener('click', function () { var open = historyToggle.getAttribute('aria-expanded') === 'true'; historyToggle.setAttribute('aria-expanded', open ? 'false' : 'true'); historyDrawer.hidden = open; });

    renderHistory();

    initTilt(); initParallax(); initHeroScene(); registerSW();

    if (dateInput && dateInput.value) runConvert();
    runCompare(); updateCounts(); runArithmetic();
  }

  /* expose pure logic for tests */
  W.Datewise = {
    parseDate: parseDate, parseCustomPattern: parseCustomPattern, isLeapYear: isLeapYear, daysInMonth: daysInMonth,
    calendarBreakdown: calendarBreakdown, monthsBetween: monthsBetween, daysBetween: daysBetween, businessDaysBetween: businessDaysBetween,
    dayOfWeek: dayOfWeek, dayOfYear: dayOfYear, isoWeek: isoWeek, addDays: addDays, addWeeks: addWeeks, addMonths: addMonths, addYears: addYears,
    addWorkingDays: addWorkingDays, applyArithmetic: applyArithmetic, formatISO: formatISO, formatFriendly: formatFriendly, formatSpreadsheet: formatSpreadsheet,
    toZonedParts: toZonedParts, toAbsoluteMs: toAbsoluteMs, tzOffsetMin: tzOffsetMin, detectAmbiguous: detectAmbiguous, expandYear: expandYear, utcMs: utcMs, partsFromUtc: partsFromUtc,
    evaluateMath: evaluateMath, safeEvaluate: evaluateMath, evaluateDateExpression: evaluateDateExpression, stripCurrencyAndCommas: stripCurrencyAndCommas, formatNumber: formatNumber,
    transformText: transformText, toCamelCase: toCamelCase, toSnakeCase: toSnakeCase, toKebabCase: toKebabCase, slugify: slugify, trimSpaces: trimSpaces,
    removeDuplicateLines: removeDuplicateLines, sortLines: sortLines, sentenceCase: sentenceCase, capitalCase: capitalCase, titleCase: titleCase, alternateCase: alternateCase,
    makeTimestamp: makeTimestamp, makeInstant: makeInstant, MONTHS: MONTHS, WEEKDAY_LONG: WEEKDAY_LONG, MONTH_LONG: MONTH_LONG, store: store, load: load, loadStr: loadStr
  };

  if (doc) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init(); }
})();
