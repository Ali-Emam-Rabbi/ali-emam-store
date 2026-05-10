import { createClient } from 'https://cdn.jsdelivr.net/npm/@insforge/sdk@latest/+esm';

const INSFORGE_BASE_URL = 'https://rhm2zhn3.us-east.insforge.app';
// Public anon token (ok to embed in frontend)
const INSFORGE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc4MzE0ODB9.si2xri7jIwpTIlkI5eehecZitZOjTC10SZv9TdEfnwE';

const insforge = createClient({
  baseUrl: INSFORGE_BASE_URL,
  anonKey: INSFORGE_ANON_KEY
});

window.insforge = insforge;
window.insforgeReady = Promise.resolve(insforge);
window.INSFORGE_BASE_URL = INSFORGE_BASE_URL;
