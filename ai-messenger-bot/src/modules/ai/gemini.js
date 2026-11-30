import { buildAgentInstructions } from './instructions.js';

const FALLBACK_REPLY = "This is an automated reply, Please hold on and we will provide a response to your query po.";

export async function getGeminiReply(chatHistory, env) {
  const modelName = env.model || "gemini-3.5-flash-lite";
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
      console.error(`Google API Error: ${response.status} - ${await response.text()}`);
      return FALLBACK_REPLY;
    }

    const data = await response.json();
    const rawText = data.candidates[0].content.parts[0].text;
    return rawText.replace(/[*[\]#_]/g, '');
  } catch (error) {
    console.error("AI Error:", error);
    return FALLBACK_REPLY;
  }
}