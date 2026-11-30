export async function callSendAPI(senderPsid, responsePayload, pageAccessToken, label = "SEND") {
  if (responsePayload.message) {
    responsePayload.message.metadata = "BOT_REPLY";
  }

  const requestBody = {
    recipient: { id: senderPsid },
    ...responsePayload
  };

  const res = await fetch(`https://graph.facebook.com/v19.0/me/messages?access_token=${pageAccessToken}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody)
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`Meta Send API Error [${label}] to ${senderPsid}: ${res.status} - ${errText}`);
  }
}
