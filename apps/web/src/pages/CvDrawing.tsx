// how many lines each section has
const SECTIONS = [4, 3, 2, 2];

// what a CV looks like from afar, in the place of its picture
export function CvDrawing() {
  return (
    <span className="flex flex-col gap-2 p-2.5 sm:gap-3 sm:p-4">
      <span className="flex flex-col gap-1">
        <span className="h-1.5 w-3/5 rounded-full bg-stone-700" />
        <span className="h-1 w-2/5 rounded-full bg-accent-600" />
      </span>
      {SECTIONS.map((lines, at) => (
        // the sections never move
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
