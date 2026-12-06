import Link from "next/link";
import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { requireUser } from "@/lib/session";
import { reviewResultAction } from "./actions";
import { tasksFor } from "./tasks";

export default function InboxPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Inbox />
    </Suspense>
  );
}

async function Inbox() {
  const user = await requireUser();
  const tasks = await tasksFor(user.role, user.id);
  await logAction({
    userId: user.id,
    action: "VIEW",
    entity: "WorkflowEvent",
    entityId: "inbox",
    details: { role: user.role },
  });
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-10">
      <h1 className="text-2xl font-semibold text-blue-950">Inbox</h1>
      {tasks.length === 0 ? (
        <p className="text-sm text-slate-600">No tasks are waiting.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {tasks.map((task) => (
            <li key={task.id} className="rounded-lg border border-blue-100 bg-white p-4 text-sm">
              <Link href={task.href} className="font-medium text-blue-800">
                {task.title}
              </Link>
              <p className="text-slate-600">{task.detail}</p>
              {task.reviewOrderId ? (
                <form action={reviewResultAction} className="mt-2">
                  <input type="hidden" name="orderId" value={task.reviewOrderId} />
                  <button type="submit" className="font-medium text-blue-800">
                    Mark reviewed
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
