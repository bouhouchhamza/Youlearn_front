import { useCallback, useEffect, useState } from "react";

export default function useFetch(fetcher) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [requestNumber, setRequestNumber] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      setLoading(true);
      setError("");
      setData(null);
      try {
        const result = await fetcher(controller.signal);
        if (active) setData(result);
      } catch (failure) {
        if (active && failure?.name !== "AbortError") {
          setError(failure.message || "Impossible de charger les données.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [fetcher, requestNumber]);

  const refetch = useCallback(() => {
    setRequestNumber((current) => current + 1);
  }, []);

  return { data, loading, error, refetch };
}
