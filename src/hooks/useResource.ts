import { useCallback, useEffect, useState } from "react";

interface Resource<T> {
    data: T | undefined;
    error: string | null;
    isLoading: boolean;
    reload: () => void;
}

/**
 * Lädt Daten einer Seite (Geschichte, Feuerwehrhaus ...) mit Lade- und
 * Fehlerzustand. Antworten nach dem Verlassen der Seite werden verworfen.
 */
export const useResource = <T,>(load: () => Promise<T>): Resource<T> => {
    const [data, setData] = useState<T | undefined>(undefined);
    const [error, setError] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        load()
            .then((result) => {
                if (!active) return;
                setData(result);
                setError(null);
            })
            .catch((caught: unknown) => {
                if (active) setError(caught instanceof Error ? caught.message : "Die Daten konnten nicht geladen werden.");
            });
        return () => {
            active = false;
        };
    }, [load, attempt]);

    const reload = useCallback(() => {
        setError(null);
        setAttempt((n) => n + 1);
    }, []);

    return { data, error, isLoading: data === undefined && error === null, reload };
};
