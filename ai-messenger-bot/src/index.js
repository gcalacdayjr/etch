import { handleWebhookVerification, handleWebhookEvent } from './modules/webhook/handler.js';

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'GET') {
      return handleWebhookVerification(request, env);
    }

    if (request.method === 'POST') {
      return handleWebhookEvent(request, env);
    }

    return new Response('Method Not Allowed', { status: 405 });
  }
};
