# Hospital Information System

Course report for Biomedical Information Systems. Teaching Hospital is the name on the screen. The living technical notes are in [PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md). How to sign in is in [user-guide.md](user-guide.md). A timed presentation is in [demo-script.md](demo-script.md).

## 1. Introduction

A hospital information system (HIS) is the set of records and work queues a hospital uses to care for patients and to run the organisation around that care. It keeps one identity for each person, the clinical chart, the orders that leave the consultation, the results that come back, the bed the person occupies, and the bill, the stock, and the staff that make the episode possible.

The aims of this system are:

- Give each patient one medical record number and one chart inside this hospital.
- Carry an order from the doctor to the laboratory, the radiology department, or the pharmacy, and bring the verified result back to the chart.
- Support the decision at the moment of ordering, with allergy, interaction, dose, early-warning, and guideline checks.
- Exchange a consented summary with another facility in a standard form.
- Run the non-clinical work that a hospital cannot separate from care: appointments, beds, billing, stock, and staff.
- Show population counts on a map without publishing who the patients are.
- Leave an audit trail of who opened or changed a sensitive record.

The system is a course implementation. It is complete enough to walk one patient from registration to discharge. It is not a production hospital system. The limits are in the last section.

## 2. System architecture

The browser talks to one Next.js application. A request gate reads the session token before a page opens. Each module owns its screens and its rules. Shared code is limited to the database client, sign-in, the audit helper, the role map, the decision-support rules, and the workflow steps.

```mermaid
flowchart TB
  browser[Browser]
  proxy["Request gate<br/>src/proxy.ts"]
  shell["Signed-in shell<br/>sidebar and top bar"]

  subgraph medical [Medical modules]
    mpi[Patients]
    emr[EMR and FHIR]
    schedule[Appointments]
    beds[Admissions]
    cpoe[Orders]
    lis[Laboratory]
    ris[Radiology]
    pacsMod[PACS]
    cdss[CDSS]
    pharmacy[Pharmacy]
    ph[Public health]
  end

  subgraph admin [Administrative modules]
    billing[Billing]
    inventory[Inventory]
    hr[HR]
    reports[Reports]
    users[Admin and audit]
  end

  auth[NextAuth JWT]
  engine["CDSS rules and workflow steps"]
  prisma[Prisma]
  db[(SQLite)]
  files["storage/pacs"]
  fhir["Read-only FHIR R4 API"]
  map[OpenStreetMap tiles]

  browser --> proxy --> shell
  shell --> medical
  shell --> admin
  proxy --> auth
  medical --> engine
  admin --> prisma
  medical --> prisma
  prisma --> db
  pacsMod --> files
  fhir --> prisma
  ph --> map
```

Sign-in uses a credentials form and a JWT. The token carries the user id, role, department, and the time of the last request. After 15 minutes without a request the token is treated as signed out. Pages check the role again even after the gate has allowed the request.

## 3. Medical components

### EMR

The electronic medical record is this hospital’s chart for one person. It holds encounters, the clinical note, vital signs, diagnoses, the medication list, allergies, immunizations, history, and problems. Released laboratory results and signed imaging reports appear on the chart. Draft results and unsigned reports stay off it. Removing a diagnosis, medication, allergy, immunization, or problem sets a deletion time and keeps the previous values in a revision row.

An encounter is one visit: outpatient, inpatient, or emergency. The doctor writes the note, assessment, plan, and ICD-10 diagnoses. The nurse writes vital signs. Body mass index is calculated from weight and height.

### EHR

The electronic health record, in the lecture’s sense, is a person’s data collected across settings. In this project the EHR is the local chart plus records exchanged in FHIR R4. Export downloads one collection for a patient who has agreed to share. Import stores another facility’s bundle as external records and does not overwrite the local encounters or orders. The timeline shows both, with a badge for Teaching Hospital or for the source facility. Sharing stays off until someone records consent. The API is described under Interoperability.

### LIS

The laboratory information system is the worklist at Laboratory. A doctor orders a test on an encounter. A laboratory technician collects the specimen, prints a Code 39 accession label, and enters the value. The flag compares that value with the reference range for the patient’s sex and age group. A pathologist, who must be a different person from the technician, verifies and releases the result. A critical flag notifies the ordering doctor. The released result then appears on the chart. The first save of a result can issue a linked reagent from the laboratory store.

### RIS

The radiology information system is the status board at Radiology. Columns follow the study: ordered, scheduled, arrived, scanned, reported, and delivered. A radiologist books a room and a time, records arrival and scanning, writes a structured report from the exam template, and signs it. Signing completes the order, notifies the ordering doctor, and opens a PDF. “Email report” records an audit row and does not send mail.

### PACS

Picture archiving keeps the images for a scanned exam. A radiologist uploads DICOM, JPEG, or PNG files. DICOM headers are checked for the medical record number, the modality, and an uncompressed grayscale image. JPEG and PNG files take the patient and the exam from the order. Files stay on this machine under `storage/pacs`. Images open in a viewer with zoom, pan, and window controls. A production PACS would receive images over the DICOM network, often into a server such as Orthanc. This course copy does not open a DICOM port.

### CDSS

Clinical decision support is a fixed list of rules. At a medication order the rules check drug allergy, drug–drug interaction, and dose range, including a child’s milligram-per-kilogram limit. A released critical laboratory result and an early-warning score from the vital signs can also block the order until the clinician records a reason. Opening the chart shows overdue vaccines, follow-up laboratory tests, and the early-warning card. Asthma, pneumonia, and diabetes show a short guideline on the encounter. An administrator can switch a rule off. The reason for an override is stored and is kept out of the audit details.

### Pharmacy

The formulary lists each medicine, its class, form, strength, price, and the usable quantity in the pharmacy store. The pharmacist worklist verifies a medication order, which runs the decision-support checks again, then dispenses a quantity or rejects the order with a reason. Dispensing takes stock from the earliest usable batch, completes the order, and posts a drug charge. An inpatient order also receives administration times for the next 24 hours. Nurses record each dose on the medication administration record. A dose more than 60 minutes late is shown as missed until it is recorded.

## 4. Non-medical components

### Scheduling

Appointments hold the clinic diary. Each doctor has hours for a clinical department and a weekday. The seeded attending doctor works in Emergency Medicine on weekdays from 09:00 to 13:00, in 20-minute slots. Reception books a future slot, checks the patient in, and can cancel or mark a no-show. The doctor starts the consultation only after check-in. That opens the outpatient encounter. Completing the visit posts the consultation charge.

### Admissions

Admissions and beds cover the inpatient stay. The census shows occupancy. The bed board colours each bed as available, occupied, cleaning, or maintenance. Admit picks a patient, a doctor, a diagnosis, and a free bed, and opens an inpatient encounter. Transfer keeps the history of beds and sends the vacated bed to cleaning. Discharge stores the summary, posts the bed-days, and sends the current bed to cleaning. A stay that has a dispensed medication cannot be discharged until a nurse records a dose. An unpaid balance is shown as a warning, and discharge still completes.

### Billing and accounting

Billing keeps the price list, invoices, receipts, and insurance claims. A visit invoice collects the consultation, laboratory, and radiology charges for one encounter. A drug charge is added when the pharmacy dispenses. An admission invoice collects bed-days and any charges on the inpatient encounter. Discount is capped at the subtotal. Tax is a percent of the remainder. The insurer share is that total times the payer’s coverage percent, and the patient pays the rest. Receipts are cash or card labels. A claim moves from draft to submitted, then to approved, rejected, or paid. The billing home page totals today’s cash, revenue, outstanding balances, and claim counts.

### Inventory and supply chain

Inventory keeps items, stores, batches, suppliers, purchase orders, and the equipment register. Categories are medicines, consumables, devices, and laboratory reagents. Issues and transfers take the earliest expiry and skip expired batches. Pharmacy dispensing and the first laboratory result for a linked reagent write those movements automatically. Alerts list stock below the reorder level, batches expiring within 90 days, expired quantity, and devices whose maintenance date has passed or is due within 30 days.

### HR

Human resources keeps the staff record, the weekly roster, attendance, leave, payroll, recruitment, and training. Each person with a login can open My record for their own payslips and leave. A department head decides pending leave for that department. Payroll for a month is basic salary plus allowances plus overtime, minus deductions and unpaid emergency leave. Overtime uses a flat 160-hour month. Hiring an applicant creates an employee and does not create a password. The HR home page warns when a licence or a mandatory certificate is due within 30 days.

Reports sit beside these modules. Every role can open the dashboard and sees the sections that match their work. An administrator sees all of them. Each table exports to CSV or Excel.

## 5. Database

SQLite holds the operational data through Prisma. The diagram shows the main records and how they connect. Column-level notes for every model are in [PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md).

```mermaid
erDiagram
  Department ||--o{ User : employs
  Department ||--o{ Ward : contains
  Department ||--o{ Employee : staffs
  User ||--o| Employee : "may link"
  User ||--o{ Appointment : "sees as doctor"
  User ||--o{ Encounter : attends
  User ||--o{ AuditLog : performs

  Patient ||--o{ Encounter : has
  Patient ||--o{ Appointment : books
  Patient ||--o{ Admission : stays
  Patient ||--o{ Order : receives
  Patient ||--o{ Allergy : lists
  Patient ||--o{ ExternalRecord : imports
  Patient ||--o{ CaseReport : "may notify"

  Encounter ||--o{ Diagnosis : records
  Encounter ||--o{ Order : places
  Diagnosis }o--|| Icd10Code : uses
  Appointment |o--o| Encounter : "starts consult"

  Order ||--o| Specimen : collects
  Order ||--o| LabResult : results
  Order ||--o| RadiologyStudy : schedules
  Order ||--o| PharmacyFill : fills
  RadiologyStudy ||--o| RadiologyReport : reports
  RadiologyStudy ||--o| PacsStudy : archives
  PacsStudy ||--o{ PacsSeries : contains
  PacsSeries ||--o{ PacsImage : stores

  Ward ||--o{ Bed : has
  Admission ||--o{ BedStay : occupies
  Bed ||--o{ BedStay : used
  Admission ||--o{ MarDose : administers

  Encounter ||--o| Invoice : "visit bill"
  Admission ||--o| Invoice : "stay bill"
  Invoice ||--o{ InvoiceLine : lists
  Invoice ||--o{ Payment : receives
  Invoice ||--o| InsuranceClaim : claims
  Charge ||--o| InvoiceLine : copies

  Employee ||--o{ Payslip : earns
  PayrollRun ||--o{ Payslip : includes
  InventoryItem ||--o{ StockBatch : stocks
  Store ||--o{ StockBatch : holds
  PurchaseOrder ||--o{ PurchaseLine : orders
```

Identifiers are cuid strings. The medical record number, accession number, invoice number, receipt number, staff number, and purchase-order number are assigned by the application. Clinical deletions use `deletedAt` on the chart entries and on case reports. Charges, fills, and stock batches use ordinary deletes where the workflow says the row should go.

## 6. Workflows

Each journey is a list of allowed steps. A later step is refused until an earlier step is recorded, with the user and the time. The same diagrams are in [workflows.md](workflows.md).

The outpatient visit runs register, book, check-in, consult, then orders and results when they exist, then billing and payment. Cancel and no-show leave the early steps. The consultation fee is posted when the visit is completed, including when results are still outstanding.

```mermaid
flowchart LR
  start([Start]) --> register[Register]
  register --> book[Book]
  book --> checkin[Check in]
  checkin --> consult[Consult]
  consult --> orders[Orders]
  orders --> results[Results]
  consult --> billing[Billing]
  orders --> billing
  billing --> payment[Payment]
```

The inpatient stay runs admit, bed, optional orders and medication administration, the discharge summary, the final bill, and discharge.

```mermaid
flowchart LR
  start([Start]) --> admit[Admit]
  admit --> bed[Bed]
  bed --> orders[Orders]
  orders --> mar[MAR]
  bed --> summary[Discharge summary]
  mar --> summary
  summary --> bill[Final bill]
  bill --> discharge[Discharge]
```

A laboratory order runs ordered, collected, result entered, and verified. A radiology order runs ordered, scheduled, arrived, scanned, reported, and delivered. Either order can be cancelled while it is still ordered.

The inbox at `/inbox` lists the step waiting for the signed-in role: today’s booked visits, checked-in patients, new lab orders, results to verify, imaging still in progress, medication orders to dispense, doses that are due, and invoices with a balance. The journey page for a visit or a stay shows who completed each step.

## 7. Interoperability

Other systems read this hospital through a FHIR R4 API at `/api/fhir`. The caller sends `Authorization: Bearer` with the token in `FHIR_ACCESS_TOKEN`. The API publishes Patient, Encounter, Condition, Observation, MedicationRequest, AllergyIntolerance, Immunization, DiagnosticReport, and ImagingStudy. Search other than Patient requires a patient. A patient who has not consented is refused. Results that are not released, and imaging reports that are not signed, are left out. Writes return HTTP 405.

From the chart, Export patient summary downloads one FHIR bundle for a consented patient. Import from another facility accepts a bundle whose patient matches this chart by medical record number, national identifier, or patient id. The source facility cannot be Teaching Hospital. Imported rows stay in `ExternalRecord` and appear on the timeline beside the local events.

Public-health export can also emit a FHIR collection of Condition resources. Those resources carry sex, an age-group extension, and an address of governorate, city, and district. They do not carry a name or a street.

## 8. Security

Confidentiality rests on the role map. The request gate and the page both check it. Billing, human resources, and inventory cannot open the patient index. A doctor who opens a patient they are not already treating must enter a reason. That break-glass reason is stored for an administrator and is not copied into the audit details. Nurses and administrators are not asked.

Integrity checks inputs before they are saved. The specimen barcode is drawn as SVG. Chart entries are soft-deleted so a later audit can still see that the row existed. Passwords are bcrypt hashes. A failed sign-in always shows the same message. Five wrong passwords lock the account for 15 minutes. Ten sign-in attempts from one address in a minute are refused. That counter lives in the server process.

Availability of the file itself is a local copy. `node scripts/backup.mjs` copies the database and the image folder into `backups/`. Those copies are not committed.

The audit log records create, update, view, and sign-in events. It stores identifiers, status, and field names. It does not store passwords, national identifiers, clinical notes, override reasons, rejection reasons, licence numbers, or salary figures.

## 9. Public health and GIS

Public health is a count of notifiable diagnoses by area. Saving a matching ICD-10 code writes a case report with sex, age group, governorate, city, district, and the encounter date. Withdrawing the diagnosis withdraws the case. The seeded list covers infectious gastroenteritis, tuberculosis, whooping cough, acute hepatitis B, chronic viral hepatitis, HIV disease, malaria, and pneumonia.

The map is Leaflet on OpenStreetMap. Each area is a stored centroid, not a home address. A circle is larger when the count is higher. Filters are the ICD-10 group, the age group, and the dates. The default window is 35 days. An outbreak alert fires when this week’s cases of one disease in one area are greater than twice the weekly average of the previous 28 days. A disease with no cases in those 28 days alerts on the first case this week.

The fictional clinic includes five gastroenteritis cases in Cairo, Nasr City, during the current week, which is enough for that alert. Names, medical record numbers, and street addresses are not on this page.

## 10. Limitations and future work

This build is a teaching system. The choices below are deliberate simplifications.

- The database is a single SQLite file on one machine.
- Images are files on disk. There is no DICOM network node and no Orthanc archive.
- “Email report” writes an audit row and does not send mail.
- The FHIR API is read-only. There is no HL7 v2 feed and no national health-information exchange.
- The sign-in rate limit and the idle timeout live in this process. They are not shared across several servers.
- Break-glass is asked of the doctor role.
- The specimen barcode is a drawing, not a printer language.
- Cash and card are receipt labels. There is no card network.
- Payroll overtime uses a 160-hour month, and only approved emergency leave is unpaid.
- Decision support is a fixed rule list, not a maintained guideline engine.
- The map uses area centroids and counts.
- A recorded workflow step leaves earlier side exits open in the step list. The appointment status check still refuses an illegal status change.
- Clinic hours in the seeded diary end at 13:00, so a same-day booking after that time needs the hours extended first.
- The browser tests cover the outpatient journey through payment, and admission through discharge. Radiology, pharmacy, inventory, human resources, FHIR, break-glass, and public health are covered by the application and by this report, and they are not in the automated browser run.

Future work for a real deployment would move the database to a server engine, put images on a DICOM archive, send the radiology report through a mail gateway, accept FHIR writes under the same consent rule, and share the session store across more than one application process.
