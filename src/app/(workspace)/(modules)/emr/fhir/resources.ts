import type { LocalChart } from "./chart";

export const mrnSystem = "urn:teaching-hospital:mrn";
export const nationalIdSystem = "urn:teaching-hospital:national-id";
export const resourceTypes = [
  "Patient",
  "Encounter",
  "Condition",
  "Observation",
  "MedicationRequest",
  "AllergyIntolerance",
  "Immunization",
  "DiagnosticReport",
  "ImagingStudy",
] as const;

export type FhirType = (typeof resourceTypes)[number];

export type FhirResource = {
  resourceType: FhirType;
  id: string;
} & Record<string, unknown>;

const gender = { FEMALE: "female", MALE: "male", UNKNOWN: "unknown" } as const;
const encounterClass = { OUTPATIENT: "AMB", INPATIENT: "IMP", EMERGENCY: "EMER" } as const;
const allergyCategory = { DRUG: "medication", FOOD: "food", ENVIRONMENTAL: "environment" } as const;

function subject(patientId: string) {
  return { reference: `Patient/${patientId}` };
}

function dateTime(value: Date) {
  return value.toISOString();
}

function day(value: Date) {
  return value.toISOString().slice(0, 10);
}

function textConcept(text: string) {
  return { text };
}

export function isFhirType(value: string): value is FhirType {
  return resourceTypes.includes(value as FhirType);
}

export function toPatient(patient: Pick<LocalChart, "id" | "mrn" | "nationalId" | "fullName" | "sex" | "dateOfBirth" | "phone" | "address" | "city" | "governorate">): FhirResource {
  return {
    resourceType: "Patient",
    id: patient.id,
    identifier: [
      { system: mrnSystem, value: patient.mrn },
      { system: nationalIdSystem, value: patient.nationalId },
    ],
    name: [{ text: patient.fullName }],
    gender: gender[patient.sex],
    birthDate: day(patient.dateOfBirth),
    telecom: [{ system: "phone", value: patient.phone }],
    address: [{ text: patient.address, city: patient.city, state: patient.governorate }],
  };
}

function quantityObservation(input: {
  id: string;
  patientId: string;
  encounterId: string;
  loinc: string;
  display: string;
  at: Date;
  value: number;
  unit: string;
}): FhirResource {
  return {
    resourceType: "Observation",
    id: input.id,
    status: "final",
    category: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "vital-signs" }] }],
    code: { coding: [{ system: "http://loinc.org", code: input.loinc, display: input.display }], text: input.display },
    subject: subject(input.patientId),
    encounter: { reference: `Encounter/${input.encounterId}` },
    effectiveDateTime: dateTime(input.at),
    valueQuantity: { value: input.value, unit: input.unit },
  };
}

export function chartResources(chart: LocalChart): FhirResource[] {
  const resources: FhirResource[] = [toPatient(chart)];
  for (const encounter of chart.encounters) {
    resources.push({
      resourceType: "Encounter",
      id: encounter.id,
      status: "finished",
      class: { system: "http://terminology.hl7.org/CodeSystem/v3-ActCode", code: encounterClass[encounter.type] },
      subject: subject(chart.id),
      period: { start: dateTime(encounter.visitDate) },
      participant: [{ individual: { display: encounter.doctor.name } }],
      ...(encounter.chiefComplaint ? { reasonCode: [textConcept(encounter.chiefComplaint)] } : {}),
    });
    for (const diagnosis of encounter.diagnoses) {
      resources.push({
        resourceType: "Condition",
        id: `condition-${diagnosis.id}`,
        clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active" }] },
        code: {
          coding: [{ system: "http://hl7.org/fhir/sid/icd-10", code: diagnosis.code, display: diagnosis.icd10.description }],
          text: diagnosis.icd10.description,
        },
        subject: subject(chart.id),
        encounter: { reference: `Encounter/${encounter.id}` },
        recordedDate: dateTime(diagnosis.createdAt),
      });
    }
    const vitals: FhirResource[] = [];
    if (encounter.temperature !== null) {
      vitals.push(quantityObservation({ id: `vital-${encounter.id}-temp`, patientId: chart.id, encounterId: encounter.id, loinc: "8310-5", display: "Body temperature", at: encounter.visitDate, value: encounter.temperature, unit: "Cel" }));
    }
    if (encounter.heartRate !== null) {
      vitals.push(quantityObservation({ id: `vital-${encounter.id}-hr`, patientId: chart.id, encounterId: encounter.id, loinc: "8867-4", display: "Heart rate", at: encounter.visitDate, value: encounter.heartRate, unit: "/min" }));
    }
    if (encounter.respiratoryRate !== null) {
      vitals.push(quantityObservation({ id: `vital-${encounter.id}-rr`, patientId: chart.id, encounterId: encounter.id, loinc: "9279-1", display: "Respiratory rate", at: encounter.visitDate, value: encounter.respiratoryRate, unit: "/min" }));
    }
    if (encounter.oxygenSaturation !== null) {
      vitals.push(quantityObservation({ id: `vital-${encounter.id}-spo2`, patientId: chart.id, encounterId: encounter.id, loinc: "2708-6", display: "Oxygen saturation", at: encounter.visitDate, value: encounter.oxygenSaturation, unit: "%" }));
    }
    if (encounter.weightKg !== null) {
      vitals.push(quantityObservation({ id: `vital-${encounter.id}-weight`, patientId: chart.id, encounterId: encounter.id, loinc: "29463-7", display: "Body weight", at: encounter.visitDate, value: encounter.weightKg, unit: "kg" }));
    }
    if (encounter.heightCm !== null) {
      vitals.push(quantityObservation({ id: `vital-${encounter.id}-height`, patientId: chart.id, encounterId: encounter.id, loinc: "8302-2", display: "Body height", at: encounter.visitDate, value: encounter.heightCm, unit: "cm" }));
    }
    if (encounter.bodyMassIndex !== null) {
      vitals.push(quantityObservation({ id: `vital-${encounter.id}-bmi`, patientId: chart.id, encounterId: encounter.id, loinc: "39156-5", display: "Body mass index", at: encounter.visitDate, value: encounter.bodyMassIndex, unit: "kg/m2" }));
    }
    if (encounter.bloodPressure) {
      vitals.push({
        resourceType: "Observation",
        id: `vital-${encounter.id}-bp`,
        status: "final",
        category: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "vital-signs" }] }],
        code: { coding: [{ system: "http://loinc.org", code: "85354-9", display: "Blood pressure" }], text: "Blood pressure" },
        subject: subject(chart.id),
        encounter: { reference: `Encounter/${encounter.id}` },
        effectiveDateTime: dateTime(encounter.visitDate),
        valueString: encounter.bloodPressure,
      });
    }
    resources.push(...vitals);
  }

  for (const problem of chart.problems) {
    resources.push({
      resourceType: "Condition",
      id: `problem-${problem.id}`,
      clinicalStatus: {
        coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: problem.status === "ACTIVE" ? "active" : "resolved" }],
      },
      code: textConcept(problem.name),
      subject: subject(chart.id),
      recordedDate: dateTime(problem.createdAt),
    });
  }

  for (const medication of chart.medications) {
    resources.push({
      resourceType: "MedicationRequest",
      id: `med-${medication.id}`,
      status: medication.status === "ACTIVE" ? "active" : "stopped",
      intent: "order",
      medicationCodeableConcept: textConcept(medication.drug),
      subject: subject(chart.id),
      authoredOn: dateTime(medication.startDate),
      dosageInstruction: [{ text: `${medication.dose} ${medication.route} ${medication.frequency}` }],
    });
  }

  for (const allergy of chart.allergies) {
    resources.push({
      resourceType: "AllergyIntolerance",
      id: allergy.id,
      clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical", code: "active" }] },
      category: [allergyCategory[allergy.type]],
      criticality: allergy.severity === "SEVERE" ? "high" : "low",
      code: textConcept(allergy.allergen),
      patient: subject(chart.id),
      recordedDate: dateTime(allergy.createdAt),
      reaction: [{ manifestation: [textConcept(allergy.reaction)], severity: allergy.severity.toLowerCase() }],
    });
  }

  for (const immunization of chart.immunizations) {
    resources.push({
      resourceType: "Immunization",
      id: immunization.id,
      status: "completed",
      vaccineCode: textConcept(immunization.vaccine),
      patient: subject(chart.id),
      occurrenceDateTime: dateTime(immunization.date),
      ...(immunization.lot ? { lotNumber: immunization.lot } : {}),
      protocolApplied: [{ doseNumberPositiveInt: immunization.doseNumber }],
    });
  }

  for (const order of chart.orders) {
    if (order.type === "MEDICATION" && order.medicationName) {
      resources.push({
        resourceType: "MedicationRequest",
        id: `order-${order.id}`,
        status: order.status === "COMPLETED" ? "completed" : "active",
        intent: "order",
        medicationCodeableConcept: textConcept(order.medicationName),
        subject: subject(chart.id),
        encounter: { reference: `Encounter/${order.encounterId}` },
        authoredOn: dateTime(order.orderedAt),
        dosageInstruction: [{ text: [order.dose, order.route, order.frequency].filter(Boolean).join(" ") }],
      });
    }
    const releasedAt = order.labResult?.releasedAt;
    if (releasedAt && order.labTest && order.labResult) {
      const result = order.labResult;
      resources.push({
        resourceType: "Observation",
        id: `lab-${result.id}`,
        status: "final",
        category: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "laboratory" }] }],
        code: { coding: [{ system: "http://loinc.org", code: order.labTest.code }], text: order.labTest.name },
        subject: subject(chart.id),
        encounter: { reference: `Encounter/${order.encounterId}` },
        effectiveDateTime: dateTime(releasedAt),
        valueQuantity: { value: result.value, unit: result.unit },
        interpretation: [{ text: result.flag }],
        referenceRange: [{ low: { value: result.referenceLow, unit: result.unit }, high: { value: result.referenceHigh, unit: result.unit } }],
        ...(result.comment ? { note: [{ text: result.comment }] } : {}),
      });
      resources.push({
        resourceType: "DiagnosticReport",
        id: `lab-report-${result.id}`,
        status: "final",
        category: [textConcept("LAB")],
        code: textConcept(order.labTest.name),
        subject: subject(chart.id),
        encounter: { reference: `Encounter/${order.encounterId}` },
        effectiveDateTime: dateTime(releasedAt),
        result: [{ reference: `Observation/lab-${result.id}` }],
        ...(result.comment ? { conclusion: result.comment } : {}),
      });
    }
    const report = order.radiologyStudy?.report;
    if (report?.state === "FINAL" && order.radiologyExam) {
      resources.push({
        resourceType: "DiagnosticReport",
        id: `rad-report-${report.id}`,
        status: "final",
        category: [textConcept("RAD")],
        code: textConcept(order.radiologyExam.name),
        subject: subject(chart.id),
        encounter: { reference: `Encounter/${order.encounterId}` },
        effectiveDateTime: dateTime(report.signedAt ?? report.authoredAt),
        conclusion: report.impression,
      });
    }
    const study = order.radiologyStudy?.pacsStudy;
    if (study) {
      resources.push({
        resourceType: "ImagingStudy",
        id: study.id,
        status: "available",
        identifier: [{ system: "urn:dicom:uid", value: study.studyInstanceUid }],
        subject: subject(chart.id),
        encounter: { reference: `Encounter/${order.encounterId}` },
        started: dateTime(study.studyDate),
        modality: [{ code: study.modality }],
        description: study.bodyPart,
        numberOfSeries: study.seriesCount,
        numberOfInstances: study.imageCount,
      });
    }
  }

  return resources;
}

export function resourcesOf(chart: LocalChart, type: FhirType) {
  return chartResources(chart).filter((resource) => resource.resourceType === type);
}

export function findResource(chart: LocalChart, type: FhirType, id: string) {
  return chartResources(chart).find((resource) => resource.resourceType === type && resource.id === id) ?? null;
}

export function summaryBundle(chart: LocalChart, origin: string) {
  return {
    resourceType: "Bundle",
    type: "collection",
    timestamp: new Date().toISOString(),
    entry: chartResources(chart).map((resource) => ({
      fullUrl: `${origin}/api/fhir/${resource.resourceType}/${resource.id}`,
      resource,
    })),
  };
}

export function searchBundle(resources: FhirResource[], origin: string) {
  return {
    resourceType: "Bundle",
    type: "searchset",
    timestamp: new Date().toISOString(),
    total: resources.length,
    entry: resources.map((resource) => ({
      fullUrl: `${origin}/api/fhir/${resource.resourceType}/${resource.id}`,
      resource,
      search: { mode: "match" },
    })),
  };
}
