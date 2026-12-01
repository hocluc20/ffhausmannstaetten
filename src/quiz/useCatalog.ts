import { useEffect, useState } from "react";
import { loadCompetition } from "./loader";
import { Competition, CompetitionCatalog } from "./types";

/** Lädt alle Stufen eines Bewerbs (gecacht, nur im Arbeitsspeicher). */
export const useCatalog = (competition?: Competition) => {
    const [state, setState] = useState<{ id?: string; catalog?: CompetitionCatalog; error?: string }>({});
    useEffect(() => {
        if (!competition) return;
        let active = true;
        loadCompetition(competition)
            .then((catalog) => active && setState({ id: competition.id, catalog }))
            .catch(() => active && setState({ id: competition.id, error: "Der Fragenkatalog konnte nicht geladen werden." }));
        return () => {
            active = false;
        };
    }, [competition]);
    const current = state.id === competition?.id ? state : {};
    return { catalog: current.catalog, error: current.error, loading: !!competition && !current.catalog && !current.error };
};

/** Lädt alle Bewerbe (für Übersicht und Dashboard). */
export const useAllCatalogs = (competitions: Competition[]) => {
    const [catalogs, setCatalogs] = useState<Record<string, CompetitionCatalog>>({});
    useEffect(() => {
        let active = true;
        for (const c of competitions) {
            loadCompetition(c)
                .then((catalog) => active && setCatalogs((all) => (all[c.id] === catalog ? all : { ...all, [c.id]: catalog })))
                .catch(() => undefined);
        }
        return () => {
            active = false;
        };
    }, [competitions]);
    return catalogs;
};
