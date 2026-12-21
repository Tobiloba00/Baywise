// Loading shapes that match the page they stand in for, so nothing jumps when the data arrives.
const bone = "rounded bg-line";

function Pulse({ children, label = "Loading" }: { children: React.ReactNode; label?: string }) {
  return <div role="status" aria-label={label} className="animate-pulse motion-reduce:animate-none">{children}</div>;
}

function Head({ actions = 1 }: { actions?: number }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="space-y-2">
        <div className={`h-9 w-56 ${bone}`} />
        <div className={`h-3 w-40 ${bone}`} />
      </div>
      <div className="flex gap-2">{Array.from({ length: actions }, (_, i) => <div key={i} className={`h-11 w-28 rounded-lg ${bone}`} />)}</div>
    </div>
  );
}

function Figures({ n = 4 }: { n?: number }) {
  return (
    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="panel space-y-4 p-5">
          <div className={`h-3 w-24 ${bone}`} />
          <div className={`h-14 w-16 ${bone}`} />
          <div className={`h-3 w-32 ${bone}`} />
        </div>
      ))}
    </div>
  );
}

function Rows({ n = 6, cols = 5 }: { n?: number; cols?: number }) {
  return (
    <div className="panel overflow-hidden">
      <div className="flex gap-4 border-b border-line-strong bg-sunken px-4 py-3">
        {Array.from({ length: cols }, (_, i) => <div key={i} className={`h-3 flex-1 ${bone}`} />)}
      </div>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-line px-4 py-4 last:border-0">
          {Array.from({ length: cols }, (_, c) => <div key={c} className={`h-3 ${bone}`} style={{ flex: c === 0 ? 2 : 1 }} />)}
        </div>
      ))}
    </div>
  );
}

export function TodaySkeleton() {
  return (
    <Pulse label="Loading today">
      <Head />
      <Figures />
      <div className="grid gap-6 lg:grid-cols-2">
        {[0, 1].map((k) => (
          <div key={k} className="panel">
            <div className="border-b border-line px-5 py-3"><div className={`h-4 w-40 ${bone}`} /></div>
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex justify-between border-b border-line px-5 py-4 last:border-0">
                <div className="space-y-2"><div className={`h-6 w-48 ${bone}`} /><div className={`h-3 w-32 ${bone}`} /></div>
                <div className={`h-6 w-20 ${bone}`} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </Pulse>
  );
}

export function BoardSkeleton() {
  return (
    <Pulse label="Loading the board">
      <Head actions={2} />
      <div className="panel mb-6 h-24" />
      <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, lane) => (
          <div key={lane} className="space-y-3">
            <div className={`h-4 w-24 ${bone}`} />
            {Array.from({ length: lane % 3 + 1 }, (_, i) => (
              <div key={i} className="panel space-y-3 p-3">
                <div className={`h-3 w-16 ${bone}`} />
                <div className={`h-5 w-full ${bone}`} />
                <div className={`h-3 w-2/3 ${bone}`} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </Pulse>
  );
}

export function ListSkeleton({ cols = 5, filter = true }: { cols?: number; filter?: boolean }) {
  return (
    <Pulse>
      <Head />
      {filter && <div className="mb-4 flex gap-2"><div className={`h-11 w-72 max-w-full rounded-lg ${bone}`} /><div className={`h-11 w-24 rounded-lg ${bone}`} /><div className={`h-11 w-24 rounded-lg ${bone}`} /></div>}
      <Rows cols={cols} />
    </Pulse>
  );
}

export function OrderSkeleton() {
  return (
    <Pulse label="Loading the repair order">
      <div className="mb-6 space-y-3">
        <div className={`h-3 w-32 ${bone}`} />
        <div className={`h-10 w-80 max-w-full ${bone}`} />
        <div className="flex gap-2"><div className={`h-6 w-24 ${bone}`} /><div className={`h-6 w-20 ${bone}`} /></div>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <div className="panel p-5"><div className={`mb-4 h-5 w-32 ${bone}`} /><Rows n={3} cols={4} /></div>
          <div className="panel h-32" />
        </div>
        <div className="space-y-6">
          <div className="panel space-y-3 p-4"><div className={`h-4 w-24 ${bone}`} /><div className={`h-11 w-full rounded-lg ${bone}`} /></div>
          <div className="panel h-36" />
        </div>
      </div>
    </Pulse>
  );
}

export function DetailSkeleton() {
  return (
    <Pulse>
      <Head actions={3} />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Rows n={5} cols={4} />
        <div className="panel h-48" />
      </div>
    </Pulse>
  );
}

export function WeekSkeleton() {
  return (
    <Pulse label="Loading the week">
      <Head actions={2} />
      <div className="panel grid grid-cols-[3.5rem_repeat(6,minmax(0,1fr))] overflow-hidden">
        {Array.from({ length: 7 * 5 }, (_, i) => (
          <div key={i} className="min-h-16 border-r border-b border-line p-2">{i % 7 !== 0 && i % 5 === 1 && <div className={`h-10 ${bone}`} />}</div>
        ))}
      </div>
    </Pulse>
  );
}

export function ReportSkeleton() {
  return (
    <Pulse label="Loading the report">
      <Head />
      <Figures />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="panel h-64" />
        <div className="panel h-64" />
      </div>
    </Pulse>
  );
}

export function FormSkeleton() {
  return (
    <Pulse>
      <Head actions={0} />
      {[0, 1].map((k) => (
        <div key={k} className="panel mb-6 p-4">
          <div className={`mb-4 h-5 w-32 ${bone}`} />
          <div className="grid gap-4 sm:grid-cols-2">{Array.from({ length: 6 }, (_, i) => <div key={i} className={`h-11 rounded-lg ${bone}`} />)}</div>
        </div>
      ))}
    </Pulse>
  );
}
