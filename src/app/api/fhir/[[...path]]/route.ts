import { fhirGet, outcome } from "@/app/(workspace)/(modules)/emr/fhir/http";

export async function GET(request: Request, context: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await context.params;
  return fhirGet(request, path);
}

export function POST() {
  return outcome(405, "This FHIR API is read-only.");
}

export function PUT() {
  return outcome(405, "This FHIR API is read-only.");
}

export function PATCH() {
  return outcome(405, "This FHIR API is read-only.");
}

export function DELETE() {
  return outcome(405, "This FHIR API is read-only.");
}
