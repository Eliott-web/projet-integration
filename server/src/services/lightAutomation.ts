import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { getLastLightCommand, isMqttConnected, sendLightCommand } from "./mqtt.js";

const settingsPath = resolve(__dirname, "../../data/light-automation.json");
const checkIntervalMs = 15_000;

export type LightAutomationSettings = {
  enabled: boolean;
  onAt: string;
  offAt: string;
};

const defaultSettings: LightAutomationSettings = {
  enabled: false,
  onAt: "08:00",
  offAt: "18:00",
};

let settings = { ...defaultSettings };
let interval: ReturnType<typeof setInterval> | null = null;
let checkInProgress = false;

function isTime(value: unknown): value is string {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isLightAutomationSettings(value: unknown): value is LightAutomationSettings {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.enabled === "boolean" &&
    isTime(candidate.onAt) &&
    isTime(candidate.offAt) &&
    candidate.onAt !== candidate.offAt
  );
}

export async function loadLightAutomationSettings(): Promise<void> {
  try {
    const savedSettings: unknown = JSON.parse(await readFile(settingsPath, "utf8"));
    if (!isLightAutomationSettings(savedSettings)) {
      throw new Error("Le fichier de configuration de l’éclairage est invalide.");
    }
    settings = savedSettings;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return;
    throw error;
  }
}

export function getLightAutomationSettings(): LightAutomationSettings {
  return { ...settings };
}

export async function saveLightAutomationSettings(value: unknown): Promise<LightAutomationSettings> {
  if (!isLightAutomationSettings(value)) {
    throw new TypeError("Les réglages horaires de l’éclairage sont invalides.");
  }

  await mkdir(dirname(settingsPath), { recursive: true });
  const temporaryPath = `${settingsPath}.${randomUUID()}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await rename(temporaryPath, settingsPath);
  settings = { ...value };
  return getLightAutomationSettings();
}

function isWithinTimeSlot(currentTime: string): boolean {
  if (settings.onAt < settings.offAt) {
    return currentTime >= settings.onAt && currentTime < settings.offAt;
  }
  return currentTime >= settings.onAt || currentTime < settings.offAt;
}

async function checkLightSchedule(): Promise<void> {
  if (!settings.enabled || checkInProgress || !isMqttConnected()) return;

  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const desiredState = isWithinTimeSlot(currentTime) ? "on" : "off";
  if (getLastLightCommand()?.state === desiredState) return;

  checkInProgress = true;
  try {
    await sendLightCommand(desiredState);
    console.log(`Automatisation éclairage : ${desiredState} à ${currentTime}.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Échec de la commande horaire de l’éclairage :", message);
  } finally {
    checkInProgress = false;
  }
}

export function startLightAutomation(): void {
  if (interval) return;

  void checkLightSchedule();
  interval = setInterval(() => void checkLightSchedule(), checkIntervalMs);
}

export function stopLightAutomation(): void {
  if (interval) clearInterval(interval);
  interval = null;
}
