import {
  getDesiredWindowCommand,
  isWindowAutomationSettings,
  type WindowAutomationSettings,
} from "../../server/src/services/windowAutomation";

const settings: WindowAutomationSettings = {
  enabled: true,
  temperatureLow: 15,
  temperatureHigh: 25,
  humidityLow: 35,
  humidityHigh: 70,
  openAt: "18:00",
  closeAt: "08:00",
};

describe("windowAutomation", () => {
  test("valide des réglages horaires corrects", () => {
    expect(isWindowAutomationSettings(settings)).toBe(true);
  });

  test("rejette des horaires invalides", () => {
    expect(isWindowAutomationSettings({ ...settings, openAt: "25:00" })).toBe(false);
  });

  test("ouvre au-dessus du seuil de température", () => {
    expect(getDesiredWindowCommand(26, 50, settings)).toBe("open");
  });

  test("ferme en-dessous du seuil de température", () => {
    expect(getDesiredWindowCommand(14, 50, settings)).toBe("close");
  });

  test("ouvre au-dessus du seuil d'humidité", () => {
    expect(getDesiredWindowCommand(20, 71, settings)).toBe("open");
  });

  test("ne décide pas dans la plage normale", () => {
    expect(getDesiredWindowCommand(20, 50, settings)).toBeNull();
  });
});
