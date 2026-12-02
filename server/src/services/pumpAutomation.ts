import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { isMqttConnected, sendPumpCommand } from "./mqtt.js";

const settingsPath = resolve(__dirname, "../../data/pump-automation.json");
const scheduleStatePath = resolve(__dirname, "../../data/pump-automation-state.json");
const checkIntervalMs = 15_000;
const maxDurationSeconds = 24 * 60 * 60;
const maxIntervalDays = 365;
const maxDailyTimes = 8;

export type PumpAutomationSettings = {
  enabled: boolean;
  durationSeconds: number;
  intervalDays: number;
  timesOfDay: string[];
};

const defaultSettings: PumpAutomationSettings = {
  enabled: false,
  durationSeconds: 30,
  intervalDays: 1,
  timesOfDay: ["08:00"],
};

type LegacyPumpAutomationSettings = {
  enabled: boolean;
  durationMinutes: number;
  intervalMinutes: number;
};

let settings = { ...defaultSettings };
let lastRunDates: Record<string, string> = {};
let interval: ReturnType<typeof setInterval> | null = null;
let checkInProgress = false;

function isTime(value: unknown): value is string {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toISOString().slice(0, 10) === value;
}

export function isPumpAutomationSettings(value: unknown): value is PumpAutomationSettings {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.enabled === "boolean" &&
    typeof candidate.durationSeconds === "number" &&
    Number.isInteger(candidate.durationSeconds) &&
    candidate.durationSeconds >= 1 &&
    candidate.durationSeconds <= maxDurationSeconds &&
    typeof candidate.intervalDays === "number" &&
    Number.isInteger(candidate.intervalDays) &&
    candidate.intervalDays >= 1 &&
    candidate.intervalDays <= maxIntervalDays &&
    Array.isArray(candidate.timesOfDay) &&
    candidate.timesOfDay.length >= 1 &&
    candidate.timesOfDay.length <= maxDailyTimes &&
    candidate.timesOfDay.every(isTime) &&
    new Set(candidate.timesOfDay).size === candidate.timesOfDay.length
  );
}

function isLegacyPumpAutomationSettings(value: unknown): value is LegacyPumpAutomationSettings {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.enabled === "boolean" &&
    typeof candidate.durationMinutes === "number" &&
    Number.isInteger(candidate.durationMinutes) &&
    candidate.durationMinutes >= 1 &&
    candidate.durationMinutes <= 1440 &&
    typeof candidate.intervalMinutes === "number" &&
    Number.isInteger(candidate.intervalMinutes) &&
    candidate.intervalMinutes > candidate.durationMinutes &&
    candidate.intervalMinutes <= 10080
  );
}

function isScheduleState(value: unknown): value is Record<string, string> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  return Object.entries(value).every(([time, date]) => isTime(time) && isDateKey(date));
}

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

async function writeJsonAtomically(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporaryPath = `${path}.${randomUUID()}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await rename(temporaryPath, path);
}

export async function loadPumpAutomationSettings(): Promise<void> {
  try {
    const savedSettings: unknown = JSON.parse(await readFile(settingsPath, "utf8"));
    if (isPumpAutomationSettings(savedSettings)) {
      settings = { ...savedSettings, timesOfDay: [...savedSettings.timesOfDay] };
    } else if (isLegacyPumpAutomationSettings(savedSettings)) {
      settings = {
        enabled: false,
        durationSeconds: savedSettings.durationMinutes * 60,
        intervalDays: 1,
        timesOfDay: ["08:00"],
      };
      await writeJsonAtomically(settingsPath, settings);
    } else {
      throw new Error("Le fichier de configuration de l’arrosage automatique est invalide.");
    }
  } catch (error) {
    if (!isMissingFile(error)) throw error;
  }

  try {
    const savedState: unknown = JSON.parse(await readFile(scheduleStatePath, "utf8"));
    if (!isScheduleState(savedState)) {
      throw new Error("L’historique de planification de l’arrosage est invalide.");
    }
    lastRunDates = savedState;
  } catch (error) {
    if (!isMissingFile(error)) throw error;
  }
}

export function getPumpAutomationSettings(): PumpAutomationSettings {
  return { ...settings, timesOfDay: [...settings.timesOfDay] };
}

export async function savePumpAutomationSettings(value: unknown): Promise<PumpAutomationSettings> {
  if (!isPumpAutomationSettings(value)) {
    throw new TypeError("Les réglages de l’arrosage automatique sont invalides.");
  }

  const updatedSettings = { ...value, timesOfDay: [...value.timesOfDay] };
  await writeJsonAtomically(settingsPath, updatedSettings);
  settings = updatedSettings;
  return getPumpAutomationSettings();
}

function getLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getDayNumber(dateKey: string): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
}

async function checkScheduledWatering(): Promise<void> {
  if (!settings.enabled || checkInProgress) return;

  const now = new Date();
  const today = getLocalDateKey(now);
  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const scheduledTime = settings.timesOfDay.find((time) => {
    if (time !== currentTime) return false;
    const lastRunDate = lastRunDates[time];
    return !lastRunDate || getDayNumber(today) - getDayNumber(lastRunDate) >= settings.intervalDays;
  });
  if (!scheduledTime) return;

  checkInProgress = true;
  try {
    if (!isMqttConnected()) {
      throw new Error("Le backend n'est pas connecté au broker MQTT.");
    }

    await sendPumpCommand("on", settings.durationSeconds);
    lastRunDates = { ...lastRunDates, [scheduledTime]: today };
    try {
      await writeJsonAtomically(scheduleStatePath, lastRunDates);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("Impossible d’enregistrer la dernière exécution de l’arrosage :", message);
    }
    console.log(`Arrosage automatique démarré à ${scheduledTime} pour ${settings.durationSeconds} seconde(s).`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Échec du cycle d’arrosage automatique :", message);
  } finally {
    checkInProgress = false;
  }
}

export function startPumpAutomation(): void {
  if (interval) return;

  void checkScheduledWatering();
  interval = setInterval(() => void checkScheduledWatering(), checkIntervalMs);
}

export function stopPumpAutomation(): void {
  if (interval) clearInterval(interval);
  interval = null;
}
