import React, { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutlineOutlined";
import CloseIcon from "@mui/icons-material/Close";
import ContactPageOutlinedIcon from "@mui/icons-material/ContactPageOutlined";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import { useAPI } from "../../common/context/DataContext";
import { telHref } from "../../common/models/ISettings";
import "./ContactFab.css";

const ADDRESS = "Dorfstraße 15, 8071 Hausmannstätten";
const ROUTE_LINK = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${ADDRESS}, Österreich`)}`;

/** Abstand zwischen Button und Cookie-Hinweis bzw. Footer, in px. */
const GAP = 12;

/**
 * Kontakt-Button rechts unten auf allen Seiten. Öffnet ein kleines Panel mit
 * Kontaktseite, Kommandant, E-Mail und Route (Werte aus den Einstellungen).
 *
 * Verdeckt nichts: Ist der Hinweis zur Datenspeicherung offen, sitzt der
 * Button darüber; kommt der Footer ins Bild, bleibt er über dessen Oberkante
 * und verschwindet, wenn der Footer den Großteil des Bildschirms einnimmt
 * (dort stehen dieselben Kontaktwege). Während eines Quiz-Durchgangs ist er
 * ausgeblendet, weil dort am Handy die Aktionsleiste unten angeheftet ist.
 */
const ContactFab: React.FC = () => {
    const { pathname } = useLocation();
    const { settings } = useAPI();
    const [open, setOpen] = useState(false);
    const [lift, setLift] = useState(0);
    const [tucked, setTucked] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const panelId = useId();

    // Beim Seitenwechsel schließen
    const [lastPath, setLastPath] = useState(pathname);
    if (lastPath !== pathname) {
        setLastPath(pathname);
        setOpen(false);
    }

    useEffect(() => {
        if (!open) return;
        const onPointer = (e: PointerEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setOpen(false);
                buttonRef.current?.focus();
            }
        };
        document.addEventListener("pointerdown", onPointer);
        document.addEventListener("keydown", onKey);
        // Fokus auf den ersten Eintrag
        rootRef.current?.querySelector<HTMLElement>(".contact-fab__link")?.focus();
        return () => {
            document.removeEventListener("pointerdown", onPointer);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    // Cookie-Hinweis und Footer freihalten.
    useEffect(() => {
        let frame = 0;
        const measure = () => {
            frame = 0;
            const vh = window.innerHeight;
            let next = 0;
            const banner = document.querySelector('[aria-label="Hinweis zur Datenspeicherung"]');
            if (banner) next = Math.max(next, vh - banner.getBoundingClientRect().top + GAP);
            const footer = document.querySelector("#inhalt ~ footer");
            let footerTop = vh;
            if (footer) {
                footerTop = footer.getBoundingClientRect().top;
                next = Math.max(next, vh - footerTop + GAP);
            }
            setLift(Math.max(0, Math.round(next)));
            setTucked(footerTop < vh * 0.45);
        };
        const schedule = () => {
            if (!frame) frame = window.requestAnimationFrame(measure);
        };
        measure();
        window.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule);
        // Hinweis erscheint/verschwindet, Seiteninhalt wechselt
        const mo = new MutationObserver(schedule);
        mo.observe(document.body, { childList: true, subtree: true });
        return () => {
            window.removeEventListener("scroll", schedule);
            window.removeEventListener("resize", schedule);
            mo.disconnect();
            if (frame) window.cancelAnimationFrame(frame);
        };
    }, []);

    // Weggeblendet: Panel zu, damit es nicht über dem Footer stehen bleibt.
    if (tucked && open) setOpen(false);

    if (pathname.endsWith("/durchgang")) return null;

    const close = () => setOpen(false);
    const commander = settings.commander;

    return (
        <div
            ref={rootRef}
            className={`contact-fab${open ? " is-open" : ""}${tucked ? " is-tucked" : ""}`}
            style={{ transform: lift ? `translateY(${-lift}px)` : undefined }}
            inert={tucked || undefined}
        >
            <div id={panelId} className="contact-fab__panel" hidden={!open} role="group" aria-label="Kontakt aufnehmen">
                <ul role="list">
                    <li>
                        <Link to="/kontakt" className="contact-fab__link" onClick={close}>
                            <ContactPageOutlinedIcon aria-hidden="true" />
                            <span>
                                <strong>Kontaktseite</strong>
                                <small>Ansprechpersonen und Anfahrt</small>
                            </span>
                        </Link>
                    </li>
                    {commander.phone && (
                        <li>
                            <a href={telHref(commander.phone)} className="contact-fab__link" onClick={close}>
                                <PhoneOutlinedIcon aria-hidden="true" />
                                <span>
                                    <strong>{commander.role || "Feuerwehrkommandant"}</strong>
                                    <small>
                                        {commander.name ? `${commander.name} · ` : ""}
                                        {commander.phone}
                                    </small>
                                </span>
                            </a>
                        </li>
                    )}
                    {settings.email && (
                        <li>
                            <a href={`mailto:${settings.email}`} className="contact-fab__link" onClick={close}>
                                <EmailOutlinedIcon aria-hidden="true" />
                                <span>
                                    <strong>E-Mail</strong>
                                    <small>{settings.email}</small>
                                </span>
                            </a>
                        </li>
                    )}
                    <li>
                        <a href={ROUTE_LINK} className="contact-fab__link" target="_blank" rel="noopener noreferrer" onClick={close}>
                            <PlaceOutlinedIcon aria-hidden="true" />
                            <span>
                                <strong>Route zum Feuerwehrhaus</strong>
                                <small>{ADDRESS}</small>
                            </span>
                        </a>
                    </li>
                </ul>
            </div>
            <button
                ref={buttonRef}
                type="button"
                className="contact-fab__button"
                aria-expanded={open}
                aria-controls={panelId}
                aria-label={open ? "Kontaktmenü schließen" : "Kontakt aufnehmen"}
                onClick={() => setOpen((v) => !v)}
            >
                {open ? <CloseIcon aria-hidden="true" /> : <ChatBubbleOutlineIcon aria-hidden="true" />}
            </button>
        </div>
    );
};

export default ContactFab;
