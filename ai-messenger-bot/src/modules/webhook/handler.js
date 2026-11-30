import { callSendAPI } from '../messenger/client.js';
import { getGeminiReply } from '../ai/gemini.js';
import { isBotPaused, pauseBot, getChatHistory, saveChatHistory } from '../state/kvStore.js';

export function handleWebhookVerification(request, env) {
  const url = new URL(request.url);
  const mode = url.searchParams.get('hub.mode');
  const token = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === env.VERIFY_TOKEN) {
    return new Response(challenge, { status: 200 });
  }
  return new Response('Forbidden', { status: 403 });
}

export async function handleWebhookEvent(request, env) {
  try {
    const body = await request.json();

    if (body.object !== 'page') {
      return new Response('Not Found', { status: 404 });
    }

    for (const entry of body.entry) {
      const webhookEvent = entry.messaging[0];
      if (!webhookEvent?.message) continue;

      const isEcho = webhookEvent.message.is_echo;
      const customerId = isEcho ? webhookEvent.recipient.id : webhookEvent.sender.id;

      // SCENARIO A: Echo (Bot or Owner replied manually)
      if (isEcho) {
        if (webhookEvent.message.metadata === "BOT_REPLY") continue;
        await pauseBot(env, customerId, true);
        continue;
      }

      // SCENARIO B: Incoming Customer Message
      if (webhookEvent.message.text) {
        const userText = webhookEvent.message.text;
        console.log(`Incoming PSID: ${customerId} | OWNER_PSID: ${env.OWNER_PSID || "NOT SET"}`);

        // 1. Owner Notification
        if (env.OWNER_PSID && customerId !== env.OWNER_PSID) {
          try {
            await callSendAPI(
              env.OWNER_PSID,
              { message: { text: `🔔 ETCH Alert: New message from a customer!\n\n"${userText}"` } },
              env.PAGE_ACCESS_TOKEN,
              "OWNER_ALERT"
            );
          } catch (err) {
            console.error("Failed to notify owner:", err);
          }
        } else {
          console.log("Owner alert skipped (OWNER_PSID missing or matches sender).");
        }

        // 2. Pause Check
        if (await isBotPaused(env, customerId)) continue;

        // 3. Human Handover Request
        const lowerText = userText.toLowerCase();
        if (lowerText.includes("human") || lowerText.includes("agent") || lowerText.includes("real person")) {
          await pauseBot(env, customerId, false);
          await callSendAPI(
            customerId,
            { message: { text: "I've paused my automated system. A human staff member will take over this chat shortly to assist you po!" } },
            env.PAGE_ACCESS_TOKEN,
            "HUMAN_HANDOVER"
          );

          if (env.OWNER_PSID) {
            await callSendAPI(
              env.OWNER_PSID,
              { message: { text: "⚠️ URGENT: A customer is asking for a human agent!" } },
              env.PAGE_ACCESS_TOKEN,
              "OWNER_URGENT_ALERT"
            );
          }
          continue;
        }

        // 4. Conversational Memory + AI Reply
        const chatHistory = await getChatHistory(env, customerId);
        chatHistory.push({ role: "user", parts: [{ text: userText }] });

        await callSendAPI(customerId, { sender_action: "typing_on" }, env.PAGE_ACCESS_TOKEN, "TYPING_ON");

        const aiReply = await getGeminiReply(chatHistory, env);
        chatHistory.push({ role: "model", parts: [{ text: aiReply }] });

        await saveChatHistory(env, customerId, chatHistory);
        await callSendAPI(customerId, { message: { text: aiReply } }, env.PAGE_ACCESS_TOKEN, "CUSTOMER_REPLY");
      }
    }

    return new Response('EVENT_RECEIVED', { status: 200 });
  } catch (error) {
    console.error("General Webhook Error:", error);
    return new Response('Internal Server Error', { status: 500 });
  }
}
