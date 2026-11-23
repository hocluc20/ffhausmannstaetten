import React, { useEffect, useRef } from "react";
import { animate, useInView, useReducedMotion } from "motion/react";

interface CountUpProps {
    value: number;
    /** Dauer in Sekunden. */
    duration?: number;
    /** Verzögerung in Sekunden, z. B. um auf eine Einblendung zu warten. */
    delay?: number;
}

const format = new Intl.NumberFormat("de-AT");

/**
 * Zählt einmalig bis `value`, sobald die Zahl sichtbar wird.
 *
 * Schreibt direkt in den Textknoten statt über State: kein Re-Render pro
 * Frame. Ohne JavaScript oder bei reduzierter Bewegung steht sofort der
 * Endwert da. Ersetzt react-countup, das bei nachgeladenen Werten auf
 * ein nicht mehr vorhandenes Element zugegriffen hat.
 */
const CountUp: React.FC<CountUpProps> = ({ value, duration = 1.4, delay = 0 }) => {
    const ref = useRef<HTMLSpanElement | null>(null);
    const inView = useInView(ref, { once: true, amount: 0.6 });
    const reduced = useReducedMotion();
    const started = useRef(false);

    useEffect(() => {
        const node = ref.current;
        if (!node) return;

        // Schon gezählt (oder keine Animation gewünscht): Wert nachführen.
        if (reduced || started.current) {
            node.textContent = format.format(value);
            return;
        }
        if (!inView || value === 0) return;

        started.current = true;
        const controls = animate(0, value, {
            duration,
            delay,
            ease: [0.16, 1, 0.3, 1],
            onUpdate: (latest) => {
                node.textContent = format.format(Math.round(latest));
            },
        });
        return () => {
            controls.stop();
            started.current = false;
        };
    }, [inView, value, duration, delay, reduced]);

    return <span ref={ref}>{format.format(reduced ? value : 0)}</span>;
};

export default CountUp;
