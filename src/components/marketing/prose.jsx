/**
 * Long-form layout for the legal pages (no typography plugin needed).
 * @param {{ title: string, updated: string, children: React.ReactNode }} props
 */
export function Prose({ title, updated, children }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 sm:px-8">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground mt-2 text-sm">Last updated {updated}</p>
      <div className="[&_a]:text-primary [&_li]:text-muted-foreground [&_p]:text-muted-foreground [&_strong]:text-foreground mt-8 space-y-4 text-sm leading-relaxed [&_a]:underline [&_h2]:pt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        {children}
      </div>
    </main>
  );
}
