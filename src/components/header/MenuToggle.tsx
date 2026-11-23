import React, { forwardRef } from "react";
import { ButtonBase } from "@mui/material";
import { brand } from "../../theme";

interface MenuToggleProps {
    open: boolean;
    controls: string;
    onClick: () => void;
}

const line = {
    position: "absolute",
    left: 0,
    width: "100%",
    height: "2px",
    borderRadius: 2,
    backgroundColor: "currentColor",
    transition: "transform .32s cubic-bezier(.16,1,.3,1), opacity .2s ease",
    "@media (prefers-reduced-motion: reduce)": { transition: "none" },
} as const;

/**
 * Menüknopf: drei Linien werden beim Öffnen zum X.
 *
 * Reine CSS-Transforms, gesteuert über aria-expanded - kein eigener State.
 * Die Beschriftung "Menü" / "Schließen" steht ab Tablet daneben; darunter
 * trägt das aria-label die Bedeutung.
 */
const MenuToggle = forwardRef<HTMLButtonElement, MenuToggleProps>(({ open, controls, onClick }, ref) => (
    <ButtonBase
        ref={ref}
        onClick={onClick}
        aria-expanded={open}
        aria-controls={controls}
        aria-label={open ? "Menü schließen" : "Menü öffnen"}
        sx={{
            gap: 1.25,
            minWidth: 48,
            minHeight: 48,
            px: { xs: 1.25, sm: 1.75 },
            borderRadius: 999,
            color: "#ffffff",
            fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
            fontWeight: 600,
            fontSize: "1rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            border: "1px solid rgba(255,255,255,.35)",
            transition: "background-color .2s ease, border-color .2s ease",
            "&:hover": { backgroundColor: "rgba(255,255,255,.1)", borderColor: "rgba(255,255,255,.6)" },
            "&.Mui-focusVisible": { outline: `3px solid ${brand.gold}`, outlineOffset: 2 },
            "& .toggle-label": { display: { xs: "none", sm: "inline" } },
            "& .toggle-lines": { position: "relative", width: 20, height: 14 },
            "& .l1": { ...line, top: 0 },
            "& .l2": { ...line, top: 6 },
            "& .l3": { ...line, top: 12 },
            "&[aria-expanded='true'] .l1": { transform: "translateY(6px) rotate(45deg)" },
            "&[aria-expanded='true'] .l2": { opacity: 0, transform: "scaleX(.2)" },
            "&[aria-expanded='true'] .l3": { transform: "translateY(-6px) rotate(-45deg)" },
        }}
    >
        <span className="toggle-label" aria-hidden="true">
            {open ? "Schließen" : "Menü"}
        </span>
        <span className="toggle-lines" aria-hidden="true">
            <span className="l1" />
            <span className="l2" />
            <span className="l3" />
        </span>
    </ButtonBase>
));

MenuToggle.displayName = "MenuToggle";

export default MenuToggle;
