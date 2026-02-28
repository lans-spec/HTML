# Clinic System — Firebase Edition

## What changed from Apps Script version
- Camera works **natively in a modal** (no popup workaround needed)
- All pages are standalone HTML files (no `doGet` routing)
- `google.script.run` replaced with `fetch()` calls via `js/api.js`
- `Code.gs` now has `doPost()` as the main API handler

---

## Deployment — 2 steps

### Step 1: Deploy Code.gs as a Web App
1. Open Google Apps Script (script.google.com)
2. Replace the existing `Code.gs` with the new one
3. Click **Deploy → New deployment**
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Copy the deployment URL (looks like `https://script.google.com/macros/s/AKfycb.../exec`)

### Step 2: Deploy to Firebase
1. Install Firebase CLI: `npm install -g firebase-tools`
2. Login: `firebase login`
3. In the project folder run: `firebase init hosting`
   - Select "Use an existing project" or create a new one
   - Public directory: `.` (current folder)
   - Single-page app rewrite: **No**
4. Open `js/api.js` and replace the placeholder URL:
   ```js
   var APPS_SCRIPT_URL = 'PASTE_YOUR_DEPLOYMENT_URL_HERE';
   ```
5. Deploy: `firebase deploy --only hosting`
6. Your app is live at `https://your-project.web.app`

---

## File structure
```
/
├── index.html        — Clinic Visit Log (with inline live camera scanner)
├── students.html     — Student Information (import/add/edit)
├── qr.html           — QR Code Generator & Student Registry
├── firebase.json     — Firebase hosting config
└── js/
    └── api.js        — Central API client (edit APPS_SCRIPT_URL here)
```

`Code.gs` goes into Google Apps Script only — it is NOT deployed to Firebase.

---

## Sheets required (exact tab names)
| Tab | Columns |
|-----|---------|
| `clinicvisits` | visitid, studentid, studentname, grade, section, visitdate, visittime, patientstatus |
| `patientrecord` | visitid, studentid, studentname, grade, section, visitdate, weight, height, bmi, patientstatus, symptoms, remarks |
| `students` | studentid, studentname, studentgender, grade, section, weight, height, bmi, qrdata |
| `studentinfo` | studentid, studentname, gender, grade, section, dateofbirth, age, address, guardianname, contactnumber |

Headers are auto-created on first use.
