import { setSharingConsent } from "../patients/actions";

export function ConsentControl({
  patientId,
  consent,
  canEdit,
  returnTo,
}: {
  patientId: string;
  consent: boolean;
  canEdit: boolean;
  returnTo: string;
}) {
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p>{consent ? "This patient has consented to sharing." : "Sharing is blocked until this patient consents."}</p>
      {canEdit ? (
        <form action={setSharingConsent}>
          <input type="hidden" name="patientId" value={patientId} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <input type="hidden" name="sharingConsent" value={consent ? "no" : "yes"} />
          <button type="submit" className="font-medium text-blue-800">
            {consent ? "Withdraw sharing consent" : "Record sharing consent"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
