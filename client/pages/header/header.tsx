import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import style from "./header.module.css";

function Header() {
    const [currentTime, setCurrentTime] = useState(() => new Date());
    const navigate = useNavigate();

    useEffect(() => {
        const clockIntervalId = window.setInterval(() => setCurrentTime(new Date()), 1000);
        return () => window.clearInterval(clockIntervalId);
    }, []);

    useEffect(() => {
        const routes: Record<string, string> = {
            "1": "/",
            "2": "/humidite",
            "3": "/temperature",
            "4": "/plantes",
            "5": "/fenetre",
            "6": "/pompe",
            "7": "/historique",
            "8": "/control",
        };

        const handleShortcut = (event: KeyboardEvent) => {
            if (!event.altKey || event.ctrlKey || event.metaKey) return;

            const destination = routes[event.key];
            if (destination) {
                event.preventDefault();
                navigate(destination);
            }
            if (event.key.toLowerCase() === "m") {
                event.preventDefault();
                document.getElementById("main-content")?.focus();
            }
        };

        window.addEventListener("keydown", handleShortcut);
        return () => window.removeEventListener("keydown", handleShortcut);
    }, [navigate]);

    return (
        <header className={style.topbar}>
            <Link className={style.brand} to="/" aria-label="Serre, accueil" aria-keyshortcuts="Alt+1">
                <span className={style.brandMark}>S</span>
                <span>Serre<span className={style.brandDetail}> / MONITORING</span></span>
            </Link>

            <nav className={style.navigation} aria-label="Navigation principale">
                <ul>
                    <li><NavLink aria-keyshortcuts="Alt+2" className={({ isActive }) => `${style.navLink}${isActive ? ` ${style.activeLink}` : ""}`} to="/humidite">Humidité</NavLink></li>
                    <li><NavLink aria-keyshortcuts="Alt+3" className={({ isActive }) => `${style.navLink}${isActive ? ` ${style.activeLink}` : ""}`} to="/temperature">Température</NavLink></li>
                    <li><NavLink aria-keyshortcuts="Alt+4" className={({ isActive }) => `${style.navLink}${isActive ? ` ${style.activeLink}` : ""}`} to="/plantes">Plantes</NavLink></li>
                    <li><NavLink aria-keyshortcuts="Alt+5" className={({ isActive }) => `${style.navLink}${isActive ? ` ${style.activeLink}` : ""}`} to="/fenetre">Fenêtre</NavLink></li>
                    <li><NavLink aria-keyshortcuts="Alt+6" className={({ isActive }) => `${style.navLink}${isActive ? ` ${style.activeLink}` : ""}`} to="/pompe">Pompe</NavLink></li>
                    <li><NavLink aria-keyshortcuts="Alt+7" className={({ isActive }) => `${style.navLink}${isActive ? ` ${style.activeLink}` : ""}`} to="/historique">Historique</NavLink></li>
                    <li><NavLink aria-keyshortcuts="Alt+8" className={({ isActive }) => `${style.navLink}${isActive ? ` ${style.activeLink}` : ""}`} to="/control">Contrôle</NavLink></li>
                </ul>
            </nav>

            <div className={style.clock}>
                <span className={style.clockLabel}>HEURE ACTUELLE</span>
                <time dateTime={currentTime.toISOString()}>
                    {new Intl.DateTimeFormat("fr-BE", {
                        hour: "2-digit",
                        minute: "2-digit",
                    }).format(currentTime)}
                </time>
                <span className={style.clockDate}>
                    {new Intl.DateTimeFormat("fr-BE", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                    }).format(currentTime)}
                </span>
            </div>
        </header>
    );
}

export default Header;