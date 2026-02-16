import { networkInterfaces } from 'node:os';
import { spawn } from 'node:child_process';

function getLocalIp() {
  const nets = networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === 'IPv4' && !net.internal) {
        if (net.address.startsWith('192.168.') || net.address.startsWith('10.') || net.address.startsWith('172.')) {
          return net.address;
        }
      }
    }
  }
  return '127.0.0.1';
}

const localIp = getLocalIp();
const apiUrl = `http://${localIp}:4000`;
const webUrl = `http://${localIp}:3000`;

console.log(`LAN mode starting...`);
console.log(`Web: ${webUrl}`);
console.log(`API: ${apiUrl}`);

const serverProc = spawn('npm', ['run', 'dev', '-w', 'server'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    HOST: '0.0.0.0',
    PORT: '4000'
  },
  shell: true
});

const webProc = spawn('npm', ['run', 'dev', '-w', 'web'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    HOST: '0.0.0.0',
    PORT: '3000',
    NEXT_PUBLIC_API_BASE_URL: apiUrl
  },
  shell: true
});

function shutdown() {
  serverProc.kill('SIGINT');
  webProc.kill('SIGINT');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
