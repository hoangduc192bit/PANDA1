import { createApp } from "./app.js";
import { assertRuntimeConfig, config } from "./config.js";

assertRuntimeConfig();

const app = createApp();

app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});

