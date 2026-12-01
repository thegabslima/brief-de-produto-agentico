import { config } from './config.js';
import { migrate } from './db/migrate.js';
import { seed } from './db/seed.js';
import { createApp } from './app.js';
import { startBackground } from './background.js';

await migrate();
await seed();
startBackground();
const app = createApp();
app.listen(config.port, () => {
  console.log(`catraca ouvindo na porta ${config.port} (gateway simulado, escala ${config.gatewayDelayScale})`);
});
