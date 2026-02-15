const base = process.env.BASE_URL ?? 'http://localhost:3000';

async function send(body: string, from = '+15551230000') {
  const params = new URLSearchParams({ From: from, Body: body });
  const res = await fetch(`${base}/twilio/inbound`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params
  });
  console.log(`\n> ${body}`);
  console.log(await res.text());
}

await send('uber to airport');
await send('YES ABC123');
await send('CANCEL');
