import { ConsentControl } from "./consent";
import { ImportForm } from "./import-form";

export function RecordExchange({
  patientId,
  consent,
  canEdit,
}: {
  patientId: string;
  consent: boolean;
  canEdit: boolean;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-blue-100 bg-white p-4">
      <h3 className="text-lg font-semibold text-blue-950">Share and import</h3>
      <ConsentControl patientId={patientId} consent={consent} canEdit={canEdit} returnTo={`/patients/${patientId}?tab=emr`} />
      {consent ? (
        <a href={`/patients/${patientId}/ehr/export`} className="text-sm font-medium text-blue-800">
          Export patient summary
        </a>
      ) : (
        <p className="text-sm text-slate-600">Export stays off until this patient consents.</p>
      )}
      {canEdit ? (
        <div className="flex flex-col gap-2">
          <h4 className="font-medium text-blue-950">Import from another facility</h4>
          <ImportForm patientId={patientId} />
        </div>
      ) : null}
    </section>
  );
}
