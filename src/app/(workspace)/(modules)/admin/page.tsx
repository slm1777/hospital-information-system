import Link from "next/link";
import { Button } from "@/components/ui/button";
import { logAction } from "@/lib/audit";
import { roleLabels, roles } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { requireModule } from "@/lib/session";
import { createUser, setUserActive } from "./actions";

const fieldClassName =
  "h-9 w-full rounded-lg border border-blue-100 bg-white px-3 text-sm outline-none focus-visible:border-blue-500 focus-visible:ring-3 focus-visible:ring-blue-200";

const messages: Record<string, string> = {
  invalid: "Check the form. Password must be at least 8 characters.",
  email: "That email is already in use.",
  department: "Choose a department.",
  self: "You cannot deactivate your own account.",
  missing: "That user no longer exists.",
  created: "User created.",
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; created?: string }>;
}) {
  const actor = await requireModule("admin");
  const params = await searchParams;
  const notice = params.created
    ? messages.created
    : params.error
      ? messages[params.error]
      : null;

  const [departments, users] = await Promise.all([
    prisma.department.findMany({ orderBy: { name: "asc" } }),
    prisma.user.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        department: { select: { name: true } },
      },
    }),
  ]);

  await logAction({
    userId: actor.id,
    action: "VIEW",
    entity: "User",
    entityId: "list",
  });

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-10">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-blue-950">Admin</h1>
          <Link href="/admin/audit" className="text-sm font-medium text-blue-800">
            Audit log
          </Link>
        </div>
        <p className="text-sm text-slate-600">
          Create accounts, assign a role and department, and deactivate access.
          Passwords are stored as bcrypt hashes.
        </p>
        {notice ? <p className="text-sm">{notice}</p> : null}
      </div>

      <form
        action={createUser}
        className="grid gap-3 rounded-lg border border-blue-100 bg-white p-4 sm:grid-cols-2"
      >
        <label className="flex flex-col gap-1.5 text-sm">
          Name
          <input className={fieldClassName} name="name" required />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          Email
          <input className={fieldClassName} name="email" type="email" required />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          Password
          <input
            className={fieldClassName}
            name="password"
            type="password"
            minLength={8}
            required
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          Role
          <select className={fieldClassName} name="role" required defaultValue="DOCTOR">
            {roles.map((role) => (
              <option key={role} value={role}>
                {roleLabels[role]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
          Department
          <select className={fieldClassName} name="departmentId" required defaultValue="">
            <option value="" disabled>
              Choose a department
            </option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
        </label>
        <div>
          <Button type="submit">Create user</Button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-lg border border-blue-100 bg-white">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-blue-50 text-blue-950">
            <tr>
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Email</th>
              <th className="px-4 py-2 font-medium">Role</th>
              <th className="px-4 py-2 font-medium">Department</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 font-medium">Access</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-t border-blue-50">
                <td className="px-4 py-2">{user.name}</td>
                <td className="px-4 py-2">{user.email}</td>
                <td className="px-4 py-2">{roleLabels[user.role]}</td>
                <td className="px-4 py-2">{user.department.name}</td>
                <td className="px-4 py-2">{user.active ? "Active" : "Inactive"}</td>
                <td className="px-4 py-2">
                  {user.id === actor.id ? (
                    <span className="text-slate-500">Signed in</span>
                  ) : (
                    <form action={setUserActive}>
                      <input type="hidden" name="userId" value={user.id} />
                      <input
                        type="hidden"
                        name="active"
                        value={user.active ? "false" : "true"}
                      />
                      <Button type="submit" variant="outline" size="sm">
                        {user.active ? "Deactivate" : "Reactivate"}
                      </Button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
