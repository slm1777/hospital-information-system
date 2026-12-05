export function ComingSoon({ title }: { title: string }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-6 py-10">
      <h1 className="text-2xl font-semibold text-blue-950">{title}</h1>
      <p className="text-slate-600">Coming soon</p>
    </main>
  );
}
