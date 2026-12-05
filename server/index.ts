import { DEFAULT_PORT } from '../shared/protocol';
import { createTradingServer } from './trading-server';

const port = Number(process.env.PORT ?? DEFAULT_PORT);
const host = process.env.HOST ?? '0.0.0.0';
const server = createTradingServer();
void server.listen(port, host).then(actual => {
  console.log(`Market Lab feed at ws://${host}:${actual}/ws`);
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
  return server.close();
});

process.once('SIGINT', () => void server.close());
process.once('SIGTERM', () => void server.close());
