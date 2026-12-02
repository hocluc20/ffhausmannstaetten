import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import DirectionsRunOutlinedIcon from "@mui/icons-material/DirectionsRunOutlined";
import EngineeringOutlinedIcon from "@mui/icons-material/EngineeringOutlined";
import FireTruckOutlinedIcon from "@mui/icons-material/FireTruckOutlined";

/**
 * Was bei einer Alarmierung einer Freiwilligen Feuerwehr passiert - als
 * allgemeiner Ablauf, bewusst ohne Zeiten oder Einsatzdaten.
 */
export const ALARM_STEPS = [
    { icon: CampaignOutlinedIcon, title: "Alarmierung", text: "Sirene, Handy und/oder Pager rufen die Einsatzkräfte - egal ob bei der Arbeit, zu Hause oder in der Nacht." },
    { icon: DirectionsRunOutlinedIcon, title: "Ins Feuerwehrhaus", text: "Die Mitglieder lassen alles liegen und kommen so schnell wie möglich ins Feuerwehrhaus." },
    { icon: EngineeringOutlinedIcon, title: "Ausrüsten", text: "Einsatzbekleidung an, Fahrzeuge besetzen - jeder Handgriff ist geübt." },
    { icon: FireTruckOutlinedIcon, title: "Ausrücken", text: "Tore auf, Blaulicht an: Die Fahrzeuge fahren zur Einsatzstelle." },
] as const;

/** Dauer eines Schritts in ms (Alarm-Simulation). */
export const STEP_MS = 1700;
