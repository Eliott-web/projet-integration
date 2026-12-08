import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { isPumpActive, isPumpCommand, type PumpCommand } from "../../src/pumpStatus";
import Header from "../header/header";
import style from "../feature-page.module.css";
import pageStyle from "./pompe.module.css";

type PumpStatus = {
    lastCommand: PumpCommand | null;
    brokerConnected: boolean;
    durationSeconds: number;
};

const apiBaseUrl = import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:3000`;

function isPumpStatus(value: unknown): value is PumpStatus {
    if (typeof value !== "object" || value === null) return false;
    const candidate = value as Record<string, unknown>;
    return (
        typeof candidate.brokerConnected === "boolean" &&
        typeof candidate.durationSeconds === "number" &&
        Number.isInteger(candidate.durationSeconds) &&
        candidate.durationSeconds >= 1 &&
        candidate.durationSeconds <= 86400 &&
        (candidate.lastCommand === null || isPumpCommand(candidate.lastCommand))
    );
}

async function getErrorMessage(response: Response): Promise<string> {
    const body: unknown = await response.json().catch(() => null);
    if (typeof body === "object" && body !== null && "error" in body && typeof body.error === "string") {
        return body.error;
    }
    return "Une erreur est survenue. Veuillez réessayer.";
}

function Pompe() {
    const [lastCommand, setLastCommand] = useState<PumpCommand | null>(null);
    const [brokerConnected, setBrokerConnected] = useState(false);
    const [durationSeconds, setDurationSeconds] = useState<number | null>(null);
    const [currentTime, setCurrentTime] = useState(() => Date.now());
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [feedback, setFeedback] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function loadPumpStatus() {
            try {
                const response = await fetch(`${apiBaseUrl}/api/pompe`, {
                    headers: { Accept: "application/json" },
                });
                if (!response.ok) throw new Error(await getErrorMessage(response));

                const result: unknown = await response.json();
                if (!isPumpStatus(result)) {
                    throw new Error("Le statut de la pompe reçu par le serveur est invalide.");
                }

                if (!cancelled) {
                    setBrokerConnected(result.brokerConnected);
                    setLastCommand(result.lastCommand);
                    setDurationSeconds(result.durationSeconds);
                    setError("");
                }
            } catch (loadError) {
                if (!cancelled) {
                    setBrokerConnected(false);
                    setError(loadError instanceof Error ? loadError.message : String(loadError));
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        void loadPumpStatus();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (!lastCommand || lastCommand.state !== "on" || lastCommand.durationSeconds === undefined) return;

        const stopsAt = new Date(lastCommand.sentAt).getTime() + lastCommand.durationSeconds * 1000;
        const timeoutId = window.setTimeout(
            () => setCurrentTime(Date.now()),
            Math.max(0, stopsAt - Date.now()),
        );
        return () => window.clearTimeout(timeoutId);
    }, [lastCommand]);

    async function setPumpState(state: PumpCommand["state"]) {
        setSending(true);
        setError("");
        setFeedback("");
        try {
            const response = await fetch(`${apiBaseUrl}/api/pompe`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ state }),
            });
            if (!response.ok) throw new Error(await getErrorMessage(response));

            const result: unknown = await response.json();
            if (!isPumpCommand(result)) {
                throw new Error("La commande reçue par le serveur est invalide.");
            }
            setLastCommand(result);
            setCurrentTime(Date.now());
            setFeedback(`Commande « ${state === "on" ? "démarrer" : "arrêter"} » envoyée.`);
        } catch (commandError) {
            setError(commandError instanceof Error ? commandError.message : String(commandError));
        } finally {
            setSending(false);
        }
    }

    const pumpIsRunning = isPumpActive(lastCommand, currentTime);

    return (
        <div className={style.page}>
            <div className={style.shell}>
                <Header />

                <main id="main-content" tabIndex={-1}>
                    <section className={style.heading}>
                        <div>
                            <p className={style.eyebrow}>ZONE DE CULTURE / ARROSAGE</p>
                            <h1>Arrosage</h1>
                            <p className={style.subtitle}>
                                Consulte l’état de la pompe et ses commandes.
                            </p>
                        </div>
                        <span className={style.statusBadge}>
                            <span className={`${style.statusDot} ${brokerConnected ? pageStyle.connectedDot : ""}`} aria-hidden="true" />
                            {loading ? "VÉRIFICATION MQTT" : brokerConnected ? "POMPE CONNECTÉ" : "POMPE INDISPONIBLE"}
                        </span>
                    </section>

                    <section className={style.grid} aria-label="État et commandes de la pompe">
                        <article className={style.panel}>
                            <p className={style.panelEyebrow}>ÉTAT DE L’ÉQUIPEMENT</p>
                            <h2 className={style.panelTitle}>Arrosage</h2>
                            <div className={style.metricArea} aria-live="polite">
                                <span className={style.metricLabel}>ÉTAT DU CYCLE (ESTIMÉ)</span>
                                <p className={`${style.metric} ${pageStyle.stateLabel}`}>
                                    {lastCommand ? pumpIsRunning ? "En marche" : "À l’arrêt" : "Aucune commande"}
                                </p>
                                <p className={style.metricCaption}>
                                    Un démarrage lance un cycle de {durationSeconds ?? "…"} seconde(s), puis s’arrête automatiquement.
                                </p>
                            </div>
                        </article>

                        <aside className={style.infoPanel}>
                            <p className={style.panelEyebrow}>COMMANDE MANUELLE</p>
                            <h2 className={style.panelTitle}>Piloter la pompe</h2>
                            <div className={style.controls}>
                                <button
                                    className={`${style.controlButton} ${pageStyle.controlButton}`}
                                    type="button"
                                    disabled={loading || sending || !brokerConnected}
                                    onClick={() => void setPumpState("on")}
                                >
                                    {sending ? "Envoi…" : "Démarrer"}
                                </button>
                                <button
                                    className={`${style.controlButton} ${style.controlButtonSecondary} ${pageStyle.controlButtonSecondary}`}
                                    type="button"
                                    disabled={loading || sending || !brokerConnected}
                                    onClick={() => void setPumpState("off")}
                                >
                                    Arrêter
                                </button>
                            </div>
                            {error && <p className={pageStyle.error} role="alert">{error}</p>}
                            {feedback && <p className={pageStyle.feedback} role="status">{feedback}</p>}
                            {!error && !feedback && (
                                <p className={style.infoText}>
                                    {loading ? "Vérification de la connexion MQTT…" : brokerConnected
                                        ? "La commande est envoyée au broker, sans retour d’état matériel."
                                        : "Les commandes sont désactivées car le broker MQTT est indisponible."}
                                </p>
                            )}
                        </aside>
                    </section>

                    <section className={style.infoBanner}>
                        <span className={style.infoIcon} aria-hidden="true">i</span>
                        <div>
                            <p className={style.panelEyebrow}>INFORMATION</p>
                            <p className={style.infoText}>
                                L’état affiché est calculé d’après la commande et sa durée; la pompe ne transmet pas de
                                confirmation de son état physique.
                            </p>
                            <Link className={style.actionLink} to="/control">
                                Retour aux équipements
                            </Link>
                        </div>
                    </section>
                </main>

                <footer className={style.footer}>
                    <span>SERRE / ARROSAGE</span>
                    <span>Arrosage manuel</span>
                </footer>
            </div>
        </div>
    );
}

export default Pompe;