const TTL_SECONDS = 43200; // 12 hours

export async function isBotPaused(env, customerId) {
  try {
    return (await env.BOT_STATE.get(`paused_${customerId}`)) === 'true';
  } catch (err) {
    console.warn("KV Error (Ignored) on Pause Check:", err);
    return false;
  }
}

export async function pauseBot(env, customerId, clearHistory = false) {
  try {
    await env.BOT_STATE.put(`paused_${customerId}`, 'true', { expirationTtl: TTL_SECONDS });
    if (clearHistory) {
      await env.BOT_STATE.delete(`history_${customerId}`);
    }
  } catch (err) {
    console.warn("KV Error (Ignored) on Pause:", err);
  }
}

export async function getChatHistory(env, customerId) {
  try {
    const historyString = await env.BOT_STATE.get(`history_${customerId}`);
    return historyString ? JSON.parse(historyString) : [];
  } catch (err) {
    console.warn("KV Error (Ignored) on History Read:", err);
    return [];
  }
}

export async function saveChatHistory(env, customerId, chatHistory) {
  const trimmed = chatHistory.length > 10 ? chatHistory.slice(-10) : chatHistory;
  try {
    await env.BOT_STATE.put(`history_${customerId}`, JSON.stringify(trimmed), { expirationTtl: TTL_SECONDS });
  } catch (err) {
    console.warn("KV Error (Ignored) on History Save:", err);
  }
}
