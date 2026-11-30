import { buildAgentInstructions } from './instructions.js';

const FALLBACK_REPLY = "This is an automated reply, Please hold on and we will provide a response to your query po.";
const HYDROGEN_CUTOVER_UTC = Date.UTC(2027, 0, 1, 0, 0, 0); // 2027-01-01T00:00:00Z

function getActiveModel(env) {
  if (env.model) {
    return env.model;
  }
  return Date.now() >= HYDROGEN_CUTOVER_UTC
    ? "gemini-4-hydrogen"
    : "gemini-3.8-flash";
}

export async function getGeminiReply(chatHistory, env) {
  const modelName = getActiveModel(env);
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${env.GEMINI_API_KEY}`;

  const payload = {
    system_instruction: { parts: [{ text: buildAgentInstructions(env) }] },
    contents: chatHistory
  };

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      console.error(`Google API Error (${modelName}): ${response.status} - ${await response.text()}`);
      return FALLBACK_REPLY;
    }

    const data = await response.json();
    const rawText = data.candidates[0].content.parts[0].text;
    return rawText.replace(/[*[\]#_]/g, '');
  } catch (error) {
    console.error(`AI Error (${modelName}):`, error);
    return FALLBACK_REPLY;
  }
}
