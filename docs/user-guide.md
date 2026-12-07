# User guide

Teaching Hospital is the course hospital. Every demo account uses the password `Password123!`. These accounts exist only in the local database created by `npm run db:seed` or `npm run db:reset-demo`.

Sign in at `/login`. The top bar shows your name and role, a patient search box when your role can open Patients, Inbox, My record, and Sign out. The sidebar lists only the modules your role can open. A page outside that list goes to Access denied.

After 15 minutes without a request you are signed out. Five wrong passwords lock that account for 15 minutes. Ten sign-in attempts from the same browser in one minute are refused for a minute. Sign out between roles when you are demonstrating, and leave a short gap if the limit appears.

| Person | Email | Role |
| --- | --- | --- |
| Hospital Admin | admin@hospital.test | Administrator |
| Attending Doctor | doctor@hospital.test | Doctor |
| Ward Nurse | nurse@hospital.test | Nurse |
| Laboratory Technologist | lab@hospital.test | Laboratory technician |
| Pathologist | pathologist@hospital.test | Pathologist |
| Staff Radiologist | radiologist@hospital.test | Radiologist |
| Staff Pharmacist | pharmacist@hospital.test | Pharmacist |
| Front Desk Receptionist | receptionist@hospital.test | Receptionist |
| Hospital Accountant | accountant@hospital.test | Accountant |
| HR Officer | hr@hospital.test | HR officer |
| Inventory Manager | inventory@hospital.test | Inventory manager |

The attending doctor is already the clinician on the seeded charts, so that account can open `MRN-000001` through `MRN-000060` without a break-glass reason. A doctor who opens someone else’s patient is asked for a reason first. The reason is visible later to the administrator on the audit page.

## Receptionist

Opens Patients, Appointments, Admissions, and Reports.

Register a patient from Patients, then New patient. The medical record number is assigned. A matching national identifier, or the same name and date of birth, shows a warning. You can open the existing chart or save anyway.

Book a visit from Appointments, then Book. Choose the department, the doctor, an open slot that has not started, and the patient. Today’s list is where you check a booked patient in, cancel, or mark a no-show. Clinic hours for the seeded doctor are weekdays 09:00–13:00 in Emergency Medicine. You can change any doctor’s hours under Schedules.

You can admit, transfer, and discharge from Admissions, and you can record or withdraw sharing consent from the patient overview. You do not write the clinical note, enter results, or open Billing.

## Doctor

Opens Patients, the chart, Appointments, Admissions, Orders, Laboratory, Radiology, PACS, decision support, Pharmacy, Public health, and Reports.

My patients today lists your queue. Start consultation only after reception has checked the patient in. On the encounter, write the note and the ICD-10 diagnoses, and place laboratory, radiology, and medication orders. A warning or critical alert asks for a reason before the order is saved. Add allergies and the medication list on the chart. Those entries are what the later allergy and interaction checks read.

You can view the laboratory worklist, signed imaging, and the image viewer. You do not enter laboratory results, sign imaging reports, or dispense medicines. Inbox shows checked-in visits and results you can mark reviewed. The top bar shows unread critical results and signed reports when you have them.

Decision support at CDSS lists the rules. You can read them. An administrator turns them on or off. Public health shows area counts and outbreak alerts, with no patient names.

Opening a seeded chart you already attend does not ask for a reason. Opening a patient who has no encounter, appointment, admission, or order under your name asks for one.

## Nurse

Opens Patients, the chart, Appointments, Admissions, Orders, decision support, Pharmacy, Public health, and Reports.

On an encounter, enter vital signs. Body mass index is calculated. You can maintain allergies, immunizations, and the problem list. You can read orders and cannot place them.

Admit from Admissions, then Admit. Choose the patient, the attending doctor, the diagnosis, and a free bed. Transfer uses the admission page. Discharge asks for the diagnosis, the treatment, the medicines to go home with, and the follow-up. If a dispensed inpatient medicine has no recorded dose, discharge waits until you record one on the medication administration record. The bed then goes to cleaning. From the bed board you can mark a cleaning bed available.

Pharmacy, then Medication record, lists admitted patients with dispensed medicines. Record the time each dose was given. A dose more than an hour late is marked missed until you record it.

## Laboratory technician

Opens Patients, Laboratory, and Reports.

Laboratory is the worklist. Open the order, choose Collect specimen, and print the accession label if you need it. The label page links back to the order. Enter the value and save. The flag is normal, low, high, or critical for that patient’s sex and age group. You cannot verify your own result. A test that uses a reagent will not save when the laboratory store does not have enough usable stock. White blood cells have no reagent, so that result does not move stock.

## Pathologist

Opens Laboratory and Reports.

Open a result that a technician has saved. Verify and release. You must be a different user from the person who entered the value. Release completes the order. A critical value notifies the ordering doctor. Doctors can then see the result on the chart.

## Radiologist

Opens Patients, Radiology, PACS, and Reports.

The radiology board is ordered, scheduled, arrived, scanned, reported, and delivered. On a study, book a room and a slot, record arrival, record the scan, then write the report from the template. Only you can sign. Signing delivers the study and notifies the ordering doctor. The signed report opens as a PDF.

After the scan, View images accepts a DICOM, JPEG, or PNG upload. DICOM files must carry this patient’s medical record number and the exam modality. JPEG and PNG files use the exam’s patient and modality. Doctors can view the images after they are stored.

## Pharmacist

Opens Patients, Pharmacy, and Reports.

The formulary shows each medicine and the usable pharmacy quantity. The worklist lists medication orders still to verify. Verify runs the allergy, interaction, and dose checks again. A blocking alert needs a reason even when the doctor already gave one. Then dispense a whole-number quantity, or reject the order with a reason. Dispensing reduces pharmacy stock, earliest expiry first, completes the order, and posts the charge. An inpatient order also gets doses for the next 24 hours, which the nurse records.

## Accountant

Opens Billing and Reports.

You do not open the patient index. Invoices are under Billing. Open the patient’s invoice from the list. The page shows lines, discount, tax, the insurer share, the patient share, and the balance. Enter a receipt for the patient share. Cash and card are labels. A refund cannot exceed what has been paid.

Submit a claim when a payer is on the invoice, then approve, reject, or mark it paid. Rejection needs a reason, which stays on the claim. The billing home page shows today’s takings, revenue, outstanding balances, and claim counts. Invoice PDF includes the name and the medical record number and leaves out the national identifier.

You can change prices. A price an accountant has saved is left as it is when the demo data is seeded again.

## HR officer

Opens HR and Reports. My record shows your own payslips and leave.

Staff lists employees, licences, and pay inputs. The roster is one department and one week, with morning, evening, and night slots. Attendance stores present, absent, or late, and overtime hours. Leave can be filed for someone else. Approve and reject stay with the department head or an administrator, and nobody decides their own request.

Payroll runs one month at a time. Net pay is basic salary plus allowances plus overtime, minus deductions and unpaid emergency leave. Each payslip opens as a PDF.

Recruitment keeps postings and applicants. Hiring creates the employee record and does not create a login. Training stores courses and certificates. The HR home page lists licences and mandatory certificates due within 30 days.

## Inventory manager

Opens Inventory and Reports.

Items, stores, suppliers, purchase orders, and equipment are separate pages. Receive goods against a purchase order, issue stock to a department, transfer between stores, or adjust a batch. Medicines and reagents need an expiry date. Alerts show low stock, batches expiring within 90 days, expired quantity, and devices due for maintenance.

Stock history includes the automatic lines from pharmacy dispensing and from laboratory reagents. You do not open the patient chart.

## Administrator

Opens every module, including Admin.

Admin is the user directory. You can deactivate an account, and you cannot deactivate yourself. Activating an account clears a sign-in lock. Audit lists the latest events and can be filtered by user, medical record number, action, and date. Break-glass rows are highlighted there, and the reason is visible to you.

You can turn decision-support rules on or off. You do not enter laboratory results, sign imaging reports, or dispense medicines. You are not asked for a break-glass reason.

## Reports for every role

Reports is on every signed-in account. The date range defaults to the current month.

| Role | Sections |
| --- | --- |
| Administrator | All sections |
| Doctor and nurse | Hospital overview, clinical measures, operations |
| Receptionist | Overview and operations |
| Laboratory technician and pathologist | Laboratory turnaround and critical results |
| Radiologist | Imaging turnaround |
| Pharmacist | Medicine stock |
| Accountant | Finance |
| Inventory manager | Stock |
| HR officer | Staff, leave, and licences |

Each table has a CSV link and an Excel link.
