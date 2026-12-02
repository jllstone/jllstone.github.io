export function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string
  title: string
  description: string
}) {
  return (
    <header className="apple-container mb-10 max-w-[720px] sm:mb-14">
      {eyebrow ? (
        <p className="text-[12px] font-semibold tracking-[0.08em] text-[#6e6e73] uppercase">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="apple-title mt-3">{title}</h1>
      <p className="apple-body mt-4 max-w-[560px]">{description}</p>
    </header>
  )
}
