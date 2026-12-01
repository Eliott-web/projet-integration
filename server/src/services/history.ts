import type { SensorKind, SensorReading, WindowCommand } from "./mqtt.js";
import Humidite from "../tables/humidite.js";
import Temperature from "../tables/temperature.js";

export type HistoryEntry =
  | {
      type: "temperature" | "humidite";
      value: number;
      recordedAt: string;
    }
  | {
      type: "fenetre";
      value: WindowCommand["command"];
      recordedAt: string;
    };

const maxEntries = 500;
const windowEntries: HistoryEntry[] = [];

export async function persistSensorReading(
  kind: SensorKind,
  reading: SensorReading,
): Promise<void> {
  const dateMesure = new Date(reading.receivedAt);
  if (kind === "humidite") {
    await Humidite.create({ pourcentage: reading.value, dateMesure });
    return;
  }

  await Temperature.create({ degres: reading.value, dateMesure });
}

export function recordWindowHistory(command: WindowCommand): void {
  windowEntries.push({
    type: "fenetre",
    value: command.command,
    recordedAt: command.sentAt,
  });
  if (windowEntries.length > maxEntries) windowEntries.shift();
}

export async function getHistory(): Promise<HistoryEntry[]> {
  const [humidityReadings, temperatureReadings] = await Promise.all([
    Humidite.findAll({
      attributes: ["pourcentage", "dateMesure"],
      order: [["dateMesure", "DESC"]],
      limit: maxEntries,
    }),
    Temperature.findAll({
      attributes: ["degres", "dateMesure"],
      order: [["dateMesure", "DESC"]],
      limit: maxEntries,
    }),
  ]);

  const sensorEntries: HistoryEntry[] = [
    ...humidityReadings.map((reading) => ({
      type: "humidite" as const,
      value: reading.pourcentage,
      recordedAt: new Date(reading.dateMesure).toISOString(),
    })),
    ...temperatureReadings.map((reading) => ({
      type: "temperature" as const,
      value: reading.degres,
      recordedAt: new Date(reading.dateMesure).toISOString(),
    })),
  ];

  return [...sensorEntries, ...windowEntries]
    .sort((first, second) => first.recordedAt.localeCompare(second.recordedAt));
}
