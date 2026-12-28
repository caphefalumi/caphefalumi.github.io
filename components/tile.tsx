export function Tile({ id, name, year, href, media, fluid, className = "", children }: {
  id?: string; name: string; year: string; href: string; media: React.ReactNode; fluid?: boolean; className?: string; children: React.ReactNode;
}) {
  const wide = className.includes("span-12");
  return (
    <article id={id} className={`scroll-mt-10 ${className}`}>
      <div className={`overflow-hidden rounded-2xl ${wide ? "" : fluid ? "lg:h-[460px]" : "aspect-[5/4] sm:aspect-[16/10] lg:aspect-auto lg:h-[460px]"}`}>{media}</div>
      <div className={`mt-6 grid gap-x-6 gap-y-2 ${wide ? "lg:grid-cols-12" : ""}`}>
        <h3 className={`flex items-baseline gap-3 text-2xl font-semibold tracking-[-0.03em] sm:text-3xl ${wide ? "lg:col-span-5" : ""}`}>
          <a className="link" href={href}>{name}</a>
          <span className="text-base font-normal tracking-normal text-soft">{year}</span>
        </h3>
        <p className={`max-w-[62ch] text-[1.0625rem] leading-relaxed text-ink/85 ${wide ? "lg:col-span-7" : ""}`}>{children}</p>
      </div>
    </article>
  );
}
