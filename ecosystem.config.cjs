// FIZO_ENV=prod|sta (set by deploy.sh) picks the pm2 app name; ports come from each .env
const { existsSync } = require("fs");
const bun = `${process.env.HOME}/.bun/bin/bun`;

const env = process.env.FIZO_ENV === "sta" ? "sta" : "prod";

module.exports = {
  apps: [
    {
      name: env === "sta" ? "fizo-api-sta" : "fizo-api",
      script: existsSync(bun) ? bun : "bun",
      args: "--env-file=.env server.js",
      interpreter: "none",
      env: { NODE_ENV: "production" },
      max_memory_restart: "300M",
    },
  ],
};
