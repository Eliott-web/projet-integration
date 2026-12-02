import { Router } from "express";
import {
    getHumidity,
    getHistory,
    getNotifications,
    getTemperature,
    getWindowAutomation,
    getWindowCommand,
    getPumpCommand,
    getPumpAutomation,
    getLightCommand,
    getLightAutomation,
    removeAllWindowNotifications,
    removeWindowNotification,
    setWindowCommand,
    setPumpCommand,
    setPumpAutomationEnabled,
    setLightCommand,
    setLightAutomationEnabled,
    getPlantes,
    createPlante,
    deletePlante,
    setWindowAutomationEnabled,
    updateWindowAutomation,
    updatePumpAutomation,
    updateLightAutomation,
} from "../controller/integration.controller.js";

const router = Router();
const port = Number(process.env.PORT ?? 3000);

router.get("/", (_request, response) => {
    response.type("text").send(`http://localhost:${port}`);
});

router.get("/api/humidite", getHumidity);
router.get("/api/temperature", getTemperature);
router.get("/api/historique", getHistory);
router.get("/api/fenetre", getWindowCommand);
router.post("/api/fenetre", setWindowCommand);
router.get("/api/pompe", getPumpCommand);
router.post("/api/pompe", setPumpCommand);
router.get("/api/pompe/automatisation", getPumpAutomation);
router.patch("/api/pompe/automatisation", setPumpAutomationEnabled);
router.put("/api/pompe/automatisation", updatePumpAutomation);
router.get("/api/lumiere", getLightCommand);
router.post("/api/lumiere", setLightCommand);
router.get("/api/lumiere/automatisation", getLightAutomation);
router.patch("/api/lumiere/automatisation", setLightAutomationEnabled);
router.put("/api/lumiere/automatisation", updateLightAutomation);
router.get("/api/fenetre/automatisation", getWindowAutomation);
router.patch("/api/fenetre/automatisation", setWindowAutomationEnabled);
router.put("/api/fenetre/automatisation", updateWindowAutomation);
router.get("/api/notifications", getNotifications);
router.delete("/api/notifications", removeAllWindowNotifications);
router.delete("/api/notifications/:id", removeWindowNotification);
router.get("/api/plantes", getPlantes);
router.post("/api/plantes", createPlante);
router.delete("/api/plantes/:id", deletePlante);

export default router;
