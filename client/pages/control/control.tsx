import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Header from "../header/header";
import style from "../feature-page.module.css";
import automationStyle from "./control.module.css";

type WindowAutomationSettings = {
    enabled: boolean;
    temperatureLow: number;
    temperatureHigh: number;
    humidityLow: number;
    humidityHigh: number;
    openAt: string;
    closeAt: string;
};

type PumpAutomationSettings = {
    enabled: boolean;
    durationSeconds: number;
    intervalDays: number;
    timesOfDay: string[];
};

type LightAutomationSettings = {
    enabled: boolean;
    onAt: string;
    offAt: string;
};

type LightCommand = {
    state: "on" | "off";
    sentAt: string;
};

type LightStatus = {
    brokerConnected: boolean;
    lastCommand: LightCommand | null;
};

const apiBaseUrl = import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:3000`;

function isLightStatus(value: unknown): value is LightStatus {
    if (typeof value !== "object" || value === null) return false;
    const candidate = value as Record<string, unknown>;
    return (
        typeof candidate.brokerConnected === "boolean" &&
        (candidate.lastCommand === null || isLightCommand(candidate.lastCommand))
    );
}

function isLightAutomationSettings(value: unknown): value is LightAutomationSettings {
    if (typeof value !== "object" || value === null) return false;
    const candidate = value as Record<string, unknown>;
    const isTime = (time: unknown) =>
        typeof time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
    return (
        typeof candidate.enabled === "boolean" &&
        isTime(candidate.onAt) &&
        isTime(candidate.offAt) &&
        candidate.onAt !== candidate.offAt
    );
}

function isLightCommand(value: unknown): value is LightCommand {
    if (typeof value !== "object" || value === null) return false;
    const candidate = value as Record<string, unknown>;
    return (
        (candidate.state === "on" || candidate.state === "off") &&
        typeof candidate.sentAt === "string" &&
        !Number.isNaN(new Date(candidate.sentAt).getTime())
    );
}

function isPumpAutomationSettings(value: unknown): value is PumpAutomationSettings {
    if (typeof value !== "object" || value === null) return false;
    const candidate = value as Record<string, unknown>;
    return (
        typeof candidate.enabled === "boolean" &&
        typeof candidate.durationSeconds === "number" &&
        Number.isInteger(candidate.durationSeconds) &&
        candidate.durationSeconds >= 1 &&
        candidate.durationSeconds <= 86400 &&
        typeof candidate.intervalDays === "number" &&
        Number.isInteger(candidate.intervalDays) &&
        candidate.intervalDays >= 1 &&
        candidate.intervalDays <= 365 &&
        Array.isArray(candidate.timesOfDay) &&
        candidate.timesOfDay.length >= 1 &&
        candidate.timesOfDay.length <= 8 &&
        candidate.timesOfDay.every((time) => typeof time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) &&
        new Set(candidate.timesOfDay).size === candidate.timesOfDay.length
    );
}

function getFirstAvailableTime(times: string[]): string {
    for (let hour = 0; hour < 24; hour += 1) {
        const time = `${String(hour).padStart(2, "0")}:00`;
        if (!times.includes(time)) return time;
    }
    return "00:00";
}

function isWindowAutomationSettings(value: unknown): value is WindowAutomationSettings {
    if (typeof value !== "object" || value === null) return false;
    const candidate = value as Record<string, unknown>;
    return (
        typeof candidate.enabled === "boolean" &&
        typeof candidate.temperatureLow === "number" &&
        typeof candidate.temperatureHigh === "number" &&
        typeof candidate.humidityLow === "number" &&
        typeof candidate.humidityHigh === "number" &&
        typeof candidate.openAt === "string" &&
        typeof candidate.closeAt === "string"
    );
}

async function getErrorMessage(response: Response): Promise<string> {
    const body: unknown = await response.json().catch(() => null);
    if (typeof body === "object" && body !== null && "error" in body && typeof body.error === "string") {
        return body.error;
    }
    return "Une erreur est survenue. Veuillez réessayer.";
}

function Control() {
    const [settings, setSettings] = useState<WindowAutomationSettings | null>(null);
    const [pumpSettings, setPumpSettings] = useState<PumpAutomationSettings | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [saved, setSaved] = useState(false);
    const [pumpLoading, setPumpLoading] = useState(true);
    const [pumpSaving, setPumpSaving] = useState(false);
    const [pumpError, setPumpError] = useState("");
    const [pumpSaved, setPumpSaved] = useState(false);
    const [lightSettings, setLightSettings] = useState<LightAutomationSettings | null>(null);
    const [lightCommand, setLightCommand] = useState<LightCommand | null>(null);
    const [lightBrokerConnected, setLightBrokerConnected] = useState(false);
    const [lightLoading, setLightLoading] = useState(true);
    const [lightCommandLoading, setLightCommandLoading] = useState(true);
    const [lightSaving, setLightSaving] = useState(false);
    const [lightSending, setLightSending] = useState(false);
    const [lightError, setLightError] = useState("");
    const [lightCommandError, setLightCommandError] = useState("");
    const [lightSaved, setLightSaved] = useState(false);
    const [lightFeedback, setLightFeedback] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function loadSettings() {
            try {
                const response = await fetch(`${apiBaseUrl}/api/fenetre/automatisation`);
                if (!response.ok) throw new Error(await getErrorMessage(response));
                const result: unknown = await response.json();
                if (!isWindowAutomationSettings(result)) {
                    throw new Error("La configuration reçue par le serveur est invalide.");
                }
                if (!cancelled) setSettings(result);
            } catch (loadError) {
                if (!cancelled) {
                    setError(loadError instanceof Error ? loadError.message : String(loadError));
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        void loadSettings();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;

        async function loadLightSettings() {
            try {
                const response = await fetch(`${apiBaseUrl}/api/lumiere/automatisation`);
                if (!response.ok) throw new Error(await getErrorMessage(response));
                const result: unknown = await response.json();
                if (!isLightAutomationSettings(result)) {
                    throw new Error("La configuration horaire de l’éclairage reçue est invalide.");
                }
                if (!cancelled) setLightSettings(result);
            } catch (loadError) {
                if (!cancelled) {
                    setLightError(loadError instanceof Error ? loadError.message : String(loadError));
                }
            } finally {
                if (!cancelled) setLightLoading(false);
            }
        }

        async function loadLightStatus() {
            try {
                const response = await fetch(`${apiBaseUrl}/api/lumiere`, {
                    headers: { Accept: "application/json" },
                });
                if (!response.ok) throw new Error(await getErrorMessage(response));
                const result: unknown = await response.json();
                if (!isLightStatus(result)) {
                    throw new Error("Le statut MQTT de l’éclairage reçu est invalide.");
                }
                if (!cancelled) {
                    setLightBrokerConnected(result.brokerConnected);
                    setLightCommand(result.lastCommand);
                    setLightCommandError("");
                }
            } catch (loadError) {
                if (!cancelled) {
                    setLightBrokerConnected(false);
                    setLightCommandError(loadError instanceof Error ? loadError.message : String(loadError));
                }
            } finally {
                if (!cancelled) setLightCommandLoading(false);
            }
        }

        void loadLightSettings();
        void loadLightStatus();
        const statusInterval = window.setInterval(() => void loadLightStatus(), 5000);
        return () => {
            cancelled = true;
            window.clearInterval(statusInterval);
        };
    }, []);

    useEffect(() => {
        let cancelled = false;

        async function loadPumpSettings() {
            try {
                const response = await fetch(`${apiBaseUrl}/api/pompe/automatisation`);
                if (!response.ok) throw new Error(await getErrorMessage(response));
                const result: unknown = await response.json();
                if (!isPumpAutomationSettings(result)) {
                    throw new Error("La configuration d’arrosage reçue par le serveur est invalide.");
                }
                if (!cancelled) setPumpSettings(result);
            } catch (loadError) {
                if (!cancelled) {
                    setPumpError(loadError instanceof Error ? loadError.message : String(loadError));
                }
            } finally {
                if (!cancelled) setPumpLoading(false);
            }
        }

        void loadPumpSettings();
        return () => {
            cancelled = true;
        };
    }, []);

    async function saveSettings(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!settings) return;
        if (settings.temperatureLow >= settings.temperatureHigh || settings.humidityLow >= settings.humidityHigh) {
            setError("Chaque seuil bas doit être inférieur au seuil haut correspondant.");
            return;
        }
        if (settings.openAt === settings.closeAt) {
            setError("Les heures d’ouverture et de fermeture doivent être différentes.");
            return;
        }

        setSaving(true);
        setError("");
        setSaved(false);
        try {
            const response = await fetch(`${apiBaseUrl}/api/fenetre/automatisation`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(settings),
            });
            if (!response.ok) throw new Error(await getErrorMessage(response));
            const result: unknown = await response.json();
            if (!isWindowAutomationSettings(result)) {
                throw new Error("La configuration enregistrée par le serveur est invalide.");
            }
            setSettings(result);
            setSaved(true);
        } catch (saveError) {
            setError(saveError instanceof Error ? saveError.message : String(saveError));
        } finally {
            setSaving(false);
        }
    }

    async function setAutomationEnabled(enabled: boolean) {
        if (!settings) return;

        const previousEnabled = settings.enabled;
        setSettings({ ...settings, enabled });
        setSaving(true);
        setError("");
        setSaved(false);
        try {
            const response = await fetch(`${apiBaseUrl}/api/fenetre/automatisation`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ enabled }),
            });
            if (!response.ok) throw new Error(await getErrorMessage(response));
            const result: unknown = await response.json();
            if (!isWindowAutomationSettings(result)) {
                throw new Error("La configuration enregistrée par le serveur est invalide.");
            }
            setSettings((current) => current ? { ...current, enabled: result.enabled } : current);
        } catch (toggleError) {
            setSettings((current) => current ? { ...current, enabled: previousEnabled } : current);
            setError(toggleError instanceof Error ? toggleError.message : String(toggleError));
        } finally {
            setSaving(false);
        }
    }

    async function savePumpSettings(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!pumpSettings) return;
        if (!isPumpAutomationSettings(pumpSettings)) {
            setPumpError("Vérifie la durée en secondes, l’intervalle en jours et les heures sélectionnées.");
            return;
        }

        setPumpSaving(true);
        setPumpError("");
        setPumpSaved(false);
        try {
            const response = await fetch(`${apiBaseUrl}/api/pompe/automatisation`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(pumpSettings),
            });
            if (!response.ok) throw new Error(await getErrorMessage(response));
            const result: unknown = await response.json();
            if (!isPumpAutomationSettings(result)) {
                throw new Error("La configuration enregistrée par le serveur est invalide.");
            }
            setPumpSettings(result);
            setPumpSaved(true);
        } catch (saveError) {
            setPumpError(saveError instanceof Error ? saveError.message : String(saveError));
        } finally {
            setPumpSaving(false);
        }
    }

    async function setPumpAutomationEnabled(enabled: boolean) {
        if (!pumpSettings) return;
        if (enabled && !isPumpAutomationSettings(pumpSettings)) {
            setPumpError("Enregistre une durée, un intervalle et au moins une heure valide avant d’activer l’automatisation.");
            return;
        }

        const previousEnabled = pumpSettings.enabled;
        setPumpSettings({ ...pumpSettings, enabled });
        setPumpSaving(true);
        setPumpError("");
        if (enabled) setPumpSaved(false);
        try {
            const response = await fetch(`${apiBaseUrl}/api/pompe/automatisation`, {
                method: enabled ? "PUT" : "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(enabled ? { ...pumpSettings, enabled } : { enabled }),
            });
            if (!response.ok) throw new Error(await getErrorMessage(response));
            const result: unknown = await response.json();
            if (!isPumpAutomationSettings(result)) {
                throw new Error("La configuration enregistrée par le serveur est invalide.");
            }
            if (enabled) {
                setPumpSettings(result);
                setPumpSaved(true);
            } else {
                setPumpSettings((current) => current ? { ...current, enabled: false } : current);
            }
        } catch (toggleError) {
            setPumpSettings((current) => current ? { ...current, enabled: previousEnabled } : current);
            setPumpError(toggleError instanceof Error ? toggleError.message : String(toggleError));
        } finally {
            setPumpSaving(false);
        }
    }

    async function saveLightSettings(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!lightSettings) return;
        if (!isLightAutomationSettings(lightSettings)) {
            setLightError("Choisis deux heures valides et différentes.");
            return;
        }

        setLightSaving(true);
        setLightError("");
        setLightSaved(false);
        try {
            const response = await fetch(`${apiBaseUrl}/api/lumiere/automatisation`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(lightSettings),
            });
            if (!response.ok) throw new Error(await getErrorMessage(response));
            const result: unknown = await response.json();
            if (!isLightAutomationSettings(result)) {
                throw new Error("Les horaires enregistrés par le serveur sont invalides.");
            }
            setLightSettings(result);
            setLightSaved(true);
        } catch (saveError) {
            setLightError(saveError instanceof Error ? saveError.message : String(saveError));
        } finally {
            setLightSaving(false);
        }
    }

    async function setLightAutomationEnabled(enabled: boolean) {
        if (!lightSettings) return;
        if (enabled && !isLightAutomationSettings(lightSettings)) {
            setLightError("Choisis deux heures valides et différentes avant d’activer l’horaire.");
            return;
        }

        const previousEnabled = lightSettings.enabled;
        setLightSettings({ ...lightSettings, enabled });
        setLightSaving(true);
        setLightError("");
        setLightSaved(false);
        try {
            const response = await fetch(`${apiBaseUrl}/api/lumiere/automatisation`, {
                method: enabled ? "PUT" : "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(enabled ? { ...lightSettings, enabled } : { enabled }),
            });
            if (!response.ok) throw new Error(await getErrorMessage(response));
            const result: unknown = await response.json();
            if (!isLightAutomationSettings(result)) {
                throw new Error("Les horaires enregistrés par le serveur sont invalides.");
            }
            if (enabled) {
                setLightSettings(result);
                setLightSaved(true);
            } else {
                setLightSettings((current) => current ? { ...current, enabled: false } : current);
            }
        } catch (toggleError) {
            setLightSettings((current) => current ? { ...current, enabled: previousEnabled } : current);
            setLightError(toggleError instanceof Error ? toggleError.message : String(toggleError));
        } finally {
            setLightSaving(false);
        }
    }

    async function setLightState(state: LightCommand["state"]) {
        setLightSending(true);
        setLightCommandError("");
        setLightFeedback("");
        try {
            const response = await fetch(`${apiBaseUrl}/api/lumiere`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ state }),
            });
            if (!response.ok) throw new Error(await getErrorMessage(response));
            const result: unknown = await response.json();
            if (!isLightCommand(result)) {
                throw new Error("La commande reçue par le serveur est invalide.");
            }
            setLightCommand(result);
            setLightFeedback(`Commande « ${state === "on" ? "allumer" : "éteindre"} » envoyée.`);
        } catch (commandError) {
            setLightCommandError(commandError instanceof Error ? commandError.message : String(commandError));
        } finally {
            setLightSending(false);
        }
    }

    return (
        <div className={style.page}>
            <div className={style.shell}>
                <Header />

                <main id="main-content" tabIndex={-1}>
                    <section className={style.heading}>
                        <div>
                            <p className={style.eyebrow}>ZONE DE CULTURE / ÉQUIPEMENTS</p>
                            <h1>Contrôle</h1>
                            <p className={style.subtitle}>État des équipements et commandes de la serre.</p>
                        </div>
                        <span className={style.statusBadge}>
                            <span className={style.statusDot} aria-hidden="true" />
                            {settings && pumpSettings && lightSettings
                                ? settings.enabled || pumpSettings.enabled || lightSettings.enabled
                                    ? "AUTOMATISATIONS ACTIVÉES"
                                    : "AUTOMATISATIONS DÉSACTIVÉES"
                                : "CHARGEMENT DES RÉGLAGES"}
                        </span>
                    </section>

                    <section className={style.manualControlGrid} aria-label="Commandes manuelles">
                        <article className={style.manualControlCard}>
                            <div className={style.manualControlHeader}>
                                <span className={style.equipmentIcon} aria-hidden="true">↻</span>
                                <div>
                                    <p className={style.panelEyebrow}>ARROSAGE</p>
                                    <h2 className={style.panelTitle}>Pompe</h2>
                                </div>
                                <span className={style.equipmentState}>COMMANDE MQTT</span>
                            </div>
                            <p className={style.panelText}>
                                Les démarrages manuels depuis la page Pompe utilisent la durée configurée ici.
                            </p>
                            <form className={automationStyle.settingsForm} onSubmit={savePumpSettings}>
                                <div className={automationStyle.formHeading}>
                                    <div>
                                        <p className={style.panelEyebrow}>RÉGLAGES</p>
                                        <h3 className={style.panelTitle}>Durée et automatisation</h3>
                                    </div>
                                    <label className={automationStyle.toggleLabel}>
                                        <input
                                            type="checkbox"
                                            checked={pumpSettings?.enabled ?? false}
                                            disabled={pumpLoading || pumpSaving || !pumpSettings}
                                            onChange={(event) => {
                                                void setPumpAutomationEnabled(event.currentTarget.checked);
                                            }}
                                        />
                                        <span>Automatiser</span>
                                    </label>
                                </div>

                                {pumpLoading && <p className={automationStyle.formMessage}>Chargement des réglages…</p>}
                                {!pumpLoading && pumpSettings && (
                                    <>
                                        <fieldset className={automationStyle.fieldset} disabled={pumpSaving}>
                                            <legend>Cycle d’arrosage</legend>
                                            <div className={automationStyle.fieldGrid}>
                                                <label className={automationStyle.field}>
                                                    <span>Durée de chaque arrosage (secondes)</span>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        max="86400"
                                                        step="1"
                                                        required
                                                        value={pumpSettings.durationSeconds}
                                                        onChange={(event) => {
                                                            setPumpSettings({ ...pumpSettings, durationSeconds: Number(event.currentTarget.value) });
                                                            setPumpSaved(false);
                                                        }}
                                                    />
                                                </label>
                                                <label className={automationStyle.field}>
                                                    <span>Intervalle entre cycles (jours)</span>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        max="365"
                                                        step="1"
                                                        required
                                                        value={pumpSettings.intervalDays}
                                                        onChange={(event) => {
                                                            setPumpSettings({ ...pumpSettings, intervalDays: Number(event.currentTarget.value) });
                                                            setPumpSaved(false);
                                                        }}
                                                    />
                                                </label>
                                            </div>
                                            <div className={automationStyle.timeList}>
                                                {pumpSettings.timesOfDay.map((time, index) => (
                                                    <label className={automationStyle.field} key={`${index}-${time}`}>
                                                        <span>Heure de démarrage {index + 1}</span>
                                                        <span className={automationStyle.timeInputRow}>
                                                            <input
                                                                type="time"
                                                                required
                                                                value={time}
                                                                onChange={(event) => {
                                                                    const timesOfDay = [...pumpSettings.timesOfDay];
                                                                    timesOfDay[index] = event.currentTarget.value;
                                                                    setPumpSettings({ ...pumpSettings, timesOfDay });
                                                                    setPumpSaved(false);
                                                                }}
                                                            />
                                                            {pumpSettings.timesOfDay.length > 1 && (
                                                                <button
                                                                    className={automationStyle.removeTimeButton}
                                                                    type="button"
                                                                    aria-label={`Supprimer l’heure ${index + 1}`}
                                                                    onClick={() => {
                                                                        setPumpSettings({
                                                                            ...pumpSettings,
                                                                            timesOfDay: pumpSettings.timesOfDay.filter((_, timeIndex) => timeIndex !== index),
                                                                        });
                                                                        setPumpSaved(false);
                                                                    }}
                                                                >
                                                                    ×
                                                                </button>
                                                            )}
                                                        </span>
                                                    </label>
                                                ))}
                                            </div>
                                            <button
                                                className={automationStyle.addTimeButton}
                                                type="button"
                                                disabled={pumpSettings.timesOfDay.length >= 8}
                                                onClick={() => {
                                                    setPumpSettings({
                                                        ...pumpSettings,
                                                        timesOfDay: [...pumpSettings.timesOfDay, getFirstAvailableTime(pumpSettings.timesOfDay)],
                                                    });
                                                    setPumpSaved(false);
                                                }}
                                            >
                                                Ajouter une heure
                                            </button>
                                            <p className={automationStyle.hint}>
                                                La durée s’applique aux démarrages manuels et automatiques. Les heures sélectionnées sont répétées tous les N jours, selon l’intervalle choisi.
                                            </p>
                                        </fieldset>

                                        <div className={automationStyle.formFooter}>
                                            <button className={automationStyle.saveButton} type="submit" disabled={pumpSaving}>
                                                {pumpSaving ? "Enregistrement…" : "Enregistrer les réglages"}
                                            </button>
                                            {pumpSaved && <span className={automationStyle.success} role="status">Réglages enregistrés.</span>}
                                        </div>
                                        {pumpSettings.enabled && (
                                            <p className={automationStyle.hint}>
                                                Chaque heure choisie déclenche un cycle tous les {pumpSettings.intervalDays} jour(s).
                                            </p>
                                        )}
                                    </>
                                )}
                                {pumpError && <p className={automationStyle.error} role="alert">{pumpError}</p>}
                            </form>
                            <Link className={style.actionLink} to="/pompe">Ouvrir les commandes</Link>
                        </article>

                        <article className={style.manualControlCard}>
                            <div className={style.manualControlHeader}>
                                <span className={style.equipmentIcon} aria-hidden="true">↗</span>
                                <div>
                                    <p className={style.panelEyebrow}>AÉRATION</p>
                                    <h2 className={style.panelTitle}>Fenêtre</h2>
                                </div>
                                <span className={style.equipmentState}>AUTOMATISATION</span>
                            </div>
                            <form className={automationStyle.settingsForm} onSubmit={saveSettings}>
                                <div className={automationStyle.formHeading}>
                                    <div>
                                        <p className={style.panelEyebrow}>RÉGLAGES</p>
                                        <h3 className={style.panelTitle}>Automatisation de la fenêtre</h3>
                                    </div>
                                    <label className={automationStyle.toggleLabel}>
                                        <input
                                            type="checkbox"
                                            checked={settings?.enabled ?? false}
                                            disabled={loading || saving || !settings}
                                            onChange={(event) => {
                                                const enabled = event.currentTarget.checked;
                                                void setAutomationEnabled(enabled);
                                            }}
                                        />
                                        <span>Activer</span>
                                    </label>
                                </div>

                                {loading && <p className={automationStyle.formMessage}>Chargement des réglages…</p>}
                                {!loading && settings && (
                                    <>
                                        <fieldset className={automationStyle.fieldset} disabled={!settings.enabled || saving}>
                                            <legend>Seuils de température et d’humidité</legend>
                                            <div className={automationStyle.fieldGrid}>
                                                <label className={automationStyle.field}>
                                                    <span>Température basse (°C)</span>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max="50"
                                                        step="0.5"
                                                        required
                                                        value={settings.temperatureLow}
                                                        onChange={(event) => {
                                                            setSettings({ ...settings, temperatureLow: Number(event.currentTarget.value) });
                                                            setSaved(false);
                                                        }}
                                                    />
                                                </label>
                                                <label className={automationStyle.field}>
                                                    <span>Température haute (°C)</span>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max="50"
                                                        step="0.5"
                                                        required
                                                        value={settings.temperatureHigh}
                                                        onChange={(event) => {
                                                            setSettings({ ...settings, temperatureHigh: Number(event.currentTarget.value) });
                                                            setSaved(false);
                                                        }}
                                                    />
                                                </label>
                                                <label className={automationStyle.field}>
                                                    <span>Humidité basse (%)</span>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max="100"
                                                        step="1"
                                                        required
                                                        value={settings.humidityLow}
                                                        onChange={(event) => {
                                                            setSettings({ ...settings, humidityLow: Number(event.currentTarget.value) });
                                                            setSaved(false);
                                                        }}
                                                    />
                                                </label>
                                                <label className={automationStyle.field}>
                                                    <span>Humidité haute (%)</span>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max="100"
                                                        step="1"
                                                        required
                                                        value={settings.humidityHigh}
                                                        onChange={(event) => {
                                                            setSettings({ ...settings, humidityHigh: Number(event.currentTarget.value) });
                                                            setSaved(false);
                                                        }}
                                                    />
                                                </label>
                                            </div>
                                            <p className={automationStyle.hint}>
                                                Un seuil haut ouvre la fenêtre; un seuil bas la ferme.
                                            </p>
                                            <div className={automationStyle.fieldGrid}>
                                                <label className={automationStyle.field}>
                                                    <span>Heure d’ouverture</span>
                                                    <input
                                                        type="time"
                                                        required
                                                        value={settings.openAt}
                                                        onChange={(event) => {
                                                            setSettings({ ...settings, openAt: event.currentTarget.value });
                                                            setSaved(false);
                                                        }}
                                                    />
                                                </label>
                                                <label className={automationStyle.field}>
                                                    <span>Heure de fermeture</span>
                                                    <input
                                                        type="time"
                                                        required
                                                        value={settings.closeAt}
                                                        onChange={(event) => {
                                                            setSettings({ ...settings, closeAt: event.currentTarget.value });
                                                            setSaved(false);
                                                        }}
                                                    />
                                                </label>
                                            </div>
                                        </fieldset>

                                        <div className={automationStyle.formFooter}>
                                            <button className={automationStyle.saveButton} type="submit" disabled={saving}>
                                                {saving ? "Enregistrement…" : "Enregistrer les réglages"}
                                            </button>
                                            {saved && <span className={automationStyle.success} role="status">Réglages enregistrés.</span>}
                                        </div>
                                    </>
                                )}
                                {error && <p className={automationStyle.error} role="alert">{error}</p>}
                            </form>
                        </article>

                        <article className={style.manualControlCard}>
                            <div className={style.manualControlHeader}>
                                <span className={style.equipmentIcon} aria-hidden="true">☀</span>
                                <div>
                                    <p className={style.panelEyebrow}>ÉCLAIRAGE</p>
                                    <h2 className={style.panelTitle}>Lumière</h2>
                                </div>
                                <span className={style.equipmentState}>
                                    {lightCommandLoading ? "CHARGEMENT" : lightBrokerConnected ? "BROKER CONNECTÉ" : "BROKER INDISPONIBLE"}
                                </span>
                            </div>
                            <p className={style.panelText}>
                                Dernière commande : {lightCommand ? lightCommand.state === "on" ? "allumée" : "éteinte" : "aucune"}.
                                L’état physique n’est pas mesuré.
                            </p>
                            <div className={`${style.controls} ${automationStyle.lightControls}`}>
                                <button
                                    className={automationStyle.lightButton}
                                    type="button"
                                    disabled={lightCommandLoading || lightSending || !lightBrokerConnected}
                                    onClick={() => void setLightState("on")}
                                >
                                    {lightSending ? "Envoi…" : "Allumer"}
                                </button>
                                <button
                                    className={`${automationStyle.lightButton} ${automationStyle.lightButtonSecondary}`}
                                    type="button"
                                    disabled={lightCommandLoading || lightSending || !lightBrokerConnected}
                                    onClick={() => void setLightState("off")}
                                >
                                    Éteindre
                                </button>
                            </div>
                            {lightCommandError && <p className={automationStyle.error} role="alert">{lightCommandError}</p>}
                            {lightFeedback && <p className={automationStyle.success} role="status">{lightFeedback}</p>}

                            <form className={automationStyle.settingsForm} onSubmit={saveLightSettings}>
                                <div className={automationStyle.formHeading}>
                                    <div>
                                        <p className={style.panelEyebrow}>AUTOMATISATION</p>
                                        <h3 className={style.panelTitle}>Créneau horaire</h3>
                                    </div>
                                    <label className={automationStyle.toggleLabel}>
                                        <input
                                            type="checkbox"
                                            checked={lightSettings?.enabled ?? false}
                                            disabled={lightLoading || lightSaving || !lightSettings}
                                            onChange={(event) => {
                                                void setLightAutomationEnabled(event.currentTarget.checked);
                                            }}
                                        />
                                        <span>Activer</span>
                                    </label>
                                </div>

                                {lightLoading && <p className={automationStyle.formMessage}>Chargement des horaires…</p>}
                                {!lightLoading && lightSettings && (
                                    <>
                                        <fieldset className={automationStyle.fieldset} disabled={lightSaving}>
                                            <legend>Horaire quotidien</legend>
                                            <div className={automationStyle.fieldGrid}>
                                                <label className={automationStyle.field}>
                                                    <span>Allumer à</span>
                                                    <input
                                                        type="time"
                                                        required
                                                        value={lightSettings.onAt}
                                                        onChange={(event) => {
                                                            setLightSettings({ ...lightSettings, onAt: event.currentTarget.value });
                                                            setLightSaved(false);
                                                        }}
                                                    />
                                                </label>
                                                <label className={automationStyle.field}>
                                                    <span>Éteindre à</span>
                                                    <input
                                                        type="time"
                                                        required
                                                        value={lightSettings.offAt}
                                                        onChange={(event) => {
                                                            setLightSettings({ ...lightSettings, offAt: event.currentTarget.value });
                                                            setLightSaved(false);
                                                        }}
                                                    />
                                                </label>
                                            </div>
                                            <p className={automationStyle.hint}>
                                                Le créneau se répète chaque jour selon l’heure locale du serveur et peut traverser minuit. L’horaire automatique reprend la main au prochain contrôle (au plus tard 15 secondes).
                                            </p>
                                        </fieldset>

                                        <div className={automationStyle.formFooter}>
                                            <button className={automationStyle.saveButton} type="submit" disabled={lightSaving}>
                                                {lightSaving ? "Enregistrement…" : "Enregistrer l’horaire"}
                                            </button>
                                            {lightSaved && <span className={automationStyle.success} role="status">Horaire enregistré.</span>}
                                        </div>
                                    </>
                                )}
                                {lightError && <p className={automationStyle.error} role="alert">{lightError}</p>}
                            </form>
                        </article>
                    </section>

                    <section className={style.infoBanner}>
                        <span className={style.infoIcon} aria-hidden="true">i</span>
                        <div>
                            <p className={style.panelEyebrow}>FONCTIONNEMENT</p>
                            <p className={style.infoText}>
                                Les créneaux déclenchent une ouverture et une fermeture chaque jour. Les seuils de
                                température et d’humidité restent actifs en permanence et peuvent modifier l’état
                                de la fenêtre après une commande programmée.
                            </p>
                        </div>
                    </section>
                </main>

                <footer className={style.footer}>
                    <span>SERRE / CONTRÔLE</span>
                    <span>Commandes manuelles</span>
                </footer>
            </div>
        </div>
    );
}

export default Control;