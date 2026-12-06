import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { errorText } from "shared";
import { openAPIRouteHandler } from "hono-openapi";
import { swaggerUI } from "@hono/swagger-ui";

import { ApiError } from "./errors";
import authRoutes from "./routes/auth";
import usersRoutes from "./routes/users";
import templatesRoutes from "./routes/templates";
import spacesRoutes from "./routes/spaces";
import challengesRoutes from "./routes/challenges";
import challengeResultsRoutes from "./routes/challenge_results";
import participantsRoutes from "./routes/participants";
import { getPgErrorCode, PG_FOREIGN_KEY_VIOLATION, PG_UNIQUE_VIOLATION } from "./db/errors";

const app = new Hono();

const originList = process.env.CORS_ORIGIN ?? "http://localhost:5173";

const corsOrigins = originList.split(",").map((origin) => origin.trim());
app.use(cors({ origin: corsOrigins, allowHeaders: ["Content-Type", "Authorization"] }));

app.onError((err, c) => {
  if (err instanceof ApiError) {
    return c.json({ error: err.message, code: err.code, params: err.params }, err.status);
  }
  // Raised by Hono itself, e.g. for a body that is not JSON, so there is no code to give.
  if (err instanceof HTTPException) {
    return c.json({ error: err.message }, err.status);
  }

  const pgErrorCode = getPgErrorCode(err);
  if (pgErrorCode === PG_UNIQUE_VIOLATION) {
    return c.json({ error: errorText("already_exists"), code: "already_exists" }, 409);
  }
  if (pgErrorCode === PG_FOREIGN_KEY_VIOLATION) {
    return c.json({ error: errorText("referenced"), code: "referenced" }, 409);
  }

  console.error(err);
  return c.json({ error: errorText("internal"), code: "internal" }, 500);
});

const routes = app
  .route("/auth", authRoutes)
  .route("/users", usersRoutes)
  .route("/templates", templatesRoutes)
  .route("/spaces", spacesRoutes)
  .route("/challenges", challengesRoutes)
  .route("/challenge-results", challengeResultsRoutes)
  .route("/participants", participantsRoutes);

app.get(
  "/openapi",
  openAPIRouteHandler(app, {
    documentation: {
      info: {
        title: "Fizo API",
        version: "1.0.0",
      },
      servers: [{ url: process.env.VITE_BACKEND_URL ?? "http://localhost:3000", description: "Backend" }],
      components: {
        securitySchemes: {
          bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
        },
      },
    },
  })
);

app.get("/swagger", swaggerUI({ url: "/openapi" }));

export type ApiType = typeof routes;

export default app;
