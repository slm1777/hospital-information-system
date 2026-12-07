# Hospital Information System — project context

This file is the single source of truth for the course project. Read it before changing the system, and update it when a step changes the goal, stack, modules, data model, or a decision.

## Project goal

Build a Hospital Information System for the Biomedical Information Systems course.

Medical components:

- EMR — electronic medical record for a single encounter or care episode
- EHR — a person's health data from different healthcare settings, exchanged across a transinstitutional system. See EMR vs EHR below.
- LIS — laboratory information system
- RIS — radiology information system
- PACS — picture archiving and communication for medical images
- CDSS — clinical decision support
- Pharmacy

Non-medical components:

- HR
- Billing and accounting
- Inventory and supply chain
- Scheduling and admissions

Shared foundations used by every module: departments, users, roles, and an audit log. Modules call `logAction()` in `src/lib/audit.ts` when they create, update, or view a sensitive record. Sign-in success and failure are audited the same way.

## Stack

- Next.js 16 (App Router) and TypeScript
- Tailwind CSS and shadcn/ui
- Prisma ORM 6 with SQLite
- NextAuth 4, Credentials provider, bcrypt password hashes (`bcryptjs`)
- Zod for validation
- Recharts for the reports dashboard
- Leaflet and OpenStreetMap for the public-health map
- Vitest for unit tests
- Playwright for end-to-end tests

## Folder conventions

```
prisma/schema.prisma       Data model
prisma/migrations/         Committed SQL migrations
prisma/seed.ts             Demo departments, one user per role, and the fictional clinic
prisma/demo-clinic.ts      Fictional patients, visits, orders, bills, and payroll
src/proxy.ts               Request gate (Next.js 16 name for middleware)
src/app/                   App Router pages and route handlers
src/app/(workspace)/       Signed-in shell: sidebar, top bar, home, and modules
src/app/(workspace)/(modules)/admin/      Admin user administration and the audit log
scripts/backup.mjs         Copies prisma/dev.db and storage/pacs into backups/
scripts/reset-demo.mjs     Wipes the database and PACS files, then seeds again
scripts/prepare-e2e-db.mjs Copies the database and extends clinic hours for the browser tests
vitest.config.ts           Unit test runner
playwright.config.ts       Browser tests on port 3010 against prisma/e2e.db
tests/unit/                Vitest tests for rules, flags, money, workflows, and permissions
e2e/                       Playwright journeys for a clinic visit and an admission
src/app/(workspace)/(modules)/patients/   Master Patient Index: list, register, profile, edit
src/app/(workspace)/(modules)/emr/        Chart screens, FHIR mapping, import, timeline, and the patient EMR tab
src/app/api/fhir/                         Read-only FHIR R4 API
src/app/(workspace)/(modules)/appointments/  Clinic hours, booking, today’s queue, and the patient Appointments tab
src/app/(workspace)/(modules)/admissions/  Wards, bed board, admit, transfer, discharge, and the patient Admissions tab
src/app/(workspace)/(modules)/orders/  Order entry from an encounter, catalogs, and the patient Orders tab
src/app/(workspace)/(modules)/laboratory/  Lab worklist, specimens, results, verification, and released results
src/app/(workspace)/(modules)/radiology/  Status board, modality schedule, structured report, and signed PDF
src/app/(workspace)/(modules)/pacs/  Local image archive, DICOM check, and the Cornerstone viewer
src/app/(workspace)/(modules)/cdss/  Rule list, order-time alerts, and chart reminders
src/app/(workspace)/(modules)/pharmacy/  Formulary, pharmacist worklist, dispensing, and the medication administration record
src/app/(workspace)/(modules)/inventory/  Item master, stores, batches, purchase orders, alerts, and the equipment register
src/app/(workspace)/(modules)/billing/  Price list, invoices, payments, claims, accounting reports, and the patient Billing tab
src/app/(workspace)/(modules)/hr/  Staff records, roster, attendance, leave, payroll, recruitment, and training
src/app/(workspace)/(modules)/reports/  Role dashboards, Recharts charts, and CSV or Excel export
src/app/(workspace)/(modules)/public-health/  Area map, notifiable case reports, and outbreak alerts
src/app/(workspace)/me/  Each employee’s own payslips and leave
src/lib/cdss/          Rule engine: conditions, early warning score, dose limits, and drug tables
src/lib/workflows/     Status machines for the outpatient visit, inpatient stay, lab order, and radiology order
docs/report.md         Course report: architecture, components, data, security, and limits
docs/user-guide.md     How each role signs in and uses the system
docs/demo-script.md    Ten-minute walkthrough of one patient through every module
docs/workflows.md      BPMN-style diagrams of those workflows
src/app/login/             Sign-in page
src/app/access-denied/     Shown when a role cannot open a page
src/components/app-shell.tsx  Sidebar and top bar
src/components/            Shared UI, including shadcn/ui
src/components/ui/         shadcn/ui primitives
src/lib/permissions.ts     Role-to-module access map
src/lib/                   Shared server helpers (Prisma client, auth, audit)
storage/pacs/              Local image files for the simplified PACS (gitignored)
backups/                   Database and PACS copies from the backup script (gitignored)
```

Do not put feature logic in `src/lib` when it belongs to one module. The workflow machines are shared because the visit, the stay, the lab, and radiology all record steps through them. Keep secrets in `.env`. Commit `.env.example` only.

`NEXTAUTH_URL` must match the origin in the browser (for example `http://localhost:3000`).

## Modules

The signed-in shell groups navigation into Medical and Administrative. The hospital name in the top bar is Teaching Hospital, a course label.

| Module | Section | Route | Status |
| --- | --- | --- | --- |
| Patients | Medical | `/patients` | Master Patient Index: list, register, profile |
| EMR | Medical | `/emr` | Hospital chart, combined timeline, FHIR export, and import from another facility |
| Appointments | Medical | `/appointments` | Clinic hours, booking, today’s queue, and the daily calendar |
| Admissions and beds | Medical | `/admissions` | Bed board, admit, transfer, discharge, and the census |
| Orders | Medical | `/orders` | Lab, radiology, and medication orders from an encounter |
| Laboratory (LIS) | Medical | `/laboratory` | Worklist, specimen labels, result entry, and verification |
| Radiology (RIS) | Medical | `/radiology` | Status board, scheduling, structured report, and signed PDF |
| PACS | Medical | `/pacs` | Local archive, DICOM check, and image viewer |
| CDSS | Medical | `/cdss` | Rule list, alerts, reminders, and guideline cards |
| Pharmacy | Medical | `/pharmacy` | Formulary, verification, dispensing, and the inpatient medication record |
| Billing and accounting | Administrative | `/billing` | Price list, invoices, payments, claims, and accounting reports |
| Inventory and supply chain | Administrative | `/inventory` | Items, stores, batches, purchase orders, alerts, and equipment |
| HR | Administrative | `/hr` | Staff records, roster, attendance, leave, payroll, recruitment, and training |
| Reports | Administrative | `/reports` | Role dashboards, charts, and CSV or Excel export |
| Public health | Medical | `/public-health` | Area map, notifiable cases, and outbreak alerts |
| Admin | Administrative | `/admin` | User administration is available |

The EHR is not a separate module. It is this hospital's chart plus records exchanged with other facilities. See EMR vs EHR. Older paths `/lis`, `/ris`, `/scheduling`, and `/users` redirect to `/laboratory`, `/radiology`, `/appointments`, and `/admin`.

`/api/<module>` returns `{ status: "not implemented" }` when the role is allowed. `/api/fhir` is the read-only FHIR API and is separate from that placeholder.

## EMR vs EHR

The lecture defines the EHR as a person's health data collected from different healthcare settings and stored across a transinstitutional health information system.

The EMR is this hospital's chart. Encounters, notes, vitals, diagnoses, orders, medications, allergies, immunizations, released lab results, signed imaging reports, and stored images belong to Teaching Hospital. Those rows stay in the local tables.

The EHR is that chart together with records that came from other facilities, in a form another system can read. This project uses FHIR R4.

- `/api/fhir` is read-only. A caller sends `Authorization: Bearer` with `FHIR_ACCESS_TOKEN`. It publishes Patient, Encounter, Condition, Observation (vitals and released lab results), MedicationRequest, AllergyIntolerance, Immunization, DiagnosticReport (released labs and signed imaging reports), and ImagingStudy. Search for anything except Patient requires `patient`. A patient who has not consented is refused with an OperationOutcome.
- Export patient summary downloads one FHIR collection Bundle (JSON) for one patient from the EMR tab. The same consent rule applies. The audit row is `VIEW` on `FhirBundle` with `scope: "export"`. It does not copy the national ID or the note text into the audit.
- Import from another facility uploads a FHIR Bundle, previews it, then saves the entries as external records tagged with the source facility. The bundle's Patient must match this chart by MRN, national ID, or patient id. The facility name cannot be Teaching Hospital. Saving does not update encounters, orders, results, or the medication list. A second import of the same external id is left as already stored. The audit row is `CREATE` on `ExternalRecord` with the facility name and the counts.
- The EMR timeline lists local events and external events together. Each row has a badge: Teaching Hospital, or the facility named at import.
- `sharingConsent` defaults to false. Until it is true, the FHIR API and the export refuse that patient. Recording or withdrawing consent writes `UPDATE` on `Patient` with the field name `sharingConsent`. Import does not require consent, because it brings records in rather than sending them out. A doctor, nurse, receptionist, or admin can change the flag. Doctors and nurses do that from the chart. Reception can do it from the patient overview.

## Access control

`src/lib/permissions.ts` is the map. `ADMIN` can open every module. Other roles:

The sidebar and home table show only rows this map allows.

| Module | Roles besides ADMIN |
| --- | --- |
| Patients (view and search) | DOCTOR, NURSE, RECEPTIONIST, LAB_TECH, RADIOLOGIST, PHARMACIST |
| Patients (register and edit) | RECEPTIONIST, NURSE, DOCTOR |
| EMR | DOCTOR, NURSE |
| Appointments | RECEPTIONIST, DOCTOR, NURSE |
| Admissions and beds | RECEPTIONIST, DOCTOR, NURSE |
| Orders | DOCTOR, NURSE |
| Laboratory | DOCTOR, LAB_TECH, PATHOLOGIST |
| Radiology | DOCTOR, RADIOLOGIST |
| PACS | DOCTOR, RADIOLOGIST |
| CDSS | DOCTOR, NURSE |
| Pharmacy | DOCTOR, PHARMACIST, NURSE |
| Billing | ACCOUNTANT |
| Inventory | INVENTORY_MANAGER |
| HR | HR_OFFICER |
| Reports | Every signed-in role. Each role sees the sections that match the work. Admin sees all. |
| Public health | DOCTOR, NURSE |
| Admin | ADMIN only |

`src/proxy.ts` reads the NextAuth JWT and:

- sends anonymous page requests to `/login`
- lets `/api/fhir` through so the route can check its own bearer token
- returns HTTP 401 for other anonymous API requests
- sends a signed-in user to `/access-denied` when the page is outside their role
- returns HTTP 403 `{ "error": "Access denied" }` for an API route outside their role

Pages and route handlers check the same map again. The proxy does not query the database. A token that has been idle for 15 minutes is refused, and the session cookie is cleared.

## Security & Privacy

A hospital record has to stay confidential, stay accurate, and stay available.

### Confidentiality

The proxy checks the role in the JWT. Every API route checks again in the handler. `/api/auth` is the sign-in route. `/api/fhir` requires the bearer token on GET and returns 405 for writes. `/api/[module]` requires a session and `canAccessModule`. Report export, public-health export, invoice PDFs, and HR payslip PDFs check the module. A payslip under `/me` is returned only when it belongs to the signed-in user.

A doctor who opens a patient they are not treating must enter a reason first. Treating means an encounter, appointment, admission, or order already names that doctor, or they entered a reason in the last 15 minutes. The reason is stored on `BreakGlass`. The audit row is `CREATE` on `BreakGlass` with `breakGlass: true` and does not copy the reason text. `/admin/audit` highlights those rows and shows the reason to an administrator. Nurses and other roles are not asked. Admin is not asked. The same check runs on the patient profile, the edit page, the encounter, the EHR export, a signed radiology PDF, and a PACS image.

Public health stays aggregated. Audit details do not store passwords, national IDs, clinical notes, override reasons, or the break-glass reason.

### Integrity

Inputs are checked with Zod. Prisma sends values as parameters. The only raw SQL is `SELECT 1` in a tagged template. The specimen label draws the barcode as SVG elements. An accession character outside Code 39 is left off the barcode.

A diagnosis, medication, allergy, immunization, or problem is removed by setting `deletedAt`. The chart, decision support, reports, public health, and FHIR omit those rows. A notifiable case report is withdrawn the same way. Adding the same diagnosis code again clears `deletedAt`. `EmrRevision` keeps the previous values of an edited encounter, history, medication status, or problem status, and the values of a removed entry. That snapshot stays out of the audit log. Removing a clinic day, and voiding a charge line, still delete those rows. They are not the clinical chart.

### Availability

Sign-in from one address is limited to 10 attempts in a minute. The counter is in memory on this one server and resets when the process restarts. It does not store the password. Five wrong passwords set `lockedUntil` 15 minutes ahead. A correct password during the lock is refused. The audit reason is `invalid_password` or `locked`. Activating the account in Admin clears the lock.

The session cookie carries `lastActivity`. Each request while the person is working refreshes it. After 15 minutes without a request, the proxy and the session callback treat the token as signed out.

`node scripts/backup.mjs` copies `prisma/dev.db` and `storage/pacs` into `backups/<timestamp>/`. That folder is gitignored.

## Data model

Implemented in `prisma/schema.prisma`.

Migrations: `20261205215646_shared_base`, `20261205220311_optional_audit_user`, `20261205221841_patient_registration`, `20261205223940_emr_chart`, `20261205225100_appointments`, `20261205230713_admissions`, `20261205231410_orders`, `20261205232416_laboratory`, `20261205233739_radiology`, `20261205234716_pacs`, `20261206000654_cdss`, `20261206002708_pharmacy`, `20261206205500_inventory`, `20261206213000_billing`, `20261206220000_hr`, `20261206223000_ehr`, `20261206230000_workflows`, `20261206234000_public_health`, `20261206235000_security`.

### Department

| Field | Type | Notes |
| --- | --- | --- |
| id | String | cuid |
| name | String | Unique |
| type | DepartmentType | `CLINICAL` or `NON_CLINICAL` |
| headUserId | String | Optional, unique. The department head. Removing the user clears it |

### User

| Field | Type | Notes |
| --- | --- | --- |
| id | String | cuid |
| name | String | |
| email | String | Unique, stored lowercase |
| passwordHash | String | bcrypt hash. Never store a plaintext password |
| role | Role | See enum below |
| departmentId | String | Required. One department per user |
| active | Boolean | Default `true`. Inactive users cannot sign in |
| failedAttempts | Int | Wrong passwords since the last successful sign-in. Resets to 0 on success |
| lockedUntil | DateTime, optional | Set 15 minutes ahead after 5 wrong passwords. A correct password is refused until then |

A user may head one department. A user may also have one employee record when they have system access.

### Role

`ADMIN`, `DOCTOR`, `NURSE`, `LAB_TECH`, `PATHOLOGIST`, `RADIOLOGIST`, `PHARMACIST`, `RECEPTIONIST`, `ACCOUNTANT`, `HR_OFFICER`, `INVENTORY_MANAGER`

### AuditLog

| Field | Type | Notes |
| --- | --- | --- |
| id | String | cuid |
| userId | String, optional | User who performed the action. Empty only for a failed sign-in with an unknown email |
| action | String | `CREATE`, `UPDATE`, `VIEW`, `LOGIN`, or `LOGIN_FAILED` |
| entity | String | Model or record type, for example `User` |
| entityId | String | Id of the affected record. `unknown` when the account does not exist. `list` when someone opens the user directory or the patient list |
| timestamp | DateTime | Set when the row is created |
| patientId | String, optional | The patient this event is about, when the caller knows it |
| details | JSON, optional | Extra context. Do not put secrets, passwords, national IDs, clinical notes, or a break-glass reason here |

`logAction({ userId, action, entity, entityId, patientId?, details? })` writes one `AuditLog` row. `userId` is required except for `LOGIN_FAILED`. `/admin/audit` lists the latest 100 rows for an administrator, filtered by user, medical record number, action, and date.

### BreakGlass

A doctor opening a patient who is not under their care. `reason` is the text they entered. `createdAt` starts a 15-minute window for that doctor and patient. The audit row points at this id and does not copy the reason.

### EmrRevision

The previous values of an EMR edit or removal. `entity` and `entityId` name the row. `change` is `update`, `removed`, or `restored`. `before` is the previous fields. `encounterId` is set for an encounter or a diagnosis and is empty for a patient-level list entry. The snapshot is not copied into `AuditLog`.

### Patient

The Master Patient Index. `nationalId` is indexed and is not unique, so a warned duplicate can still be saved. `mrn` is unique.

| Field | Type | Notes |
| --- | --- | --- |
| id | String | cuid |
| mrn | String | Unique. Assigned as `MRN-000001` and counting. The form does not ask for it |
| nationalId | String | Required |
| fullName | String | Required |
| dateOfBirth | DateTime | Required. Stored as UTC midnight for the calendar date |
| sex | Sex | `FEMALE`, `MALE`, or `UNKNOWN` |
| phone | String | Required |
| address | String | Optional, stored as an empty string when blank |
| governorate | String | Optional |
| city | String | Optional |
| district | String | Optional. A district name, not a street address |
| emergencyContactName | String | Optional |
| emergencyContactPhone | String | Optional |
| insuranceProvider | String | Optional |
| policyNumber | String | Optional |
| bloodGroup | BloodGroup, optional | `A_POSITIVE` through `O_NEGATIVE`, or `UNKNOWN`. Empty in the form stores null |
| sharingConsent | Boolean | Default `false`. Sharing stays blocked until this is true |
| createdAt | DateTime | Set when the row is created |
| updatedAt | DateTime | Set on each save |

### ExternalRecord

One FHIR resource imported from another facility. `facilityName` is the source. `resourceType` is the FHIR type. `externalId` is that resource's id. The same patient, facility, type, and external id are stored once. `summary` is the short timeline text. `payload` is the FHIR JSON. `occurredAt` is the date taken from the resource when it has one. Deleting the patient deletes these rows. They are not copied into Encounter, Order, or the other local clinical tables.

### WorkflowEvent

One allowed step in a care workflow. `workflow` is `outpatient`, `inpatient`, `lab`, `radiology`, or `review`. `subjectId` is the patient, appointment, admission, or order. `fromStatus` and `toStatus` are the step ids from `src/lib/workflows`. `userId` is who moved it. `at` is when. The same step is stored once for a subject. The audit row for opening a journey is `VIEW` on `WorkflowEvent` with the workflow name. It does not store the clinical note.

### Encounter

A visit on the chart. Vital signs and body mass index live on the encounter. BMI is calculated from weight (kg) and height (cm) when a nurse saves vitals. Blood pressure is stored as text such as `120/80`.

| Field | Type | Notes |
| --- | --- | --- |
| id | String | cuid |
| patientId | String | |
| visitDate | DateTime | UTC midnight for the calendar date |
| type | EncounterType | `OUTPATIENT`, `INPATIENT`, or `EMERGENCY` |
| doctorId | String | Attending doctor |
| chiefComplaint | String | Doctor's note |
| historyOfPresentIllness | String | Doctor's note |
| examination | String | Doctor's note |
| temperature | Float, optional | °C |
| heartRate | Int, optional | |
| respiratoryRate | Int, optional | |
| bloodPressure | String | |
| oxygenSaturation | Int, optional | SpO2 percent |
| weightKg | Float, optional | |
| heightCm | Float, optional | |
| bodyMassIndex | Float, optional | Calculated. The form does not ask for it |
| assessment | String | Doctor's plan section |
| plan | String | Doctor's plan section |
| createdAt, updatedAt | DateTime | |

### Diagnosis

Links an encounter to one ICD-10 code. The same code cannot be added twice on one encounter. Removing it sets `deletedAt`. Adding that code again clears `deletedAt`. A notifiable case report is withdrawn and restored with it.

### Icd10Code

`code` is the primary key. `description` is the short title. `prisma/seed.ts` loads the common codes in `prisma/icd10-codes.ts`.

### Medication

`drug`, `dose`, `route`, `frequency`, `startDate`, optional `stopDate`, and `status` `ACTIVE` or `STOPPED`. Removing it sets `deletedAt`.

### Allergy

`allergen`, `type` `DRUG`, `FOOD`, or `ENVIRONMENTAL`, `reaction`, and `severity` `MILD`, `MODERATE`, or `SEVERE`. Removing it sets `deletedAt`.

### Immunization

`vaccine`, `date`, `doseNumber`, and optional `lot`. Removing it sets `deletedAt`.

### ClinicalHistory

One row per patient: `medical`, `surgical`, `family`, and `social` text.

### Problem

`name` and `status` `ACTIVE` or `RESOLVED`. Removing it sets `deletedAt`.

### DoctorSchedule

One row is one weekday of clinic hours for one doctor in one clinical department.

| Field | Type | Notes |
| --- | --- | --- |
| id | String | cuid |
| doctorId | String | A user with role `DOCTOR` |
| departmentId | String | A `CLINICAL` department |
| weekday | Weekday | `SUNDAY` through `SATURDAY`, matching JavaScript `getDay()` |
| startMinutes | Int | Local start, minutes from midnight |
| endMinutes | Int | Local end. Must be after the start and long enough for one slot |
| slotMinutes | Int | 5 to 120 |

Unique on doctor, department, and weekday.

### Appointment

| Field | Type | Notes |
| --- | --- | --- |
| id | String | cuid |
| patientId | String | |
| doctorId | String | |
| departmentId | String | |
| startsAt, endsAt | DateTime | Local clinic time. Display with local hours, not the UTC clock |
| status | AppointmentStatus | `BOOKED`, `CHECKED_IN`, `IN_CONSULTATION`, `COMPLETED`, `CANCELLED`, `NO_SHOW` |
| slotKey | String, optional, unique | `doctorId` plus the start instant while the slot is held. Cleared on cancel and no-show so the slot can be booked again |
| encounterId | String, optional, unique | Set when a consultation starts. Points at the outpatient encounter |
| createdAt, updatedAt | DateTime | |

### Ward

A ward belongs to one clinical department. `name` is unique.

### Bed

`number` is unique within the ward. `type` is `GENERAL`, `ICU`, or `ISOLATION`. `status` is `AVAILABLE`, `OCCUPIED`, `CLEANING`, or `MAINTENANCE`.

The seed creates General Ward (beds 1–3 general, bed 4 isolation) and Intensive Care (beds 1–2 ICU) in Emergency Medicine. Running the seed again does not reset a bed that is already in use.

### Admission

One inpatient stay. `activeKey` is the patient id while the stay is open and is cleared on discharge, so a patient cannot have two open admissions. `diagnosis` is the admission diagnosis. The discharge summary is `dischargeDiagnosis`, `treatmentGiven`, `dischargeMedications`, and `followUp`.

| Field | Type | Notes |
| --- | --- | --- |
| id | String | cuid |
| patientId | String | |
| doctorId | String | Admitting doctor |
| bedId | String | Current bed. Stays recorded after a transfer |
| encounterId | String | Unique. The inpatient encounter opened at admission |
| status | AdmissionStatus | `ADMITTED` or `DISCHARGED` |
| admittedAt | DateTime | Local time |
| dischargedAt | DateTime, optional | Set when the summary is saved |

### BedStay

One row per bed the patient occupied during the admission. `startedAt` and optional `endedAt`. The open stay has an empty end time. Transfer closes the current row and adds the next one.

### LabTest

Catalog of orderable tests. `code` is unique. `price` is the catalog amount the billing charge will use. Reference ranges live on `LabReferenceRange`: low and high for a sex (`FEMALE` or `MALE`) and an age group (`NEONATE` under 1 month, `CHILD` under 18 years, `ADULT`). The seed loads 20 common tests. Running the seed again refreshes names, prices, and ranges.

### RadiologyExam

`name` is unique within a modality: `XRAY`, `CT`, `MRI`, or `US`. `bodyPart` and `price` complete the catalog. The seed loads 20 exams. Each exam has one `ReportTemplate` with technique, findings, and impression text the radiologist edits.

### Order

The request a doctor places on an encounter. Collecting a lab specimen moves a lab order to In progress, and releasing the result moves it to Completed. Scheduling a radiology exam moves that order to In progress, and signing the report moves it to Completed. A pharmacist verifying a medication order moves it to In progress. Dispensing moves it to Completed. Rejecting it cancels it.

| Field | Type | Notes |
| --- | --- | --- |
| id | String | cuid |
| patientId | String | |
| encounterId | String | The encounter it was placed on |
| orderedById | String | The signed-in doctor. An admin order is attributed to the encounter's doctor |
| type | OrderType | `LAB`, `RADIOLOGY`, or `MEDICATION` |
| priority | OrderPriority | `ROUTINE`, `URGENT`, or `STAT` |
| status | OrderStatus | `ORDERED`, `IN_PROGRESS`, `COMPLETED`, or `CANCELLED`. New orders start as `ORDERED` |
| clinicalNotes | String | Optional. Not copied into the audit log |
| labTestId | String, optional | Set for a lab order |
| radiologyExamId | String, optional | Set for a radiology order |
| medicationName, dose, route, frequency | String | Set for a medication order. The name is the formulary generic name. Frequency is one of the administration schedule values |
| formularyDrugId | String, optional | The formulary row for a medication order |
| orderedAt, updatedAt | DateTime | |

### Specimen

One specimen per lab order. `accessionNumber` is unique (`ACC-000001` and so on). `collectedAt` and `collectedById` record who drew it.

### LabResult

One result per lab order. `value`, `unit`, and `comment` are what the technician entered. `referenceLow` and `referenceHigh` freeze the range used for the flag. `flag` is `NORMAL`, `LOW`, `HIGH`, `CRITICAL_LOW`, or `CRITICAL_HIGH`. `enteredById` is the technician. `verifiedById`, `verifiedAt`, and `releasedAt` stay empty until a pathologist releases the result. `turnaroundMinutes` is the whole minutes from `orderedAt` to `releasedAt`.

### Notification

A row for the ordering doctor. `kind` is `CRITICAL_LAB` or `RADIOLOGY_REPORT`. A critical lab result names the test, flag, value, unit, and MRN. A signed radiology report names the exam and MRN. `readAt` is empty until that doctor opens the matching alert list. The two kinds are counted and cleared separately.

### ModalityRoom

A bookable machine or room. `name` is unique within a modality. `location` and `slotMinutes` set the place and the length of a booking. The seed loads X-ray 1, X-ray 2, CT 1, MRI 1, and Ultrasound 1.

### RadiologyStudy

One row per scheduled radiology order. `status` is `SCHEDULED`, `ARRIVED`, `SCANNED`, `REPORTED`, or `DELIVERED`. An order with no study is still Ordered on the board. `scheduledStart` and `scheduledEnd` are the room slot. `scheduledAt`, `arrivedAt`, `scannedAt`, `reportedAt`, and `deliveredAt` are the times those steps happened. `pacsKey` (`IMG-000001` and so on) is stored when the exam is scanned. The archive page for that exam is `/pacs/exams/{id}`.

### RadiologyReport

One report per study. `technique`, `findings`, and `impression` are the structured report. `state` is `DRAFT` until a radiologist signs it, then `FINAL`. `authoredById` is the radiologist who saved the draft. `signedById` and `signedAt` are set on the signature. `emailedAt` is set when the simulated email is logged. The report text is not copied into the audit log or the notification.

### PacsStudy

One archive study per radiology exam. `studyInstanceUid` comes from the DICOM file, or is generated when the upload is only JPG or PNG. `patientId` is the master patient index id. `modality`, `bodyPart`, and `studyDate` come from the DICOM header when a DICOM file is present, otherwise from the exam. `seriesCount` and `imageCount` are the stored totals. Files live under `storage/pacs/{study id}/` and are not committed.

### PacsSeries and PacsImage

A series has a `seriesInstanceUid` and a `seriesNumber`. Each image has a `sopInstanceUid`, an `instanceNumber`, a `storagePath`, and a media type of `DICOM`, `JPEG`, or `PNG`. DICOM images also store window center and window width when the file has them.

### DrugInteraction

One row is one drug pair. `drugA` and `drugB` are the medicine names. `severity` is `warning` or `critical`. `effect` and `suggestedAction` are the text the alert shows. The seed loads 15 common pairs and refreshes that text. The pair is unique.

### CdssRuleSetting

One row per rule id from `src/lib/cdss`. `enabled` is the admin switch. A missing row is treated as on. Running the seed again does not turn a rule back on.

### CdssOverride

The reason a doctor or a pharmacist gave after a warning or critical alert. `ruleId`, `patientId`, `userId`, optional `orderId`, `severity`, and `reason`. The reason stays on this row and is not copied into the audit log. Verification runs the same checks again and stores its own override.

### FormularyDrug

The drug catalog. `genericName`, `brand`, `drugClass`, `form`, `strength`, and `unitPrice` describe the product. The same generic name, brand, form, and strength cannot be stored twice. The seed loads 16 medicines. Running the seed again refreshes the class and the unit price. Quantity on hand lives on inventory batches, not on this row.

### Supplier

A company the hospital buys from. `name` is unique. `phone`, `email`, and `address` are optional.

### Store

A stock location. `name` is unique. `kind` is `MAIN`, `PHARMACY`, `WARD`, or `LAB`. The seed loads the main store, the pharmacy, the laboratory store, and a store for each ward.

### InventoryItem

The item master. `category` is `MEDICINE`, `CONSUMABLE`, `DEVICE`, or `LAB_REAGENT`. `unit` is the count unit. `reorderLevel` is the usable quantity that should trigger an alert. `useQuantity` is how many units a linked lab test consumes. `supplierId` is required. A medicine can link one formulary drug. A reagent can link one lab test. The same name and category cannot be stored twice.

### StockBatch

One batch of an item in one store. `batchNumber`, optional `expiryDate`, `quantity`, and `unitCost`. The same batch number cannot appear twice for the same item in the same store. An expiry is required for medicines and reagents. Issue and transfer take the earliest expiry first and skip expired batches.

### StockMovement

The stock history. `type` is `RECEIPT`, `ISSUE`, `TRANSFER`, or `ADJUSTMENT`. `quantity` is the units moved. An adjustment stores a signed change. `side` is `IN` or `OUT` when the movement has a direction. `storeId` is the store this row belongs to. `counterStoreId` is the other store on a transfer. `departmentId` is set when stock is issued to a department. `purchaseOrderId` is set when the receipt came from a purchase order. `referenceType` and `referenceId` record an automatic issue: `pharmacy_dispense` or `lab_result`. `groupId` ties the rows of one first-expiry issue or transfer. `note` stays on the row and is not copied into the audit log.

### PurchaseOrder and PurchaseLine

`number` is `PO-000001` and counting. `status` is `OPEN`, `PARTIAL`, `RECEIVED`, or `CANCELLED`. Each line has `quantityOrdered`, `quantityReceived`, and `unitCost`. Receiving a quantity, full or partial, adds or increases a batch and moves the order to partial or received. An order with no receipts can be cancelled.

### Equipment

A serialized device. `serialNumber` is unique. `storeId` is where it sits. `locationNote` is optional. `maintenanceDue` is the next maintenance date. `status` is `IN_SERVICE` or `OUT_OF_SERVICE`. The item must be a device.

### PharmacyFill

One row per medication order once a pharmacist verifies or rejects it. `status` is `VERIFIED`, `DISPENSED`, or `REJECTED`. `quantity` is set when the order is dispensed. `verifiedById` and `verifiedAt` record verification. `dispensedById` and `dispensedAt` record dispensing. `rejectedById`, `rejectedAt`, and `rejectReason` record a rejection. The reason stays on this row and is not copied into the audit log. A rejection before verification has no verifier.

### ServicePrice

The price list. `code` is unique. `category` is `CONSULTATION`, `BED_DAY`, `LAB`, `RADIOLOGY`, `DRUG`, or `PROCEDURE`. `amount` is the current price. `catalogId` points at a lab test, a radiology exam, or a formulary drug when the price came from that catalog. The seed adds a consultation, a bed-day for each ward type, every lab test, every radiology exam, every formulary drug, and three procedures. Running the seed again refreshes names and does not overwrite an amount an accountant has edited.

### Payer

An insurer. `name` is unique. `coveragePercent` is a whole number from 0 to 100. The seed adds National Health Fund at 80% and Gulf Insurance at 70%. Running the seed again does not change a coverage percent that was already saved.

### Charge

One posted service. `patientId` is stored as text and is not a relation to Patient, so a drug charge can still be removed with its pharmacy fill without a second cascade path from the patient. `appointmentId`, `orderId`, `fillId`, and `bedStayId` are optional and unique: one consultation per completed visit, one lab or radiology charge per order, one drug charge per fill, and one bed-day charge per closed stay. `serviceCode`, `category`, `quantity`, `unitAmount`, and `amount` describe the line. `amount` is the unit amount times the quantity, rounded to cents. `departmentName` is the department that earned it. `description` is the service name. When a price-list row exists, its amount is used. Deleting a fill deletes that drug charge. Lab, radiology, consultation, bed-day, and procedure charges stay until billing removes them.

### Invoice and InvoiceLine

`number` is `INV-000001` and counting. `patientId` is text. `kind` is `VISIT` or `ADMISSION`. A visit invoice stores `encounterId`. An admission invoice stores `admissionId` and leaves `encounterId` empty, so it does not take the same unique encounter slot as a visit invoice. `discount` and `taxPercent` default to 0. `payerId` is optional. There is one visit invoice per outpatient encounter and one invoice per admission. A charge for an encounter that already belongs to an admission is added to the admission invoice. Each line copies the charge description and amount. Deleting the charge deletes the line.

### Payment

`receiptNumber` is `RCT-000001` and counting. `method` is `CASH` or `CARD`. `kind` is `PAYMENT` or `REFUND`. `amount` is a positive number. `note` stays on the receipt and is not copied into the audit log. Card numbers are not stored. `createdById` is the accountant.

### InsuranceClaim

One claim per invoice. `status` is `DRAFT`, `SUBMITTED`, `APPROVED`, `REJECTED`, or `PAID`. `rejectionReason` is stored when the claim is rejected and is not copied into the audit log. `insurerAmount` and `patientShare` are saved when the claim is submitted.

### Employee

`staffNumber` is `EMP-000001` and counting. `userId` is optional and unique: it links the record to a system account and is cleared if that user is removed. `jobTitle`, `departmentId`, `hireDate`, and `contractType` (`PERMANENT`, `FIXED_TERM`, or `LOCUM`) describe the post. `qualifications` is free text. `licenseNumber` and `licenseExpiry` are required when the linked role is doctor or nurse, or when the job title says doctor or nurse. `basicSalary` and `allowances` are the pay inputs. `active` defaults to true. A payslip blocks deleting the employee until that payslip is gone.

### Shift

One slot for one employee on one date. `slot` is `MORNING`, `EVENING`, or `NIGHT`. The same person can hold two different slots on the same day. The weekly roster highlights that as scheduled twice. The same person cannot be stored twice in the same slot on the same day.

### AttendanceDay

One row per employee per date. `status` is `PRESENT`, `ABSENT`, or `LATE`. `overtimeHours` is from 0 to 12.

### LeaveRequest

`type` is `ANNUAL`, `SICK`, or `EMERGENCY`. `status` is `PENDING`, `APPROVED`, or `REJECTED`. `days` is the inclusive count, at most 60. `reason` is 3 to 500 characters and stays on this row. Pending and approved requests cannot overlap for the same employee. `decidedById` is the department head or an admin.

### PayrollRun and Payslip

One run per year and month. It is kept after it is created. Each payslip stores `basicSalary`, `allowances`, `overtime`, `deductions`, `unpaidLeave`, and `net` for one active employee. Overtime pay is the month’s overtime hours times basic salary divided by 160, times 1.5. Unpaid leave is approved emergency days that fall in that month times basic salary divided by 30. Annual and sick leave stay paid. Deductions are entered on the run. Net is basic plus allowances plus overtime, minus deductions and unpaid leave, rounded to cents.

### JobPosting and Applicant

A posting belongs to one department. `status` starts as `OPEN`. `description` stays on the posting. An applicant email is unique on that posting. `stage` is `APPLIED`, `INTERVIEW`, `HIRED`, or `REJECTED`. Hiring is the only way to reach `HIRED`. It creates an employee from the applicant name, the posting title and department, and the contract and salary entered on the form. It does not create a user or a password.

### Course and TrainingRecord

`name` is unique. `mandatory` marks a course such as CPR/BLS. A training row stores `attendedOn`, `certificate`, and an optional `expiresOn`. A mandatory course needs an expiry date. The HR home page lists licenses and mandatory certificates that expire within 30 days, and doctors or nurses who have no record of a mandatory course.

### MarDose

One scheduled administration for an inpatient medication order. Doses are created when the pharmacist dispenses, for the next 24 hours of the chosen frequency. `scheduledAt` is that time. `givenAt` and `givenById` stay empty until a nurse records the dose. The same order cannot have two doses at the same scheduled time. A dose more than 60 minutes past its scheduled time, and not yet recorded, is missed. A nurse can still record it late.

### BloodGroup

`A_POSITIVE`, `A_NEGATIVE`, `B_POSITIVE`, `B_NEGATIVE`, `AB_POSITIVE`, `AB_NEGATIVE`, `O_POSITIVE`, `O_NEGATIVE`, `UNKNOWN`

Demo accounts come from `npx prisma db seed`. One user exists per role. The shared demo password is `Password123!`.

| Email | Role |
| --- | --- |
| admin@hospital.test | ADMIN |
| doctor@hospital.test | DOCTOR |
| nurse@hospital.test | NURSE |
| lab@hospital.test | LAB_TECH |
| pathologist@hospital.test | PATHOLOGIST |
| radiologist@hospital.test | RADIOLOGIST |
| pharmacist@hospital.test | PHARMACIST |
| receptionist@hospital.test | RECEPTIONIST |
| accountant@hospital.test | ACCOUNTANT |
| hr@hospital.test | HR_OFFICER |
| inventory@hospital.test | INVENTORY_MANAGER |

`npm run db:seed` adds the fictional clinic when `MRN-000001` is not already there. Running the seed again leaves those rows in place. It still does not reset inventory quantities or HR salary, license, or training. `npm run db:reset-demo` deletes `storage/pacs`, drops the SQLite database, reapplies the migrations, and seeds again. Stop the app first when the database file is in use.

The clinic has 60 patients, `MRN-000001` through `MRN-000060`, with fictional Egyptian names and governorates, a mix of children, adults, and older adults, and encounters, diagnoses, allergies, and immunizations. Appointments run from 90 days ago through 14 days ahead. Twenty admissions are included: four are still admitted and sixteen are discharged. Laboratory orders include released results (normal, high, low, and one critical), a result waiting for the pathologist, and orders still on the worklist. Radiology orders include signed reports, one draft report, and studies that are scheduled, scanned, or still ordered. Three signed chest studies have a PNG in the local archive. Invoices use cash and card payments, one refund, and claims in Draft, Submitted, Approved, Rejected, and Paid. One visit invoice still has a patient balance. The inventory seed already includes stock below the reorder level, expired batches, and a device whose maintenance date has passed. Nineteen extra employees bring the staff list to 30, with attendance, leave, shifts, and payslips for the two previous calendar months.

The attending doctor is the clinician on these charts, so that account can open them. These records are the ones to use when showing an alert:

| Record | Where to look | Alert |
| --- | --- | --- |
| MRN-000001 | Pharmacy worklist, then verify the amoxicillin order | Drug allergy to penicillin |
| MRN-000002 | Pharmacy worklist, then verify the aspirin order | Interaction with warfarin already on the chart |
| MRN-000003 | Pharmacy worklist, then verify the paracetamol order | Child dose above the mg/kg limit; the encounter weight is 20 kg |
| MRN-000004 | Patient chart | Critical white cell count, with no later repeat order |
| MRN-000005 | Patient chart | Adult early warning score above the critical threshold |
| MRN-000006 | Patient chart | Childhood vaccines overdue; no immunizations are recorded |
| MRN-000007 | The encounter, and the chart | Diabetes guideline on the encounter; HbA1c and creatinine follow-up on the chart. Hypertension is also on that encounter |
| MRN-000008 | The encounter | Asthma guideline |
| MRN-000015 | The encounter, and the chart | Pneumonia guideline on the encounter; white cell count follow-up on the chart |
| MRN-000022 | Patient chart | Influenza vaccine overdue at age 72 |

Five infectious gastroenteritis cases (`A09`) are in Cairo, Nasr City, during the current week, and one more case is in that same area about 20 days earlier. That is enough for the outbreak alert. Tuberculosis, whooping cough, hepatitis B, chronic hepatitis, HIV disease, malaria, and pneumonia are spread across other governorates inside the default 35-day map. The pneumonia cases in Gharbia include earlier cases from the previous four weeks, so that disease stays under the outbreak threshold. Today’s clinic list has booked, checked-in, and in-consultation visits. One admitted patient has a medication administration record with a dose that is already due.

## Testing

`npm test` runs the Vitest unit tests. They cover the decision-support rules, laboratory flagging, invoice totals, payroll net pay, the allowed workflow steps, and role permissions. `npm run test:e2e` runs the Playwright journeys: register a patient, book a same-day visit, consult, order a white cell count, enter and verify the result, then pay the invoice; and admit, transfer, and discharge. Playwright copies `prisma/dev.db` to `prisma/e2e.db`, extends that copy’s clinic hours through 23:00 so a visit can still be booked after the normal clinic closes, and starts the app on port 3010. The copy is gitignored. The demo database is left as it is. A same-day booking still needs a slot later than the current time, so the browser tests need to run before 23:00.

## Decisions

- SQLite is the course database. The file `prisma/dev.db` stays local and gitignored. Schema changes go through `prisma migrate dev`, and `prisma/migrations` is committed.
- Prisma 6.19 is the ORM. Prisma 8 was still a release candidate when the project was created.
- NextAuth 4 is the auth library. Auth.js 5 was still beta. The session is a JWT that carries the user id, role, department id, and `lastActivity`. It expires after 15 minutes without a request.
- Passwords are bcrypt hashes (cost 12), created with `bcryptjs`.
- A failed sign-in always shows the same message. The audit row records `unknown_account`, `inactive`, `invalid_password`, or `locked`. Five wrong passwords lock the account for 15 minutes. Ten sign-in attempts from one address in a minute are refused before the password is checked. That limit lives in memory.
- Every user belongs to exactly one department. A department cannot be deleted while users still reference it. A user cannot be deleted while audit rows still reference them. Admins deactivate accounts instead of deleting them, and cannot deactivate themselves.
- Department names and user emails are unique.
- Audit actions are `CREATE`, `UPDATE`, `VIEW`, `LOGIN`, and `LOGIN_FAILED`. Modules must use `logAction` for sensitive reads as well as writes.
- Ids are cuids so they can be created in application code without a database round trip.
- Next.js 16 calls the old middleware file `src/proxy.ts`. It only performs the optimistic role check.
- The signed-in shell is a white and blue layout. The sidebar is grouped into Medical and Administrative. The top bar shows Teaching Hospital, a My record link, the current user and role, a patient search box, unread critical-result alerts, unread signed-report alerts, and logout. The search box submits to `/patients?q=` for roles that can open Patients. It is disabled for the other roles. Each alert link appears only when that user has an unread alert of that kind.
- Patients is the Master Patient Index. List search matches MRN, name, national ID, and phone, ten rows per page. Opening the list writes a `VIEW` audit row with `entityId` `list` and does not store the search text. Opening a profile writes a `VIEW` row for that patient id. Register writes `CREATE` with the MRN. Edit writes `UPDATE` with the names of changed fields, not the national ID value.
- A new or edited patient warns when the national ID already exists, or when the same name and date of birth already exist. The user can open the existing chart or confirm and save anyway.
- Only `RECEPTIONIST`, `NURSE`, `DOCTOR`, and `ADMIN` can register or edit. `LAB_TECH`, `RADIOLOGIST`, and `PHARMACIST` can search and open a profile. Billing, HR, and inventory cannot open Patients.
- The patient profile tabs are Overview, EMR, Appointments, Admissions, Orders, Results, Imaging, and Billing. Overview, EMR, Appointments, Admissions, Orders, Results, and Imaging have data. The Billing tab lists that patient's invoices, with the total and the balance, for roles that can open the patient. A role that can also open Billing gets a link to the invoice. Accountants do not open Patients; they work from `/billing`.
- The EMR is the chart on the patient profile EMR tab. `/emr` searches by MRN or name and opens that tab. Every chart screen shows a summary header: name, age, sex, MRN, allergies in red, and active problems. The same tab shows the combined timeline, sharing consent, export, and import. Local rows keep the Teaching Hospital badge. Imported rows keep the source facility badge.
- A doctor writes the clinical note, assessment, plan, and ICD-10 diagnoses. A nurse writes vital signs, including the calculated BMI. Doctor, nurse, and admin can open encounters and maintain medications, allergies, immunizations, history, and the problem list. Other roles that can open the patient profile see a short message on the EMR tab.
- Opening a chart writes a `VIEW` audit row for `EmrChart`. Opening an encounter writes `VIEW` for `Encounter`. Creates and edits write `CREATE` or `UPDATE` with field names, status, or the ICD-10 code. The audit row does not store the note text. Removing an entry is an `UPDATE` with `change: "removed"` and sets `deletedAt`. `EmrRevision` keeps the previous values.
- Released laboratory results appear on the chart Lab results section and on the patient Results tab, with the flag and the technician comment. A trend chart is drawn when the same test has been released more than once. Results that are not released stay off the chart.
- Signed radiology reports appear on the chart Imaging section and on the patient Imaging tab, with technique, findings, and impression. Draft reports stay off the chart. A role that can open Radiology also gets the PDF link. When images have been stored, a role that can open PACS also gets View images.
- Appointments live at `/appointments`. Clinic hours are per doctor, clinical department, and weekday. The seed gives the Attending Doctor hours in Emergency Medicine on every weekday, 09:00–13:00, in 20-minute slots. Running the seed again does not overwrite hours that were edited.
- Booking chooses a department, then a doctor who has hours there, then a future slot from those hours, then a patient. A slot stays taken while the appointment is booked, checked in, in consultation, or completed. Cancel and no-show clear `slotKey` so it can be booked again. The same doctor cannot hold two blocking appointments that overlap, and the same patient cannot either.
- Reception, nursing, and admin check in a booked visit. The appointment’s doctor, or an admin, starts the consultation only after check-in. That creates an `OUTPATIENT` encounter for the appointment’s calendar date, links it, and opens the encounter. Starting again opens the same encounter. The doctor or an admin marks it completed. Completing the visit posts one consultation charge on that encounter’s invoice, using the price list. Reception, nursing, the doctor, and admin can cancel a booked, checked-in, or in-consultation visit, and can mark a booked or checked-in visit as a no-show. Cancelling leaves the encounter in place.
- A doctor edits only their own clinic hours. Admin and reception edit any doctor’s hours. A nurse can open the schedule and cannot change it.
- Today is the reception list, with check-in. My patients today is the signed-in doctor’s queue. The calendar is one doctor and one day. The patient profile Appointments tab lists that patient’s visits for roles that can open Appointments. Other roles that can open the profile see a short message.
- Booking writes `CREATE` on `Appointment` with the doctor id and patient id. A status change writes `UPDATE` with the status. Saving hours writes `UPDATE` on `DoctorSchedule`. Removing a clinic day writes `UPDATE` with `change: "removed"`. Opening today, the calendar, or the profile tab writes `VIEW`. Starting a consultation also writes `CREATE` on `Encounter` with the appointment id and patient id. Those rows do not store the national ID or the note text.
- Admissions live at `/admissions`. The census shows occupancy percent per ward, admissions and discharges today, and the average length of stay for discharged patients. Occupancy counts occupied beds against every bed on the ward. The bed board is a grid per ward, colored by status, with the patient name on an occupied bed.
- Admit chooses a patient, an admitting doctor, a diagnosis, and an available bed. That opens an `INPATIENT` encounter for the calendar date and keeps the diagnosis on the admission. A second open admission for the same patient is rejected, and so is a bed that is not available. Transfer moves the patient to another available bed, keeps every stay, and sends the vacated bed to cleaning. Closing a stay posts its bed-days: at least one day, at the price for that bed type. Discharge stores the summary, posts the current stay, and sends the current bed to cleaning. If the patient still owes a balance, the discharge form and the admission page show a warning. Discharge still completes. A nurse, or an admin, marks a cleaning or maintenance bed available. A nurse or admin can also place an available bed in maintenance.
- The patient profile Admissions tab lists that patient’s stays for roles that can open Admissions. Other roles that can open the profile see a short message.
- Admitting writes `CREATE` on `Admission` with the patient id, doctor id, and bed id, and `CREATE` on `Encounter` with the admission id and patient id. Transfer and discharge write `UPDATE` with bed ids or the status. A bed status change writes `UPDATE` on `Bed`. Opening the census, the board, an admission, or the profile tab writes `VIEW`. Those rows do not store the diagnosis or the discharge summary.
- Orders are placed from an encounter by a doctor or an admin. A nurse can read them. The encounter shows lab, radiology, and medication forms, and the reference range for the patient's sex and age group when the catalog has one. A medication order chooses a formulary drug and a frequency from the administration schedule. `/orders` lists recent orders. The patient profile Orders tab lists every order and its status for roles that can open Orders. Other roles that can open the profile see a short message. A doctor or admin can cancel an order that is still Ordered.
- Placing a lab or radiology order calls `prepareOrderCharge()` in the orders module. That writes one charge from the price list, or from the catalog price when the price list has no row yet. A medication order does not write a charge until pharmacy dispenses it. The `CREATE` audit row for the order stores the type, priority, patient id, encounter id, and catalog id or formulary drug id. It does not store the clinical notes. The charge audit stores the patient id, amount, service code, and source. Cancelling an order that is still Ordered writes `UPDATE` with the status and, for lab and radiology, removes the charge with `UPDATE` and `change: "removed"`. Opening the order list, the encounter orders, or the profile tab writes `VIEW`.
- The laboratory worklist at `/laboratory` lists lab orders, with STAT before urgent and routine. Filters are status and priority. A laboratory technician collects the specimen, which assigns the next accession number, stores the collection time and collector, and moves the order to In progress. The label page shows a Code 39 barcode of that accession and can be printed. Only a laboratory technician enters the result. The flag uses the reference range for the patient's sex and age group: inside the range is normal, outside it is high or low, and more than one full range-width beyond either end is critical. An unknown sex uses the wider of the female and male limits for that age group. The technician comment is stored on the result and is not copied into the audit log or the notification.
- A pathologist verifies the result, and that person must be different from the user who entered it. Verification sets the release time, stores the turnaround in minutes, and marks the order completed. A critical flag notifies the ordering doctor. Opening the alert list marks those rows read. Doctors can open the worklist and the alerts. They do not enter or verify results. Admin does not enter or verify results either.
- Collecting a specimen writes `CREATE` on `Specimen` with the order id and accession number. Saving a result writes `CREATE` or `UPDATE` on `LabResult` with the order id and flag. The first save of a linked reagent also writes `CREATE` on `StockMovement` with the order id. Verification writes `UPDATE` with the released status, flag, and turnaround. A critical notification writes `CREATE` on `Notification` with the order id and the doctor's user id. Opening the worklist or the alert list writes `VIEW`. Opening released results writes `VIEW` on `LabResult` with `scope: "released"`.
- The radiology status board at `/radiology` lists radiology orders in columns: Ordered, Scheduled, Arrived, Scanned, Reported, and Delivered. STAT is first in each column. The study page reads the patient from the master patient index. A radiologist books a modality room and a time slot; the same room cannot hold two overlapping slots. Arrival, scanning, and the report follow in that order. Scanning stores an image key and links to View images. The report starts from the exam template. Saving it keeps a draft. Only a radiologist can sign. Signing marks the study delivered, completes the order, and notifies the ordering doctor. The signed report opens as a PDF with the Teaching Hospital header, and View images sits beside that link once the exam has been scanned. Email report writes an audit row and does not send mail. Admin and the ordering doctor can open the board and the signed report. They do not schedule, scan, write, or sign.
- Scheduling writes `CREATE` on `RadiologyStudy` with the order id, room id, and status. Each later step writes `UPDATE` with the status. Saving a report writes `CREATE` or `UPDATE` on `RadiologyReport` with the order id and `DRAFT` or `FINAL`. The report text stays out of the audit row. A signed report writes `CREATE` on `Notification` with the order id and the doctor's user id. Email report writes `CREATE` on `RadiologyEmail` with the order id and the doctor's user id. Opening the board, a study, the alert list, the chart imaging section, or the PDF writes `VIEW`.
- A real PACS receives images over the DICOM network protocol and usually stores them in a server such as Orthanc. This course copy does not open a DICOM port. A radiologist uploads DICOM, JPG, or PNG files for an exam that has been scanned. The bytes are written under `storage/pacs`, which is gitignored. `dicom-parser` reads the DICOM header. The patient ID must match the patient's MRN, the modality must match the exam, and the image must be uncompressed grayscale. JPG and PNG files take the patient, modality, body part, and study date from the exam. The archive lists the study UID, patient, modality, body part, study date, series count, and image count.
- DICOM images open in Cornerstone, with zoom, pan, window/level, and scrolling through the series. JPG and PNG files use a plain canvas with the same controls. Opening an image writes `VIEW` on `PacsImage` with the study id and patient id. Opening the archive or an exam writes `VIEW` on `PacsStudy`. Storing images writes `CREATE` or `UPDATE` on `PacsStudy` with the study UID and the counts. The audit row does not include the file bytes or the national ID. Only a radiologist stores images. Doctors can view them. Admin can open the archive and does not upload.
- Clinical decision support is a rule list in `src/lib/cdss`. Each rule has an id, name, trigger, condition, severity (`info`, `warning`, or `critical`), message, and suggested action. Triggers are a medication order, a lab result, vital signs, opening a chart, and entering a diagnosis. Admin turns a rule on or off at `/cdss`. A doctor or nurse can open that page and cannot change the switch.
- Ordering a drug checks three rules. Drug allergy matches the allergen, the same drug class, and the related penicillin and cephalosporin classes. Drug interaction uses the seeded table of 15 pairs and can raise that hit to critical. Dose range checks paracetamol, ibuprofen, amoxicillin, and morphine. A child uses a mg/kg limit and needs a recorded weight. A released critical lab result, and an early warning score above the threshold, also appear before the order is saved.
- The adult early warning score alerts at 5 and is critical at 7. The pediatric score alerts at 3 and is critical at 5. At least two vital signs are required. Saving vital signs above the threshold opens a notice and keeps the card on the encounter. Opening the chart shows overdue vaccines by age, follow-up labs that were not ordered, critical results, and the early warning card. Asthma (`J45`), pneumonia (`J18`), and diabetes (`E10`, `E11`) show a short guideline card on the encounter.
- A warning or critical alert at the moment of ordering opens a popup. The order is saved only after a reason for each alert. The reason is stored on `CdssOverride`. The audit row is `CREATE` on `CdssOverride` with the rule id, patient id, order id, and severity. It does not include the reason text or the national ID. Turning a rule off writes `UPDATE` on `CdssRule` with `enabled`. Opening the rule list writes `VIEW` on `CdssRule`. A chart or encounter that has alerts writes `VIEW` on `CdssAlert` with the rule ids. Releasing a critical result, and saving vital signs above the threshold, write `CREATE` on `CdssAlert`.
- Pharmacy lives at `/pharmacy`. The formulary lists generic name, brand, class, form, strength, unit price, and the usable quantity in the pharmacy store. The worklist shows medication orders that are still Ordered or In progress, with STAT first. A recent list shows the last dispensed and rejected orders.
- Only a pharmacist verifies, dispenses, or rejects. Verification runs the decision-support checks again. A blocking alert needs a new reason, even when the doctor already gave one at order time. Verification moves the order to In progress. Dispensing is allowed only after verification. The quantity is a whole number from 1 to 1000. Dispensing issues that quantity from the pharmacy store, earliest expiry first, and skips expired batches. The order is then completed, and a drug charge is posted. The price list supplies the unit amount when that drug has a row; otherwise the formulary unit price is used. An inpatient order also gets administration times for the next 24 hours. A pharmacist can reject an order that has not been dispensed, and the reason is stored on the fill.
- The medication administration record at `/pharmacy/mar` lists admitted patients who have a dispensed medication. A nurse records each dose with the time it was given. A dose more than 60 minutes late, and not yet recorded, is shown as missed. The admission page links to that record for roles that can open Pharmacy.
- A pharmacist, doctor, nurse, or admin can open the worklist, the formulary, and the administration record. A nurse does not verify, dispense, or reject. A doctor does not either. Accountants cannot open Pharmacy.
- Verifying or rejecting writes `CREATE` or `UPDATE` on `PharmacyFill` with the order id, patient id, and status. The rejection reason stays off the audit row. Dispensing writes `CREATE` on `StockMovement` with the quantity and the fill id, and `CREATE` on `Charge` with the patient id, amount, service code, and source. Opening the worklist writes `VIEW` on `PharmacyFill`. Opening the formulary writes `VIEW` on `FormularyDrug`. Opening the administration list or one admission writes `VIEW` on `MarDose`. Recording a dose writes `UPDATE` on `MarDose` with `change: "given"`. Opening the patient Billing tab writes `VIEW` on `Invoice` with `scope: "patient"`. Those rows do not store the national ID.
- The first time a laboratory technician saves a result, a reagent linked to that test is issued from the laboratory store, earliest expiry first. Editing the result does not issue it again. A test with no linked reagent does not change stock. If the laboratory store does not have enough usable reagent, the result is not saved.
- Inventory lives at `/inventory`. Admin and the inventory manager can open it. They maintain the item master, stores, suppliers, purchase orders, and the equipment register. They receive goods, issue to a department, transfer between stores, and adjust a batch. The alerts page lists usable stock below the reorder level, batches expiring within 90 days, expired batches that still have quantity, and devices whose maintenance date is within 30 days or already past.
- A purchase order is created for one supplier. Each line is an item from that supplier. Receiving posts the batch into the chosen store and updates the received quantity. The stock history lists receipts, issues, transfers, and adjustments, including automatic pharmacy and laboratory issues.
- Opening the alerts, item list, an item, the stores, the history, the suppliers, a purchase order, or the equipment register writes `VIEW`. Creating an item, supplier, store, purchase order, stock movement, or device writes `CREATE`. Changing a reorder level, purchase-order status, or device writes `UPDATE`. The audit row stores ids, category, status, and quantity. It does not store the movement note or a national ID. Running the seed again refreshes names and reorder levels and does not reset batch quantities that already exist.
- Billing lives at `/billing`. Only an accountant or an admin can open it. The price list is edited there. An invoice shows its lines, discount, tax, total, insurer share, patient share, payments, and balance. Discount cannot exceed the subtotal. Tax is a percent from 0 to 100 and starts at 0. The insurer share is the total after discount and tax, multiplied by the payer’s coverage percent. The patient share is the rest. Payments and refunds apply to the patient share. A payment cannot exceed the balance, and a refund cannot exceed the net amount paid. Procedures are added by the accountant; there is no procedure order. Discount, tax, payer, and new lines stay fixed once a claim leaves draft. The invoice opens as a PDF with the Teaching Hospital header, the patient name, and the MRN. The PDF does not include the national ID.
- A claim starts as Draft and is submitted, then approved or rejected. An approved claim can be marked paid. Rejection needs a reason of 3 to 500 characters. That reason stays on the claim. The audit row stores only the status. The billing page shows today’s cash by method, revenue by department and by service for charges posted today, outstanding patient balances, and claim counts. Open claims are the ones still Draft, Submitted, or Approved.
- Saving a price writes `UPDATE` on `ServicePrice` with the amount. Creating an invoice writes `CREATE` with the invoice number. Changing discount, tax, or payer writes `UPDATE` on `Invoice`. A receipt writes `CREATE` on `Payment` with the amount, method, and kind. A claim writes `CREATE` or `UPDATE` on `InsuranceClaim` with the status. Opening the reports, the invoice list, an invoice, or the PDF writes `VIEW`. Opening the price list writes `VIEW` on `ServicePrice`. Opening the payer list writes `VIEW` on `Payer`. Those rows do not store a rejection reason, a receipt note, or a national ID.
- HR lives at `/hr` for an HR officer or an admin. Staff, the weekly roster, attendance, every leave request, payroll, job postings, and training are on that module. Each signed-in user opens `/me` for their own payslips and leave requests. A department head also sees pending leave for their department there and can approve or reject it. An admin can decide any request. Nobody decides their own leave. The HR officer can file leave for someone else and can see every request. Approve and reject stay with the department head or an admin.
- The roster is one department and one week, Monday through Sunday, in morning, evening, and night slots. A person on two slots the same day is flagged and the shifts are kept. Attendance supplies the overtime hours used by payroll. A monthly run uses basic salary plus allowances plus overtime, minus the deductions entered for that run and minus unpaid emergency leave. The run page totals net pay by department. Each payslip opens as a PDF with the Teaching Hospital header, the employee name, staff number, department, job title, and the pay lines. The PDF does not include a license number.
- Recruitment stores an open posting, applicants, and the interview stage. Hiring creates the employee record and does not create a login. Training stores courses, attendance, and certificates. The HR home page warns when a license or a mandatory certificate expires within 30 days, and when a doctor or nurse has no record of a mandatory course such as CPR/BLS. Creating or editing an employee writes `CREATE` or `UPDATE` with the staff number and department. The audit row does not store the license number, qualifications, or salary. Leave writes `CREATE` with the type and the day count, and `UPDATE` with the decision. The reason stays off the audit row. A payroll run writes `CREATE` with the year and month. A payslip PDF writes `VIEW`. Running the seed again does not overwrite salary, allowances, a license, or training that already exists.
- FHIR mapping stays inside the EMR module. Conditions come from diagnoses and the problem list. Observations come from encounter vitals and from lab results that have been released. Medication requests come from the chart medication list and from medication orders. Diagnostic reports come from released lab results and from signed imaging reports. Imaging studies come from the local archive and do not include file paths. Draft reports and results that are not released stay off the API. Writes to `/api/fhir` return 405. The demo bearer token is `FHIR_ACCESS_TOKEN` in `.env`, with the example value `course-fhir-demo-token`.
- The care workflows live in `src/lib/workflows`. Each allowed move is an edge. `recordStep` writes a `WorkflowEvent` with the user and the time, and it refuses a move whose previous step is missing. The outpatient steps are register, book, check-in, consult, orders, results, billing, and payment. Check-in is required before the consultation. Orders and results are recorded when they happen. The consultation fee is still posted when the visit is completed. The inpatient steps are admit, bed, orders, MAR, discharge summary, final bill, and discharge. A stay with a medication order cannot be discharged until a dose is recorded. Lab moves ordered, collected, result entered, then verified. Radiology moves ordered, scheduled, arrived, scanned, reported, then delivered. Cancel and no-show are side exits from the early visit steps. Cancel is also a side exit from an order that is still ordered.
- `/journey/appointments/[id]` and `/journey/admissions/[id]` show the steps in a horizontal line. A finished step shows who did it and when. The current step is marked. A path the visit did not take is marked not needed. The journey link sits on today’s clinic list, the doctor’s queue, and the admission.
- `/inbox` is the task list for the signed-in role. A laboratory technician sees new lab orders. A pathologist sees results waiting for verification. A radiologist sees imaging that is not delivered. A doctor sees checked-in visits and completed results, and can mark a result reviewed. A nurse sees medication doses that are due. Reception sees today’s visits that are still booked. A pharmacist sees medication orders that are not dispensed. An accountant sees invoices with a patient balance. The top bar links to the inbox.
- The same four workflows are drawn in `docs/workflows.md` as BPMN-style Mermaid diagrams: start and end events, tasks, and exclusive gateways.
- Reports live at `/reports`. Every signed-in role can open it. Admin sees every section. A doctor or nurse sees the hospital overview, clinical measures, and operations. A laboratory technician or pathologist sees lab turnaround and critical results. A radiologist sees imaging turnaround. Reception sees the overview and operations. An accountant sees finance. An inventory manager sees stock. A pharmacist sees medicine stock. An HR officer sees staff, leave, and licenses. The date range defaults to the current month and can be narrowed to today. Each table has a CSV link and an Excel link. Opening the dashboard writes `VIEW` on `Report` with the dates and the section names. Export writes `VIEW` with the table id and the format. Those rows do not store a diagnosis, a result value, a license number, or a national ID.
- Hospital overview counts distinct patients with a visit, an appointment that was not cancelled, or an admission in the range, plus admissions, discharges, average daily bed occupancy, emergency encounters, and outpatient encounters. Clinical counts ICD-10 diagnoses on encounters in the range, average lab turnaround from the stored minutes, radiology minutes from order to delivery, and critical lab flags. Decision-support alerts are the stored critical-result and early-warning events. The override rate is overrides divided by those alerts plus overrides. Operations uses discharged stays for the average length of stay, a daily occupancy trend, and the no-show share of appointments that already started and were not cancelled. Finance sums charges in the range by department and by month. Outstanding balances are unpaid patient shares now. Claim rejection uses claims created in the range. Inventory values quantity still on hand, usable stock below the reorder level, and batches expiring within 90 days. HR counts active staff by department, approved leave that overlaps the range, and licenses due within 30 days.
- Public health lives at `/public-health` for a doctor, a nurse, or an admin. The page shows counts only. It does not show a name, a medical record number, a national ID, a phone number, or a street address.
- `Area` stores one latitude and longitude for a governorate, a city, or a district. Those points are centroids for the map, not home addresses. A case is drawn on the matching area. A city match is used when the district is not in the catalog, and the governorate match is used when the city is not in the catalog. An area that is not in the catalog is counted in the table and is not placed on the map.
- The map is Leaflet on OpenStreetMap tiles. Each area with cases in the selected dates is one circle. The circle is larger when the count is higher. Filters are an ICD-10 group (the first three characters, such as `J18` or `A09`), an age group, and a date range. The default range is the last 35 days.
- A notifiable disease is a row in `NotifiableDisease` with an ICD-10 prefix. The seeded list is infectious gastroenteritis (`A09`), tuberculosis (`A15`), whooping cough (`A37`), acute hepatitis B (`B16`), chronic viral hepatitis (`B18`), HIV disease (`B20`), malaria (`B54`), and pneumonia (`J18`). Saving a matching diagnosis writes a `CaseReport` with the disease, the code, sex, age group, governorate, city, district, and the encounter date. The report does not copy the patient id into the audit row. Removing the diagnosis sets `deletedAt` on the diagnosis and withdraws the case report the same way, so the map and the list drop that case. The diagnosis row stays. The list exports as CSV or as a FHIR collection of Condition resources. The FHIR patient is contained, has sex and an age-group extension, and an address of state, city, and district only.
- An outbreak alert is a notifiable disease in one area where this week's cases are greater than twice the weekly average of the previous 28 days. A disease with no cases in those 28 days alerts on the first case this week, because twice a zero average is zero. Opening the page writes `VIEW` on `CaseReport` with the dates and the filters. Export writes `VIEW` with the format. Those rows do not store a name or a national ID.
- Admin at `/admin` is the user directory, with a link to `/admin/audit`. Activating an account clears a sign-in lock. The sidebar modules are available.
- `node scripts/backup.mjs` copies the SQLite database and the PACS files into `backups/`. Those copies stay off git.
