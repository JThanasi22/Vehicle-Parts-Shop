import { generateKeyPairSync } from 'crypto';
import { writeFileSync, readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootEnv = resolve(__dirname, '../../.env');
const exampleEnv = resolve(__dirname, '../../.env.example');

function formatPemForEnv(pem: string): string {
  return pem.replace(/\n/g, '\\n');
}

function updateEnvFile(path: string, privateKey: string, publicKey: string): void {
  let content = existsSync(path) ? readFileSync(path, 'utf8') : readFileSync(exampleEnv, 'utf8');
  content = content.replace(
    /JWT_PRIVATE_KEY_PEM=.*/,
    `JWT_PRIVATE_KEY_PEM=${formatPemForEnv(privateKey)}`,
  );
  content = content.replace(
    /JWT_PUBLIC_KEY_PEM=.*/,
    `JWT_PUBLIC_KEY_PEM=${formatPemForEnv(publicKey)}`,
  );
  writeFileSync(path, content);
}

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

updateEnvFile(exampleEnv, privateKey, publicKey);
if (!existsSync(rootEnv)) {
  updateEnvFile(rootEnv, privateKey, publicKey);
}

console.log('JWT keys generated and written to .env.example');
