import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "@/lib/http";

/** Loads data for a page. The load function must be stable. */
export function useLoader<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setData(await load());
      setError(null);
    } catch (reason) {
      setError(errorMessage(reason, "The data did not load"));
    }
  }, [load]);

  useEffect(() => {
    reload();
  }, [reload]);

  /** Runs a change, then loads the data again. */
  const run = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (reason) {
      setError(errorMessage(reason, "The change was not saved"));
      return;
    }
    await reload();
  };

  return { data, error, run };
}
