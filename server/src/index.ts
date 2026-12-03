import "dotenv/config";
import app from "./app.js";
import {
  loadWindowAutomationSettings,
  startWindowAutomation,
  stopWindowAutomation,
} from "./services/windowAutomation.js";
import { startMqtt, stopMqtt } from "./services/mqtt.js";
import {
  loadPumpAutomationSettings,
  startPumpAutomation,
  stopPumpAutomation,
} from "./services/pumpAutomation.js";
import {
  loadLightAutomationSettings,
  startLightAutomation,
  stopLightAutomation,
} from "./services/lightAutomation.js";

const port = Number(process.env.PORT ?? 3000);

let server: ReturnType<typeof app.listen> | null = null;

function shutdown(): void {
  stopWindowAutomation();
  stopPumpAutomation();
  stopLightAutomation();
  stopMqtt();
  if (server) {
    server.close(() => process.exit(0));
  } else {
    process.exit(0);
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

async function startServer(): Promise<void> {
  await loadWindowAutomationSettings();
  await loadPumpAutomationSettings();
  await loadLightAutomationSettings();
  startMqtt();
  startWindowAutomation();
  startPumpAutomation();
  startLightAutomation();
  server = app.listen(port, () => {
    console.log(`Serveur HTTP démarré : http://localhost:${port}/`);
  });
}

void startServer().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error("Impossible de démarrer le serveur :", message);
  process.exitCode = 1;
});