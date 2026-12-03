import request from "supertest";
import app from "../../server/src/app";

describe("routes HTTP", () => {
  test("répond sur la route racine", async () => {
    const response = await request(app).get("/");
    expect(response.status).toBe(200);
    expect(response.type).toMatch(/text/);
  });

  test("refuse une commande de fenêtre invalide", async () => {
    const response = await request(app)
      .post("/api/fenetre")
      .send({ command: "invalid" });

    expect(response.status).toBe(400);
    expect(response.body.error).toBeDefined();
  });

  test("retourne la dernière commande de fenêtre", async () => {
    const response = await request(app).get("/api/fenetre");
    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty("lastCommand");
    expect(response.body).toHaveProperty("brokerConnected");
  });
});
