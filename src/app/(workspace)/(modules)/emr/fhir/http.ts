import { prisma } from "@/lib/prisma";
import { timingSafeEqual } from "node:crypto";
import { loadChart } from "./chart";
import { patientIdFor } from "./query";
import { findResource, isFhirType, resourceTypes, searchBundle, toPatient, resourcesOf, type FhirResource } from "./resources";

export const consentBlocked = "Sharing is blocked until this patient consents.";

const fhirType = "application/fhir+json; charset=utf-8";

export function fhirResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": fhirType } });
}

export function outcome(status: number, diagnostics: string) {
  const code = status === 401 ? "security" : status === 404 ? "not-found" : status === 403 ? "forbidden" : "processing";
  return fhirResponse(
    {
      resourceType: "OperationOutcome",
      issue: [{ severity: "error", code, diagnostics }],
    },
    status,
  );
}

function authorized(request: Request) {
  const expected = process.env.FHIR_ACCESS_TOKEN ?? "";
  if (expected.length < 8) {
    return "unconfigured" as const;
  }
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) {
    return "denied" as const;
  }
  const presented = Buffer.from(header.slice("Bearer ".length));
  const required = Buffer.from(expected);
  if (presented.length !== required.length || !timingSafeEqual(presented, required)) {
    return "denied" as const;
  }
  return "ok" as const;
}

function capability(origin: string) {
  return {
    resourceType: "CapabilityStatement",
    status: "active",
    date: new Date().toISOString(),
    kind: "instance",
    fhirVersion: "4.0.1",
    format: ["json"],
    implementation: { description: "Teaching Hospital read-only FHIR", url: `${origin}/api/fhir` },
    rest: [
      {
        mode: "server",
        security: { description: "Authorization: Bearer token" },
        resource: resourceTypes.map((type) => ({
          type,
          interaction: [{ code: "read" }, { code: "search-type" }],
        })),
      },
    ],
  };
}

function patientQuery(value: string) {
  return value.startsWith("Patient/") ? value.slice("Patient/".length) : value;
}

export async function fhirGet(request: Request, path: string[]) {
  const access = authorized(request);
  if (access === "unconfigured") {
    return outcome(503, "The FHIR access token is not configured.");
  }
  if (access === "denied") {
    return outcome(401, "A bearer token is required.");
  }

  const url = new URL(request.url);
  const origin = url.origin;
  if (path.length === 0 || (path.length === 1 && path[0] === "metadata")) {
    return fhirResponse(capability(origin));
  }
  if (path.length > 2 || !path[0] || !isFhirType(path[0])) {
    return outcome(404, "This FHIR resource is not published.");
  }
  const type = path[0];
  const id = path[1];
  if (id) {
    return readOne(origin, type, id);
  }
  if (type === "Patient") {
    return searchPatients(url, origin);
  }
  const patientId = patientQuery(url.searchParams.get("patient") ?? "");
  if (!patientId) {
    return outcome(400, "Search needs a patient.");
  }
  const chart = await loadChart(patientId);
  if (!chart) {
    return outcome(404, "This patient was not found.");
  }
  if (!chart.sharingConsent) {
    return outcome(403, consentBlocked);
  }
  return fhirResponse(searchBundle(resourcesOf(chart, type), origin));
}

async function readOne(origin: string, type: FhirResource["resourceType"], id: string) {
  const patientId = await patientIdFor(type, id);
  if (!patientId) {
    return outcome(404, "This record was not found.");
  }
  const chart = await loadChart(patientId);
  if (!chart) {
    return outcome(404, "This record was not found.");
  }
  if (!chart.sharingConsent) {
    return outcome(403, consentBlocked);
  }
  const resource = findResource(chart, type, id);
  if (!resource) {
    return outcome(404, "This record was not found.");
  }
  return fhirResponse(resource);
}

async function searchPatients(url: URL, origin: string) {
  const id = url.searchParams.get("_id");
  const identifier = url.searchParams.get("identifier");
  const name = url.searchParams.get("name")?.trim();
  if (id) {
    const patient = await prisma.patient.findUnique({ where: { id } });
    if (!patient) {
      return outcome(404, "This patient was not found.");
    }
    if (!patient.sharingConsent) {
      return outcome(403, consentBlocked);
    }
    return fhirResponse(searchBundle([toPatient(patient)], origin));
  }
  const value = identifier?.includes("|") ? identifier.slice(identifier.indexOf("|") + 1) : identifier;
  if (value) {
    const matches = await prisma.patient.findMany({
      where: { OR: [{ mrn: value }, { nationalId: value }] },
      take: 20,
    });
    if (matches.length === 0) {
      return fhirResponse(searchBundle([], origin));
    }
    const shared = matches.filter((patient) => patient.sharingConsent);
    if (shared.length === 0) {
      return outcome(403, consentBlocked);
    }
    return fhirResponse(searchBundle(shared.map((patient) => toPatient(patient)), origin));
  }
  const matches = await prisma.patient.findMany({
    where: {
      sharingConsent: true,
      ...(name ? { fullName: { contains: name } } : {}),
    },
    orderBy: { fullName: "asc" },
    take: 20,
  });
  return fhirResponse(searchBundle(matches.map((patient) => toPatient(patient)), origin));
}
