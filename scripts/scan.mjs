// Runs one autonomous pass against a running Skeptic server (default http://localhost:3000).
// Usage: npm run scan            (server must be running: npm run dev or npm start)
//        BASE_URL=https://your-app.vercel.app CRON_SECRET=... npm run scan
const base = process.env.BASE_URL || "http://localhost:3000";
const limit = process.env.LIMIT || "5";
const headers = process.env.CRON_SECRET ? { authorization: `Bearer ${process.env.CRON_SECRET}` } : {};
const res = await fetch(`${base}/api/cron?limit=${limit}`, { headers });
const body = await res.json();
for (const r of body.results ?? []) {
  if (r.error) console.log(`x ${r.mint}: ${r.error}`);
  else console.log(`${r.reused ? "=" : "+"} ${r.symbol ?? r.mint} score ${r.score} ${r.explorer}`);
}
if (!res.ok) console.log(body);
