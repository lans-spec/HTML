// ============================================================
//  js/api.js  —  Clinic System Firebase Edition
//  Central API client — replaces google.script.run
//
//  HOW TO USE:
//    api('logVisitFromQR', { qrData: '...' }).then(res => ...)
//
//  SETUP:
//    1. Deploy Code.gs as a Web App
//    2. Replace the URL below with your deployment URL
// ============================================================

// ✅ REPLACE THIS WITH YOUR APPS SCRIPT DEPLOYMENT URL
var APPS_SCRIPT_URL = 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec';

function api(action, data) {
  return fetch(APPS_SCRIPT_URL, {
    method:  'POST',
    // Apps Script doPost requires text/plain to avoid CORS preflight
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body:    JSON.stringify({ action: action, data: data || {} })
  })
  .then(function(r) { return r.json(); })
  .catch(function(e) { return { success: false, error: e.message }; });
}