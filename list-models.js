const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("Set GEMINI_API_KEY in your environment before running list-models.js");
  process.exit(1);
}
fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`)
  .then((res) => res.json())
  .then((data) => console.log((data.models || []).map((m) => m.name).join("\n")));
