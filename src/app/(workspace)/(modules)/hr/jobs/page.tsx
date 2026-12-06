import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { requireModule } from "@/lib/session";
import { PostingForm } from "../forms";
import { HrFrame } from "../nav";
import { listDepartments, listPostings } from "../records";

export default function JobsPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Jobs />
    </Suspense>
  );
}

async function Jobs() {
  const user = await requireModule("hr");
  const [postings, departments] = await Promise.all([listPostings(), listDepartments()]);
  await logAction({ userId: user.id, action: "VIEW", entity: "JobPosting", entityId: "list" });
  return (
    <HrFrame current="jobs">
      <h1 className="text-2xl font-semibold text-blue-950">Recruitment</h1>
      <ul className="flex flex-col gap-2 text-sm">
        {postings.map((posting) => (
          <li key={posting.id}>
            <Link href={`/hr/jobs/${posting.id}`} className="font-medium text-blue-800">
              {posting.title}
            </Link>{" "}
            · {posting.department.name} · {posting.status === "OPEN" ? "Open" : "Closed"} · {posting._count.applicants} applicants
          </li>
        ))}
      </ul>
      <PostingForm departments={departments} />
    </HrFrame>
  );
}
