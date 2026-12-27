import {
  EMERGENCY_LINE,
  MENTAL_HEALTH_LINE,
  telLink,
} from "@/lib/crisis-contacts";

/** Links for the two Ghana numbers, for use in a sentence. */
export function Helplines() {
  return (
    <>
      In Ghana, call the Mental Health Authority on{" "}
      <a className="font-semibold underline" href={telLink(MENTAL_HEALTH_LINE)}>
        {MENTAL_HEALTH_LINE}
      </a>{" "}
      (toll-free, 24 hours), or{" "}
      <a className="font-semibold underline" href={telLink(EMERGENCY_LINE)}>
        {EMERGENCY_LINE}
      </a>{" "}
      for an emergency.
    </>
  );
}
