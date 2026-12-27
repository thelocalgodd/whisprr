/** Shown on every page. Do not add a close button. */
export function PrototypeNotice() {
  return (
    <aside
      aria-label="Prototype notice"
      className="border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-sm text-amber-950"
    >
      <strong>Student prototype.</strong> Whisprr is not a counselling or
      emergency service. Ghana Mental Health Authority: 0800 678 678.
      Emergency: 112.
    </aside>
  );
}
