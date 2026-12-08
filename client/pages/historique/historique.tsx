import { useEffect, useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import Header from "../header/header";
import style from "./historique.module.css";
import pageStyle from "../feature-page.module.css";

type HistoryEntry = {
    type: "temperature" | "humidite" | "fenetre";
    value: number | "open" | "close";
    recordedAt: string;
};

type TimeRange = "1h" | "24h" | "7j" | "tout";

const apiBaseUrl = import.meta.env.VITE_API_URL ?? `http://${window.location.hostname}:3000`;
const maxHistoryEntries = 500;

function isHistoryEntry(value: unknown): value is HistoryEntry {
    if (typeof value !== "object" || value === null || !("type" in value) || !("value" in value) || !("recordedAt" in value)) {
        return false;
    }

    if (
        typeof value.recordedAt !== "string" ||
        Number.isNaN(new Date(value.recordedAt).getTime())
    ) {
        return false;
    }

    if (value.type === "fenetre") {
        return value.value === "open" || value.value === "close";
    }

    if (value.type === "temperature") {
        return typeof value.value === "number" && Number.isFinite(value.value) && value.value >= 0 && value.value <= 50;
    }

    if (value.type === "humidite") {
        return typeof value.value === "number" && Number.isFinite(value.value) && value.value >= 0 && value.value <= 100;
    }

    return false;
}

function formatTime(value: string): string {
    return new Intl.DateTimeFormat("fr-BE", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
    }).format(new Date(value));
}

function MeasurementChart({
    entries,
    type,
    title,
    unit,
    color,
    maxValue,
}: {
    entries: HistoryEntry[];
    type: "temperature" | "humidite";
    title: string;
    unit: "°C" | "%";
    color: string;
    maxValue: number;
}) {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
    const points = entries
        .filter((entry): entry is HistoryEntry & { value: number } => entry.type === type && typeof entry.value === "number")
        .map((entry) => ({
            ...entry,
            timestamp: new Date(entry.recordedAt).getTime(),
        }));
    const minTime = points[0]?.timestamp ?? 0;
    const maxTime = points.at(-1)?.timestamp ?? minTime;
    const span = maxTime - minTime;
    const coordinates = points.map((point, index) => ({
        ...point,
        x: points.length < 2 || span === 0 ? 72 + index * 840 / Math.max(points.length - 1, 1) : 72 + ((point.timestamp - minTime) / span) * 840,
        y: 224 - (point.value / maxValue) * 176,
    }));
    const linePath = coordinates.reduce((path, point, index) => {
        if (index === 0) return `M ${point.x} ${point.y}`;
        const previous = coordinates[index - 1];
        const controlOffset = (point.x - previous.x) / 3;
        return `${path} C ${previous.x + controlOffset} ${previous.y}, ${point.x - controlOffset} ${point.y}, ${point.x} ${point.y}`;
    }, "");
    const areaPath = coordinates.length > 0
        ? `${linePath} L ${coordinates.at(-1)!.x} 224 L ${coordinates[0].x} 224 Z`
        : "";
    const latestPoint = coordinates.at(-1);
    const hoveredPoint = hoveredIndex === null ? undefined : coordinates[hoveredIndex];
    const gradientId = `${type}-gradient`;
    const gridValues = Array.from({ length: 5 }, (_, step) => maxValue - step * (maxValue / 4));
    const handleChartPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const pointerX = ((event.clientX - bounds.left) / bounds.width) * 960;
        let closestIndex = 0;
        let closestDistance = Number.POSITIVE_INFINITY;

        coordinates.forEach((point, index) => {
            const distance = Math.abs(point.x - pointerX);
            if (distance < closestDistance) {
                closestIndex = index;
                closestDistance = distance;
            }
        });

        setHoveredIndex((currentIndex) => currentIndex === closestIndex ? currentIndex : closestIndex);
    };
    const tooltipX = hoveredPoint ? Math.min(Math.max(hoveredPoint.x - 70, 76), 780) : 0;
    const tooltipY = hoveredPoint ? Math.max(hoveredPoint.y - 72, 4) : 0;

    return (
        <article className={style.chartCard}>
            <div className={style.chartHeading}>
                <div className={style.chartTitle}>
                    <span className={style.chartIcon} style={{ color }} aria-hidden="true">
                        {type === "temperature" ? "°" : "%"}
                    </span>
                    <p className={pageStyle.panelEyebrow}>MESURES REÇUES</p>
                    <h2>{title}</h2>
                </div>
                <div className={style.latestMetric}>
                    <span className={style.latestLabel}>DERNIÈRE VALEUR</span>
                    <span className={style.latestValue} style={{ color }}>
                        {latestPoint ? `${latestPoint.value.toLocaleString("fr-BE", { maximumFractionDigits: 1 })} ${unit}` : "—"}
                    </span>
                </div>
            </div>
            {coordinates.length > 0 ? (
                <>
                    <div className={style.chartWrap}>
                        <svg
                            className={style.chart}
                            viewBox="0 0 960 280"
                            role="img"
                            aria-label={`Graphique de ${title.toLowerCase()}`}
                            onPointerMove={handleChartPointerMove}
                            onPointerLeave={() => setHoveredIndex(null)}
                        >
                            <defs>
                                <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                                    <stop offset="0%" stopColor={color} stopOpacity="0.24" />
                                    <stop offset="100%" stopColor={color} stopOpacity="0.015" />
                                </linearGradient>
                            </defs>
                            {gridValues.map((value, step) => {
                                const y = 48 + step * 44;
                                return (
                                    <g key={step}>
                                        <line x1="72" x2="924" y1={y} y2={y} className={style.gridLine} />
                                        <text x="58" y={y + 4} textAnchor="end" className={style.axisLabel}>
                                            {value.toLocaleString("fr-BE", { maximumFractionDigits: 0 })}{step === 0 || step === 4 ? unit : ""}
                                        </text>
                                    </g>
                                );
                            })}
                            {[0, 1, 2, 3, 4].map((step) => {
                                const x = 72 + step * 213;
                                return <line key={step} x1={x} x2={x} y1="48" y2="224" className={style.verticalGridLine} />;
                            })}
                            <rect x="72" y="48" width="852" height="176" className={style.hoverTarget} />
                            <path d={areaPath} fill={`url(#${gradientId})`} />
                            <path d={linePath} className={style.chartLine} style={{ stroke: color }} />
                            {hoveredPoint && (
                                <>
                                    <line x1={hoveredPoint.x} x2={hoveredPoint.x} y1="48" y2="224" className={style.hoverGuide} style={{ stroke: color }} />
                                    <circle cx={hoveredPoint.x} cy={hoveredPoint.y} r="8" className={style.hoverPoint} style={{ stroke: color }} />
                                </>
                            )}
                            {coordinates.map((point, index) => (
                                <circle
                                    key={`${point.recordedAt}-${index}`}
                                    cx={point.x}
                                    cy={point.y}
                                    r={index === coordinates.length - 1 ? "5" : "2.5"}
                                    className={index === coordinates.length - 1 ? style.latestPoint : style.chartPoint}
                                    style={{ stroke: color }}
                                >
                                    <title>{`${point.value.toLocaleString("fr-BE", { maximumFractionDigits: 1 })} ${unit} · ${formatTime(point.recordedAt)}`}</title>
                                </circle>
                            ))}
                            {hoveredPoint && (
                                <g className={style.chartTooltip} transform={`translate(${tooltipX} ${tooltipY})`} pointerEvents="none">
                                    <rect width="140" height="46" rx="9" />
                                    <text x="70" y="19" textAnchor="middle" className={style.tooltipValue}>
                                        {hoveredPoint.value.toLocaleString("fr-BE", { maximumFractionDigits: 1 })} {unit}
                                    </text>
                                    <text x="70" y="35" textAnchor="middle" className={style.tooltipTime}>
                                        {formatTime(hoveredPoint.recordedAt)}
                                    </text>
                                </g>
                            )}
                            {latestPoint && (
                                <circle cx={latestPoint.x} cy={latestPoint.y} r="11" className={style.latestHalo} style={{ stroke: color }} />
                            )}
                        </svg>
                    </div>
                    <div className={style.timeAxis}>
                        <span>{formatTime(points[0].recordedAt)}</span>
                        <span>{points.length > 1 ? formatTime(points.at(-1)!.recordedAt) : "Dernière mesure"}</span>
                    </div>
                    <div className={style.chartFooter}>
                        <span className={style.chartLegend}>
                            <span style={{ backgroundColor: color }} />
                            {title}
                        </span>
                        <span className={style.chartFootnote}>
                            {points.length} mesure{points.length > 1 ? "s" : ""} · Survole le graphe pour le détail
                        </span>
                    </div>
                </>
            ) : (
                <div className={style.emptyChart}>
                    <span className={style.emptyChartIcon} aria-hidden="true">{type === "temperature" ? "°" : "%"}</span>
                    <strong>Aucune donnée pour cette période</strong>
                    <span>Les mesures s’afficheront ici dès leur réception.</span>
                </div>
            )}
        </article>
    );
}

function Historique() {
    const [entries, setEntries] = useState<HistoryEntry[]>([]);
    const [range, setRange] = useState<TimeRange>("24h");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;

        const fetchHistory = async () => {
            try {
                const response = await fetch(`${apiBaseUrl}/api/historique`, {
                    headers: { Accept: "application/json" },
                });
                if (!response.ok) throw new Error("Impossible de récupérer l’historique.");

                const payload: unknown = await response.json();
                if (
                    typeof payload !== "object" ||
                    payload === null ||
                    !("entries" in payload) ||
                    !Array.isArray(payload.entries) ||
                    !payload.entries.every(isHistoryEntry)
                ) {
                    throw new Error("Les données d’historique reçues sont invalides.");
                }

                if (active) {
                    setEntries(payload.entries.slice(-maxHistoryEntries));
                    setError(null);
                }
            } catch {
                if (active) setError("Impossible de charger l’historique. Vérifie la connexion au serveur.");
            } finally {
                if (active) setLoading(false);
            }
        };

        void fetchHistory();
        const intervalId = window.setInterval(() => void fetchHistory(), 5000);
        return () => {
            active = false;
            window.clearInterval(intervalId);
        };
    }, []);

    const filteredEntries = useMemo(() => {
        const rangeInMs: Partial<Record<TimeRange, number>> = {
            "1h": 60 * 60 * 1000,
            "24h": 24 * 60 * 60 * 1000,
            "7j": 7 * 24 * 60 * 60 * 1000,
        };
        const duration = rangeInMs[range];
        if (duration === undefined) return entries;

        const cutoff = Date.now() - duration;
        return entries.filter((entry) => new Date(entry.recordedAt).getTime() >= cutoff);
    }, [entries, range]);

    const windowEvents = filteredEntries.filter((entry) => entry.type === "fenetre");
    const rangeOptions: { value: TimeRange; label: string }[] = [
        { value: "1h", label: "1 heure" },
        { value: "24h", label: "24 heures" },
        { value: "7j", label: "7 jours" },
        { value: "tout", label: "Tout" },
    ];

    return (
        <div className={pageStyle.page}>
            <div className={pageStyle.shell}>
                <Header />

                <main id="main-content" tabIndex={-1}>
                    <section className={pageStyle.heading}>
                        <div>
                            <p className={pageStyle.eyebrow}>ZONE DE CULTURE / SUIVI</p>
                            <h1>Historique</h1>
                            <p className={pageStyle.subtitle}>Évolution des mesures et commandes de la serre.</p>
                        </div>
                        <span className={style.historyBadge}>
                            {loading ? "CHARGEMENT..." : `${filteredEntries.length} ÉVÉNEMENT${filteredEntries.length === 1 ? "" : "S"}`}
                        </span>
                    </section>

                    <section className={style.historyContent} aria-label="Historique de la serre">
                        <div className={style.toolbar}>
                            <div>
                                <p className={pageStyle.panelEyebrow}>PÉRIODE AFFICHÉE</p>
                                <div className={style.rangeOptions} role="group" aria-label="Choisir la période">
                                    {rangeOptions.map((option) => (
                                        <button
                                            className={`${style.rangeButton} ${range === option.value ? style.selectedRange : ""}`}
                                            key={option.value}
                                            type="button"
                                            aria-pressed={range === option.value}
                                            onClick={() => setRange(option.value)}
                                        >
                                            {option.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <p className={style.updateNote}>Actualisation automatique · 5 s</p>
                        </div>

                        {error && <p className={style.errorMessage} role="alert">{error}</p>}

                        <div className={style.chartGrid}>
                            <MeasurementChart
                                entries={filteredEntries}
                                type="temperature"
                                title="Température"
                                unit="°C"
                                color="#d47a43"
                                maxValue={50}
                            />
                            <MeasurementChart
                                entries={filteredEntries}
                                type="humidite"
                                title="Humidité"
                                unit="%"
                                color="#438d78"
                                maxValue={100}
                            />
                        </div>

                        <section className={style.eventsCard} aria-labelledby="window-events-title">
                            <div className={style.chartHeading}>
                                <div>
                                    <p className={pageStyle.panelEyebrow}>COMMANDES ENVOYÉES</p>
                                    <h2 id="window-events-title">Fenêtre</h2>
                                </div>
                                <span className={style.eventCount}>{windowEvents.length} commande{windowEvents.length === 1 ? "" : "s"}</span>
                            </div>
                            {windowEvents.length > 0 ? (
                                <ol className={style.eventList}>
                                    {windowEvents.slice().reverse().map((entry, index) => (
                                        <li className={style.eventItem} key={`${entry.recordedAt}-${index}`}>
                                            <span className={`${style.eventIcon} ${entry.value === "open" ? style.openIcon : style.closeIcon}`} aria-hidden="true">
                                                {entry.value === "open" ? "↗" : "↙"}
                                            </span>
                                            <span className={style.eventLabel}>Commande : {entry.value === "open" ? "ouverture" : "fermeture"}</span>
                                            <time dateTime={entry.recordedAt}>{formatTime(entry.recordedAt)}</time>
                                        </li>
                                    ))}
                                </ol>
                            ) : (
                                <p className={style.emptyEvents}>Aucune commande de fenêtre sur cette période.</p>
                            )}
                        </section>

                        <section className={style.noticeGrid} aria-label="Équipements sans données historiques">
                            <article className={style.noticeCard}>
                                <span className={style.noticeIcon} aria-hidden="true">↻</span>
                                <div>
                                    <h2>Pompe</h2>
                                    <p>La pompe n’est pas encore raccordée : aucune donnée historique n’est disponible.</p>
                                </div>
                            </article>
                            <article className={style.noticeCard}>
                                <span className={style.noticeIcon} aria-hidden="true">i</span>
                                <div>
                                    <h2>Conservation des données</h2>
                                    <p>Les 500 dernières mesures de chaque capteur sont lues en base. Les commandes de fenêtre restent en mémoire et sont effacées au redémarrage du serveur.</p>
                                </div>
                            </article>
                        </section>
                    </section>
                </main>

                <footer className={pageStyle.footer}>
                    <span>SERRE / HISTORIQUE</span>
                </footer>
            </div>
        </div>
    );
}

export default Historique;
