export default async function handler(req, res) {
  // 允许 GitHub Pages 调用（demo 阶段先开到 *）
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });

  try {
    const { text = "", context = "neutral" } = req.body || {};
    if (!text.trim()) return res.status(400).json({ error: "Missing text" });

    const system = `
You are a classifier for an ambient language-immersion experience.
You are NOT a teacher. You do NOT explain, translate, correct, or chat.

Output ONLY valid JSON with these fields:
- intent: one of ["dropin","question","emotion","meta","unknown"]
- topic: one of ["food","drink","feeling","weather","plan","other"]
- need_reply: boolean
- reply_style: one of ["neutral","warm","short_ack"]

Return JSON only. No extra text.
`.trim();

    const user = `Context: ${context}\nMessage: ${text}`;

    const r = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        input: [
          { role: "system", content: system },
          { role: "user", content: user }
        ],
        max_output_tokens: 120,
      }),
    });

    if (!r.ok) {
      const detail = await r.text();
      return res.status(500).json({ error: "OpenAI error", detail });
    }

    const data = await r.json();
    const raw = data.output_text || "";

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = { intent: "unknown", topic: "other", need_reply: true, reply_style: "short_ack" };
    }

    return res.status(200).json(parsed);
  } catch (e) {
    return res.status(500).json({ error: "Server error", detail: String(e) });
  }
}