import { Suspense } from "react";
import { notFound } from "next/navigation";
import { logAction } from "@/lib/audit";
import { requireModule } from "@/lib/session";
import { stageAction } from "../../actions";
import { ApplicantForm, HireForm } from "../../forms";
import { isStage, stageLabels } from "../../labels";
import { HrFrame } from "../../nav";
import { getPosting } from "../../records";

export default function JobPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Job params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Job({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const user = await requireModule("hr");
  const { id } = await params;
  const error = (await searchParams).error;
  const posting = await getPosting(id);
  if (!posting) {
    notFound();
  }
  await logAction({ userId: user.id, action: "VIEW", entity: "JobPosting", entityId: posting.id });
  return (
    <HrFrame current="jobs">
      <div>
        <h1 className="text-2xl font-semibold text-blue-950">{posting.title}</h1>
        <p className="text-sm text-slate-600">
          {posting.department.name} · {posting.status === "OPEN" ? "Open" : "Closed"}
        </p>
        {posting.description ? <p className="mt-2 text-sm">{posting.description}</p> : null}
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <ul className="flex flex-col gap-4">
        {posting.applicants.map((applicant) => (
          <li key={applicant.id} className="rounded-lg border border-blue-100 bg-white p-4 text-sm">
            <p className="font-medium text-blue-950">
              {applicant.fullName} · {applicant.email}
            </p>
            <p className="text-slate-600">{isStage(applicant.stage) ? stageLabels[applicant.stage] : applicant.stage}</p>
            {applicant.employee ? <p>Staff {applicant.employee.staffNumber}</p> : null}
            {applicant.stage !== "HIRED" ? (
              <div className="mt-3 flex flex-col gap-3">
                <form action={stageAction} className="flex flex-wrap gap-2">
                  <input type="hidden" name="postingId" value={posting.id} />
                  <input type="hidden" name="applicantId" value={applicant.id} />
                  <button type="submit" name="stage" value="INTERVIEW" className="h-9 rounded-lg border border-blue-200 px-3 text-sm">
                    Interview
                  </button>
                  <button type="submit" name="stage" value="APPLIED" className="h-9 rounded-lg border border-blue-200 px-3 text-sm">
                    Applied
                  </button>
                  <button type="submit" name="stage" value="REJECTED" className="h-9 rounded-lg border border-blue-200 px-3 text-sm">
                    Reject
                  </button>
                </form>
                <HireForm applicantId={applicant.id} />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {posting.status === "OPEN" ? <ApplicantForm postingId={posting.id} /> : null}
    </HrFrame>
  );
}
