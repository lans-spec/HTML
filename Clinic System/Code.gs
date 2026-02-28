// ============================================================
//  Code.gs  —  Clinic System (Firebase Edition)
//  Google Apps Script backend — API only, no HTML serving
// ============================================================
//
//  DEPLOY AS WEB APP:
//    Execute as: Me
//    Who has access: Anyone
//    → Copy the deployment URL → paste into js/config.js on Firebase
//
//  SHEET TABS REQUIRED:
//    clinicvisits   — visitid | studentid | studentname | grade | section | visitdate | visittime | patientstatus
//    patientrecord  — visitid | studentid | studentname | grade | section | visitdate | weight | height | bmi | patientstatus | symptoms | remarks
//    students       — studentid | studentname | studentgender | grade | section | weight | height | bmi | qrdata
//    studentinfo    — studentid | studentname | gender | grade | section | dateofbirth | age | address | guardianname | contactnumber
// ============================================================

var SHEET_ID          = "1VBbXMTqts6uVGRlYyn0fZMq5rveD07AmRpKwRxQC7lU";
var VISITS_SHEET      = "clinicvisits";
var RECORD_SHEET      = "patientrecord";
var STUDENTS_SHEET    = "students";
var STUDENTINFO_SHEET = "studentinfo";

var VISIT_HEADERS = [
  "visitid","studentid","studentname","grade","section",
  "visitdate","visittime","patientstatus"
];
var RECORD_HEADERS = [
  "visitid","studentid","studentname","grade","section",
  "visitdate","weight","height","bmi","patientstatus","symptoms","remarks"
];

// ── CORS helper ───────────────────────────────────────────────
function corsOutput(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// ── doGet: handle preflight + simple GET pings ────────────────
function doGet(e) {
  return corsOutput({ ok: true, message: "Clinic System API is running." });
}

// ── doPost: main API router ───────────────────────────────────
function doPost(e) {
  try {
    var body   = JSON.parse(e.postData.contents);
    var action = body.action || "";
    var data   = body.data   || {};
    var result;

    switch (action) {
      case "logVisitFromQR":     result = logVisitFromQR(data.qrData);          break;
      case "getAllVisits":        result = getAllVisits();                         break;
      case "updateVisitStatus":  result = updateVisitStatus(data);               break;
      case "getPatientRecord":   result = getPatientRecord(data);                break;
      case "savePatientRecord":  result = savePatientRecord(data);               break;
      case "getAllPatientRecords":result = getAllPatientRecords();                 break;
      case "getAllStudents":      result = getAllStudents();                       break;
      case "addStudent":         result = addStudent(data);                      break;
      case "deleteStudent":      result = deleteStudent(data.id);                break;
      case "getAllStudentInfo":   result = getAllStudentInfo();                   break;
      case "addStudentInfo":     result = addStudentInfo(data);                  break;
      case "updateStudentInfo":  result = updateStudentInfo(data);               break;
      case "deleteStudentInfo":  result = deleteStudentInfo(data.id);            break;
      case "importStudentsBatch":result = importStudentsBatch(data.rows);        break;
      default:
        result = { success: false, error: "Unknown action: " + action };
    }

    return corsOutput(result);
  } catch (err) {
    return corsOutput({ success: false, error: err.message });
  }
}

// ── Helpers ───────────────────────────────────────────────────
function getSheet(name) {
  var ss    = SpreadsheetApp.openById(SHEET_ID);
  var sheet = ss.getSheetByName(name);
  if (!sheet) throw new Error('Sheet "' + name + '" not found.');
  return sheet;
}

function sheetToObjects(sheet) {
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  var headers = data[0].map(function(h) { return String(h).trim().toLowerCase(); });
  var tz = Session.getScriptTimeZone();
  return data.slice(1).map(function(row) {
    var obj = {};
    headers.forEach(function(h, i) {
      var v = row[i];
      if (v === null || v === undefined || v === "") { obj[h] = ""; }
      else if (v instanceof Date) { obj[h] = Utilities.formatDate(v, tz, "yyyy-MM-dd"); }
      else { obj[h] = String(v).trim(); }
    });
    return obj;
  });
}

function ensureHeaders(sheet, headers) {
  if (sheet.getLastRow() === 0) sheet.appendRow(headers);
}

function calcBmi(weight, height) {
  var w = parseFloat(weight), h = parseFloat(height) / 100;
  if (!w || !h || h <= 0) return "";
  return (w / (h * h)).toFixed(2);
}

function makeVisitId(studentid, date, time) {
  var ts = date.replace(/-/g, "") + "-" + time.replace(/[^0-9]/g, "");
  return "V-" + ts + "-" + String(studentid).trim();
}

function appendRowByHeaders(sheet, defaultHeaders, dataObj) {
  ensureHeaders(sheet, defaultHeaders);
  var lastCol = sheet.getLastColumn();
  var actualHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0]
    .map(function(h) { return String(h).trim().toLowerCase(); });
  var row = [];
  for (var i = 0; i < actualHeaders.length; i++) {
    var key = actualHeaders[i];
    row.push(dataObj.hasOwnProperty(key) ? dataObj[key] : "");
  }
  sheet.appendRow(row);
}

// ── Log visit from QR scan ────────────────────────────────────
function logVisitFromQR(qrData) {
  try {
    var s   = JSON.parse(qrData);
    var tz  = Session.getScriptTimeZone();
    var now = new Date();
    var date = Utilities.formatDate(now, tz, "yyyy-MM-dd");
    var time = Utilities.formatDate(now, tz, "hh:mm a");
    var vid  = makeVisitId(s.id || "", date, time);

    var visitSheet = getSheet(VISITS_SHEET);
    appendRowByHeaders(visitSheet, VISIT_HEADERS, {
      visitid: vid, studentid: s.id||"", studentname: s.name||"",
      grade: s.grade||"", section: s.section||"",
      visitdate: date, visittime: time, patientstatus: "Pending"
    });

    var weight = String(s.weight||"").trim();
    var height = String(s.height||"").trim();
    var bmi    = String(s.bmi||"").trim();
    if (!bmi && weight && height) bmi = calcBmi(weight, height);

    var recSheet = getSheet(RECORD_SHEET);
    appendRowByHeaders(recSheet, RECORD_HEADERS, {
      visitid: vid, studentid: s.id||"", studentname: s.name||"",
      grade: s.grade||"", section: s.section||"", visitdate: date,
      weight: weight, height: height, bmi: bmi,
      patientstatus: "Pending", symptoms: "", remarks: ""
    });

    return { success: true, student: s, date: date, time: time, visitid: vid, weight: weight, height: height, bmi: bmi };
  } catch (e) {
    return { success: false, error: "Invalid QR data: " + e.message };
  }
}

// ── Get all visits ────────────────────────────────────────────
function getAllVisits() {
  try {
    var sheet = getSheet(VISITS_SHEET);
    ensureHeaders(sheet, VISIT_HEADERS);
    return sheetToObjects(sheet);
  } catch (e) { return []; }
}

// ── Update visit status ───────────────────────────────────────
function updateVisitStatus(d) {
  try {
    var sheet   = getSheet(VISITS_SHEET);
    var rows    = sheet.getDataRange().getValues();
    var headers = rows[0].map(function(h) { return String(h).trim().toLowerCase(); });
    var col     = {}; headers.forEach(function(h, i) { col[h] = i; });
    var tz      = Session.getScriptTimeZone();

    for (var i = 1; i < rows.length; i++) {
      var rowVid  = String(rows[i][col["visitid"]||0]).trim();
      var rowSid  = String(rows[i][col["studentid"]||1]).trim();
      var rawDate = rows[i][col["visitdate"]||5];
      var rowDate = (rawDate instanceof Date)
        ? Utilities.formatDate(rawDate, tz, "yyyy-MM-dd") : String(rawDate).trim();

      var matched = (d.visitid && rowVid === String(d.visitid).trim()) ||
                    (!d.visitid && rowSid === String(d.studentid).trim() && rowDate === String(d.visitdate).trim());
      if (matched) {
        sheet.getRange(i+1, (col["patientstatus"]||7)+1).setValue(d.status||"Pending");
        return { success: true };
      }
    }
    return { success: false, error: "Visit not found." };
  } catch (e) { return { success: false, error: e.message }; }
}

// ── Get single patient record ─────────────────────────────────
function getPatientRecord(d) {
  try {
    var sheet   = getSheet(RECORD_SHEET);
    ensureHeaders(sheet, RECORD_HEADERS);
    var rows    = sheet.getDataRange().getValues();
    if (rows.length <= 1) return { found: false };
    var headers = rows[0].map(function(h) { return String(h).trim().toLowerCase(); });
    var col     = {}; headers.forEach(function(h, i) { col[h] = i; });
    var tz      = Session.getScriptTimeZone();

    for (var i = 1; i < rows.length; i++) {
      var rowVid  = String(rows[i][col["visitid"]||0]).trim();
      var rowSid  = String(rows[i][col["studentid"]||1]).trim();
      var rawDate = rows[i][col["visitdate"]||5];
      var rowDate = (rawDate instanceof Date)
        ? Utilities.formatDate(rawDate, tz, "yyyy-MM-dd") : String(rawDate).trim();

      var matched = (d.visitid && rowVid === String(d.visitid).trim()) ||
                    (!d.visitid && rowSid === String(d.studentid).trim() && rowDate === String(d.visitdate).trim());
      if (matched) {
        var rec = { found: true };
        headers.forEach(function(h, ci) {
          var v = rows[i][ci];
          rec[h] = (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : String(v===null||v===undefined?"":v);
        });
        return rec;
      }
    }
    return { found: false };
  } catch (e) { return { found: false }; }
}

// ── Save / upsert patient record ──────────────────────────────
function savePatientRecord(d) {
  try {
    var sheet   = getSheet(RECORD_SHEET);
    ensureHeaders(sheet, RECORD_HEADERS);
    var rows    = sheet.getDataRange().getValues();
    var headers = rows[0].map(function(h) { return String(h).trim().toLowerCase(); });
    var col     = {}; headers.forEach(function(h, i) { col[h] = i; });
    var bmi     = calcBmi(d.weight, d.height);
    var tz      = Session.getScriptTimeZone();

    for (var i = 1; i < rows.length; i++) {
      var rowVid  = String(rows[i][col["visitid"]||0]).trim();
      var rowSid  = String(rows[i][col["studentid"]||1]).trim();
      var rawDate = rows[i][col["visitdate"]||5];
      var rowDate = (rawDate instanceof Date)
        ? Utilities.formatDate(rawDate, tz, "yyyy-MM-dd") : String(rawDate).trim();

      var matched = (d.visitid && rowVid === String(d.visitid||"").trim()) ||
                    (!d.visitid && rowSid === String(d.studentid||"").trim() && rowDate === String(d.visitdate||"").trim());
      if (matched) {
        var r = i + 1;
        var existW = String(rows[i][col["weight"]||6]||"").trim();
        var existH = String(rows[i][col["height"]||7]||"").trim();
        var fw = String(d.weight||"").trim() || existW;
        var fh = String(d.height||"").trim() || existH;
        var fb = calcBmi(fw, fh) || String(rows[i][col["bmi"]||8]||"").trim();
        sheet.getRange(r, (col["weight"]       ||6 )+1).setValue(fw);
        sheet.getRange(r, (col["height"]       ||7 )+1).setValue(fh);
        sheet.getRange(r, (col["bmi"]          ||8 )+1).setValue(fb);
        sheet.getRange(r, (col["patientstatus"]||9 )+1).setValue(d.patientstatus||"Pending");
        sheet.getRange(r, (col["symptoms"]     ||10)+1).setValue(d.symptoms||"");
        sheet.getRange(r, (col["remarks"]      ||11)+1).setValue(d.remarks||"");
        _syncVisitStatus(d.visitid, d.studentid, d.visitdate, d.patientstatus||"Pending");
        return { success: true };
      }
    }

    appendRowByHeaders(sheet, RECORD_HEADERS, {
      visitid: d.visitid||"", studentid: d.studentid||"", studentname: d.studentname||"",
      grade: d.grade||"", section: d.section||"", visitdate: d.visitdate||"",
      weight: d.weight||"", height: d.height||"", bmi: bmi,
      patientstatus: d.patientstatus||"Pending", symptoms: d.symptoms||"", remarks: d.remarks||""
    });
    _syncVisitStatus(d.visitid, d.studentid, d.visitdate, d.patientstatus||"Pending");
    return { success: true };
  } catch (e) { return { success: false, error: e.message }; }
}

function _syncVisitStatus(visitid, studentid, visitdate, status) {
  try { updateVisitStatus({ visitid: visitid, studentid: studentid, visitdate: visitdate, status: status }); }
  catch (e) { Logger.log("_syncVisitStatus error: " + e.message); }
}

// ── All patient records ───────────────────────────────────────
function getAllPatientRecords() {
  try {
    var sheet = getSheet(RECORD_SHEET);
    ensureHeaders(sheet, RECORD_HEADERS);
    return sheetToObjects(sheet);
  } catch (e) { return []; }
}

// ── Students ──────────────────────────────────────────────────
var STUDENT_HEADERS = ["studentid","studentname","studentgender","grade","section","weight","height","bmi","qrdata"];

function getAllStudents() {
  try {
    var sheet = getSheet(STUDENTS_SHEET);
    ensureHeaders(sheet, STUDENT_HEADERS);
    return sheetToObjects(sheet);
  } catch (e) { return []; }
}

function addStudent(d) {
  try {
    var sheet = getSheet(STUDENTS_SHEET);
    ensureHeaders(sheet, STUDENT_HEADERS);
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === String(d.studentid).trim())
        return { success: false, error: "Student ID already registered." };
    }
    var b  = calcBmi(d.weight, d.height);
    var qr = JSON.stringify({ id: d.studentid, name: d.studentname, gender: d.studentgender,
      grade: d.grade||"", section: d.section||"", weight: d.weight||"", height: d.height||"", bmi: b });
    sheet.appendRow([d.studentid, d.studentname, d.studentgender,
      d.grade||"", d.section||"", d.weight||"", d.height||"", b, qr]);
    return { success: true, qrdata: qr, bmi: b };
  } catch (e) { return { success: false, error: e.message }; }
}

function deleteStudent(id) {
  try {
    var sheet = getSheet(STUDENTS_SHEET);
    var rows  = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === String(id).trim()) {
        sheet.deleteRow(i + 1); return { success: true };
      }
    }
    return { success: false, error: "Student not found." };
  } catch (e) { return { success: false, error: e.message }; }
}

// ── Student Info ──────────────────────────────────────────────
var STUDENTINFO_HEADERS = [
  "studentid","studentname","gender","grade","section",
  "dateofbirth","age","address","guardianname","contactnumber"
];

function getAllStudentInfo() {
  try {
    var sheet = getSheet(STUDENTINFO_SHEET);
    ensureHeaders(sheet, STUDENTINFO_HEADERS);
    return sheetToObjects(sheet);
  } catch (e) { return []; }
}

function addStudentInfo(d) {
  try {
    var sheet = getSheet(STUDENTINFO_SHEET);
    ensureHeaders(sheet, STUDENTINFO_HEADERS);
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === String(d.studentid).trim())
        return { success: false, error: "Student ID already exists." };
    }
    sheet.appendRow([d.studentid||"", d.studentname||"", d.gender||"", d.grade||"",
      d.section||"", d.dateofbirth||"", d.age||"", d.address||"", d.guardianname||"", d.contactnumber||""]);
    return { success: true };
  } catch (e) { return { success: false, error: e.message }; }
}

function updateStudentInfo(d) {
  try {
    var sheet = getSheet(STUDENTINFO_SHEET);
    var rows  = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === String(d.editId).trim()) {
        sheet.getRange(i+1, 1, 1, 10).setValues([[
          d.studentid||"", d.studentname||"", d.gender||"", d.grade||"", d.section||"",
          d.dateofbirth||"", d.age||"", d.address||"", d.guardianname||"", d.contactnumber||""
        ]]);
        return { success: true };
      }
    }
    return { success: false, error: "Student not found." };
  } catch (e) { return { success: false, error: e.message }; }
}

function deleteStudentInfo(id) {
  try {
    var sheet = getSheet(STUDENTINFO_SHEET);
    var rows  = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === String(id).trim()) {
        sheet.deleteRow(i + 1); return { success: true };
      }
    }
    return { success: false, error: "Student not found." };
  } catch (e) { return { success: false, error: e.message }; }
}

function importStudentsBatch(rows) {
  try {
    var sheet    = getSheet(STUDENTINFO_SHEET);
    ensureHeaders(sheet, STUDENTINFO_HEADERS);
    var existing = sheet.getDataRange().getValues();
    var existingIds = {};
    for (var i = 1; i < existing.length; i++) existingIds[String(existing[i][0]).trim()] = true;
    var skipped = 0, toAppend = [];
    rows.forEach(function(d) {
      var sid = String(d.studentid||"").trim();
      if (!sid || existingIds[sid]) { skipped++; return; }
      toAppend.push([sid, String(d.studentname||"").trim(), String(d.gender||"").trim(),
        String(d.grade||"").trim(), String(d.section||"").trim(), String(d.dateofbirth||"").trim(),
        String(d.age||"").trim(), String(d.address||"").trim(), String(d.guardianname||"").trim(),
        String(d.contactnumber||"").trim()]);
      existingIds[sid] = true;
    });
    if (toAppend.length > 0)
      sheet.getRange(sheet.getLastRow()+1, 1, toAppend.length, STUDENTINFO_HEADERS.length).setValues(toAppend);
    return { success: true, imported: toAppend.length, skipped: skipped };
  } catch (e) { return { success: false, error: e.message, skipped: 0 }; }
}

// ── Health check ──────────────────────────────────────────────
function healthCheck() {
  Logger.log("=== CLINIC IQ HEALTH CHECK ===");
  try {
    var ss = SpreadsheetApp.openById(SHEET_ID);
    Logger.log("Spreadsheet: " + ss.getName());
    Logger.log("All tabs: " + ss.getSheets().map(function(s){ return s.getName(); }).join(", "));
    ["clinicvisits","patientrecord","students","studentinfo"].forEach(function(name) {
      var sh = ss.getSheetByName(name);
      if (!sh) {
        Logger.log("MISSING tab: " + name + " -- create it!");
      } else {
        Logger.log("OK tab: " + name + " -- " + sh.getLastRow() + " rows");
        if (sh.getLastRow() > 0) {
          Logger.log("  headers: " + JSON.stringify(sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0]));
        }
      }
    });
    Logger.log("getAllVisits: " + getAllVisits().length + " records");
    Logger.log("getAllPatientRecords: " + getAllPatientRecords().length + " records");
    Logger.log("=== DONE ===");
  } catch(e) {
    Logger.log("ERROR: " + e.message);
  }
}
