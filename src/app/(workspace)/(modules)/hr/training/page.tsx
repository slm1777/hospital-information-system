import { Suspense } from "react";
import { logAction } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { formatDay } from "../dates";
import { CourseForm, TrainingForm } from "../forms";
import { HrFrame } from "../nav";
import { listCourses, listTraining } from "../records";

export default function TrainingPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-slate-600">Loading…</p>}>
      <Training />
    </Suspense>
  );
}

async function Training() {
  const user = await requireModule("hr");
  const [courses, records, employees] = await Promise.all([
    listCourses(),
    listTraining(),
    prisma.employee.findMany({ where: { active: true }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true } }),
  ]);
  await logAction({ userId: user.id, action: "VIEW", entity: "Course", entityId: "list" });
  return (
    <HrFrame current="training">
      <h1 className="text-2xl font-semibold text-blue-950">Training</h1>
      <ul className="flex flex-col gap-1 rounded-lg border border-blue-100 bg-white p-4 text-sm">
        {courses.map((course) => (
          <li key={course.id}>
            {course.name}
            {course.mandatory ? " · mandatory" : ""} · {course._count.records} records
          </li>
        ))}
      </ul>
      <ul className="flex flex-col gap-1 text-sm">
        {records.map((record) => (
          <li key={record.id}>
            {record.employee.fullName} · {record.course.name} · {formatDay(record.attendedOn)}
            {record.expiresOn ? ` · expires ${formatDay(record.expiresOn)}` : ""}
          </li>
        ))}
      </ul>
      <CourseForm />
      <TrainingForm employees={employees} courses={courses} />
    </HrFrame>
  );
}
