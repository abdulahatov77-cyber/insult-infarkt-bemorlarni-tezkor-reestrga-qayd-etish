import { createHash } from 'node:crypto';
// Webhook maxfiy so'zi tokendan olinadi, alohida sozlama kerak emas.
export const webhookSir = token => createHash('sha256').update('tezkor-webhook:' + token).digest('hex');
