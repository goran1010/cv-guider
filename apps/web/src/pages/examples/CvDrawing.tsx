// a CV at a glance, without its words
export function CvDrawing({ sections }: { sections: number[] }) {
  return (
    <span
      aria-hidden="true"
      className="flex aspect-[1/1.35] w-16 shrink-0 flex-col gap-2 self-start overflow-hidden rounded-sm border border-stone-200 bg-white p-2 shadow-sm sm:w-24 sm:p-2.5"
    >
      <span className="flex flex-col gap-1">
        <span className="h-1.5 w-3/5 rounded-full bg-stone-700" />
        <span className="h-1 w-2/5 rounded-full bg-accent-600" />
      </span>
      {sections.map((lines, at) => (
        // the sections of a drawing never move
        // eslint-disable-next-line react-x/no-array-index-key
        <span key={at} className="flex flex-col gap-1">
          <span className="h-1 w-1/3 rounded-full bg-accent-600" />
          {Array.from({ length: lines }, (_, line) => (
            <span
              key={line}
              className={`h-0.5 rounded-full bg-stone-300 ${line % 3 === 2 ? "w-3/4" : "w-full"}`}
            />
          ))}
        </span>
      ))}
    </span>
  );
}
