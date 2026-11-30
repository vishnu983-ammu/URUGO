export async function sendPush(tokens: string[], title: string, body: string) {
  const key = process.env.FCM_SERVER_KEY;
  const ready = tokens.filter(Boolean);
  if (!key || ready.length === 0) return { pushed: 0, configured: Boolean(key) };
  let pushed = 0;
  for (const token of ready) {
    const res = await fetch("https://fcm.googleapis.com/fcm/send", {
      method: "POST",
      headers: { Authorization: `key=${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ to: token, notification: { title, body } }),
    }).catch(() => null);
    if (res?.ok) pushed += 1;
  }
  return { pushed, configured: true };
}
