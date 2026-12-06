# Care workflows

These diagrams follow the BPMN idea of a start event, tasks, an exclusive gateway, and an end event. Mermaid draws the shapes. The running system uses the same steps. A task can start only when an incoming arrow is already done, so a later step cannot be skipped.

The outpatient visit splits after the consultation. Orders and results are one path. The consultation fee is posted on the billing path when the visit is completed, including when results are still outstanding. A visit with no orders leaves the orders path unused.

## Outpatient visit

```mermaid
flowchart LR
  start([Start]) --> register[Register]
  register --> book[Book]
  book --> checkin[Check in]
  checkin --> consult[Consult]
  book --> cancel[Cancel]
  book --> noshow[No-show]
  checkin --> cancel
  checkin --> noshow
  consult --> cancel
  consult --> gate{Orders placed?}
  gate -->|Yes| orders[Orders]
  orders --> results[Results]
  gate -->|No| billing[Billing]
  consult --> billing
  orders --> billing
  results --> done([End])
  billing --> payment[Payment]
  payment --> done
  cancel --> stop([Stopped])
  noshow --> stop
```

## Inpatient stay

Admission assigns the bed in the same step as admit. Medication orders have to be given on the MAR before discharge. A stay with no medication orders goes from orders, or from the bed when no order was placed, to the discharge summary. The summary, the final bill, and discharge are recorded in that order.

```mermaid
flowchart LR
  start([Start]) --> admit[Admit]
  admit --> bed[Bed]
  bed --> gate{Orders placed?}
  gate -->|Yes| orders[Orders]
  orders --> meds{Medication?}
  meds -->|Yes| mar[MAR]
  mar --> summary[Discharge summary]
  meds -->|No| summary
  gate -->|No| summary
  summary --> bill[Final bill]
  bill --> discharge[Discharge]
  discharge --> stop([End])
```

## Lab order

```mermaid
flowchart LR
  start([Start]) --> ordered[Ordered]
  ordered --> collected[Collected]
  collected --> resulted[Result entered]
  resulted --> verified[Verified]
  verified --> stop([End])
  ordered --> cancelled[Cancelled]
  cancelled --> endCancel([Stopped])
```

## Radiology order

Signing the report delivers it. Arrival, scanning, and the report cannot start until the previous task is done.

```mermaid
flowchart LR
  start([Start]) --> ordered[Ordered]
  ordered --> scheduled[Scheduled]
  scheduled --> arrived[Arrived]
  arrived --> scanned[Scanned]
  scanned --> reported[Reported]
  reported --> delivered[Delivered]
  delivered --> stop([End])
  ordered --> cancelled[Cancelled]
  cancelled --> endCancel([Stopped])
```
