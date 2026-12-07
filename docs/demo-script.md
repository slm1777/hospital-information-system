# Ten-minute demo script

One new patient, Nour Farid, goes from the front desk to discharge. Each step names who is signed in. The password for every account is `Password123!`.

Say one sentence at each step, then click. The seeded clinic is already on the screens you only point at, so you do not have to create payroll, stock alerts, or the gastroenteritis outbreak during the talk.

## Before you start

1. Stop the app if it is running, then load a clean clinic:

```powershell
npm run db:reset-demo
npm run dev
```

2. Open the app. If port 3000 is already taken, start with `npm run dev -- -p 3001` and set `NEXTAUTH_URL` in `.env` to that same origin.
3. The attending doctor’s clinic ends at 13:00. If you are presenting later than that, sign in as `receptionist@hospital.test`, open Appointments, then Schedules, and extend today’s Emergency Medicine hours so a slot still exists. Sign out.
4. Have a small PNG ready to upload as the chest image. Any picture is enough. White blood cells do not use a reagent, so the laboratory save will succeed. Amoxicillin is already in the pharmacy store.
5. Ten sign-in attempts in one minute from your browser are refused. The steps below are spread across the ten minutes. If you rehearse immediately before the talk, wait a minute before the first live sign-in.

Patient to type when asked:

| Field | Value |
| --- | --- |
| National ID | `30000000000991` |
| Full name | Nour Farid |
| Date of birth | 1994-03-15 |
| Sex | Female |
| Phone | `01000000991` |
| Governorate | Cairo |
| City | Nasr City |

## 0:00 — Register

**Front Desk Receptionist** (`receptionist@hospital.test`)

Patients, New patient. Enter the fields above. Register patient. The profile opens with the next medical record number.

Say: “The master patient index assigns the number. The national identifier is stored, and the audit row keeps the number, not the identifier.”

## 0:45 — Book and check in

Still the receptionist.

Appointments, Book. Emergency Medicine, Attending Doctor, the first open slot, search `Nour Farid`, then Book appointment. On Today, Check in. The status becomes Checked-in.

Say: “The slot is held until the visit is completed, cancelled, or missed. Check-in is what allows the consultation to start.”

Sign out.

## 1:30 — Consult, chart, and orders

**Attending Doctor** (`doctor@hospital.test`)

Appointments, My patients today, Start consultation.

On the encounter, set Chief complaint to `Cough and fever for two days.` and choose Save clinical note.

Search ICD-10 codes for `pneumonia`, then Add beside `J18.9` Pneumonia, unspecified organism. The pneumonia guideline card appears on the encounter. This code is also notifiable, which the map will show later.

Open Patients, search Nour Farid, and open the EMR tab. Add allergy: Allergen `penicillin`, Type Drug, Reaction `Rash`, Severity Severe. Then return to the encounter from Appointments, My patients today.

Order lab test: White blood cells. Order radiology exam: the X-ray named Chest. Leave the antibiotic for the inpatient encounter, so the nurse later has doses to record.

Before you sign out, open My patients today and choose Mark completed. That posts the consultation fee onto the visit invoice.

Say: “The chart is the EMR for this hospital. The allergy is now on the person, so the pharmacy check will see it on the later order. Pneumonia writes a public-health case because the code is on the notifiable list.”

Sign out.

## 3:00 — Laboratory

**Laboratory Technologist** (`lab@hospital.test`)

Laboratory. Open Nour Farid. Collect specimen. Back to the order. Value `20`, Save result. The flag is critical high for an adult range of 4–11. The page waits for a pathologist.

Say: “The technician collects the specimen and enters the number. The flag uses sex and age. Verification has to be someone else.”

Sign out.

**Pathologist** (`pathologist@hospital.test`)

Laboratory. Open the same order. Verify and release. The order is completed.

Say: “Release is what puts the result on the chart and, because it is critical, notifies the ordering doctor.”

Sign out.

## 4:15 — Radiology and PACS

**Staff Radiologist** (`radiologist@hospital.test`)

Radiology. Open Nour Farid’s chest order. Choose an X-ray room and a time, then Book the exam. Mark arrived, then Mark scanned. View images, choose the PNG, and Store images. Return to the study. Save draft, then Sign report.

Say: “The status board is the RIS. The file we just stored is the course PACS: a local image, checked and viewed here, not a DICOM network node. Signing delivers the report and alerts the doctor. Email report would only write an audit row.”

Sign out.

## 5:30 — Admit

**Ward Nurse** (`nurse@hospital.test`)

Admissions, Admit. Search Nour Farid, choose Attending Doctor, diagnosis `Community-acquired pneumonia`, and an available bed. Admit patient.

Say: “Admission opens a second encounter, the inpatient one, and occupies the bed. The outpatient chart stays as the clinic visit.”

Leave this session signed in. You will come back for the dose and the discharge.

## 6:00 — Inpatient order and decision support

Sign out. **Attending Doctor** (`doctor@hospital.test`)

Open Nour Farid from Patients. On the Admissions tab, open the stay, then Open inpatient encounter. Order medication: Amoxicillin, dose `500 mg`, by mouth, and any listed frequency. The penicillin allergy dialog opens. Under Reason for overriding this alert, type `No alternative on the ward right now`, then Override and place the order.

CDSS in the sidebar lists the same rules. If you have ten seconds, say that drug interaction, dose range, early warning, vaccines, and follow-up labs are the other rules, already visible on the seeded records `MRN-000001` through `MRN-000008` and `MRN-000022`.

Say: “The order is refused until the reason is stored. Pharmacy will run the same check again.”

Sign out.

## 7:00 — Pharmacy

**Staff Pharmacist** (`pharmacist@hospital.test`)

Pharmacy. Open the amoxicillin order. The same allergy is on the verify form. Reason for overriding this alert: `Ward stock is the only supply.` Verify order. Quantity `10`, then Dispense.

Say: “Dispensing takes the oldest usable batch in the pharmacy, posts the charge, and creates today’s administration times because this order is inpatient.”

Sign out.

## 7:40 — Give a dose, transfer, discharge

**Ward Nurse** (`nurse@hospital.test`)

From the admission, Medication record. Record dose for the due row and set the time to now.

Back on the admission, Transfer to the other free bed. The bed history keeps both stays.

Discharge diagnosis `Improving pneumonia`, treatment `Antibiotics and observation`, discharge medications `Finish the oral course`, follow-up `Clinic in one week`. Discharge. The status becomes Discharged and the bed goes to cleaning.

Say: “A stay with a dispensed medicine cannot close until a dose is recorded. Transfer keeps the bed history. Discharge posts the bed-days and warns if a balance remains.”

Sign out.

## 8:30 — Invoice

**Hospital Accountant** (`accountant@hospital.test`)

Billing, Invoices. Nour has two bills. The visit invoice has the consultation, the white cell count, and the chest X-ray. The admission invoice has the bed-days and the dispensed amoxicillin. Open each, then on the one that still shows a patient balance enter that amount as a cash receipt.

Enter the patient balance as a cash receipt. Save receipt. The balance goes to zero.

Say: “The insurer share would be the coverage percent when a payer is selected. Cash and card are receipt labels. There is no card network.”

Sign out.

## 9:00 — The hospital around this patient

Keep each of these to a few seconds.

**Inventory Manager** (`inventory@hospital.test`). Inventory, stock history. The amoxicillin dispense is an issue from the pharmacy store. The alerts page already shows low stock, an expiring batch, and a device whose maintenance date has passed.

Sign out.

**Attending Doctor** (`doctor@hospital.test`). Public health. The map includes the prepared gastroenteritis cluster in Nasr City, and Nour’s pneumonia case in the same city. Circles are area centroids. No names are on the page.

On Nour’s chart, turn on sharing consent and use Export patient summary. Say that another hospital’s bundle can be imported as external records and will show on the timeline with that facility’s name. The read-only API uses the bearer token in `.env`.

Reports shows the clinical section for a doctor, including the visit you just created if the date range includes today.

Sign out.

**HR Officer** (`hr@hospital.test`). HR shows the staff list, a payroll month that is already calculated, and any licence due soon. My record is where each employee sees their own payslip.

Sign out.

**Hospital Admin** (`admin@hospital.test`). Admin, Audit. Filter by Nour’s medical record number if you noted it. The rows are the registration, the orders, the release, and the sign-ins. Break-glass reasons, when a doctor opens someone else’s patient, are highlighted here.

Say: “The audit stores who did what. It does not store the note, the national identifier, or the override reason.”

## If you are short on time

Skip the image upload and say the viewer is there. Skip transfer. Keep registration, check-in, the consultation, one laboratory release, the allergy alert, dispensing, discharge, and the invoice. Point at public health, HR, and the audit instead of clicking through them.

## What this walkthrough does not operate

The inbox, the FHIR bearer call, a second facility import, a purchase order, and a payroll run are in the system and in the user guide. They are left out of the ten minutes so the patient story can finish.
