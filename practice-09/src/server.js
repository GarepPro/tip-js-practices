import { createApp } from './app.js';

const allowCreate = process.argv.includes('--kr3');
const raw = process.argv.slice(2).find(arg => arg !== '--kr3') ?? process.env.API_PORT ?? '5505';
const port = Number(raw);
if (!/^\d+$/.test(raw) || !Number.isInteger(port) || port < 1024 || port > 65535) {
  console.error('Порт должен быть целым числом от 1024 до 65535.');
  process.exit(1);
}
const server = createApp({ allowCreate }).listen(port, '127.0.0.1', () => {
  console.log(`API ПР9: http://127.0.0.1:${port}/api`);
  console.log(allowCreate ? 'Режим КР3: GET и POST /api/tasks.' : 'Режим ПР9: операции чтения.');
});
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? `Порт ${port} занят.` : error.message);
  process.exitCode = 1;
});
