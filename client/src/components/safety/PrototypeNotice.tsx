import { Helplines } from "./Helplines";

/** Shown on every page, above the sidebar. Do not add a close button. */
export function PrototypeNotice() {
  return (
    <aside
      aria-label="Prototype notice"
      className="relative z-20 border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-sm text-amber-950"
    >
      <strong>Student prototype.</strong> Whisprr is not a counselling or
      emergency service. Nobody watches it all the time. <Helplines />
    </aside>
  );
}
