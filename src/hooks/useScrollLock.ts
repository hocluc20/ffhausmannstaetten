import { useEffect } from "react";

let locks = 0;
let previous = { overflow: "", paddingRight: "" };

/**
 * Sperrt das Scrollen der Seite, solange `locked` wahr ist.
 *
 * Zählt mit, damit sich mehrere Sperren (Menü und Bildansicht) nicht
 * gegenseitig aufheben. Die Breite der Scrollleiste wird ausgeglichen,
 * sonst springt das Layout seitlich.
 */
export const useScrollLock = (locked: boolean) => {
    useEffect(() => {
        if (!locked) return;
        const { body } = document;
        if (locks === 0) {
            const scrollbar = window.innerWidth - document.documentElement.clientWidth;
            previous = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
            body.style.overflow = "hidden";
            if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
        }
        locks += 1;
        return () => {
            locks -= 1;
            if (locks === 0) {
                body.style.overflow = previous.overflow;
                body.style.paddingRight = previous.paddingRight;
            }
        };
    }, [locked]);
};
