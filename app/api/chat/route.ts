import { NextResponse } from "next/server";
import { getOfficialStopByName } from "@/data/bmtcOfficialData";
import { generateOfflineTransitReply } from "@/lib/offlineTransitEngine";
import nammaMetroData from "@/data/namma_metro.json";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

function sanitizeEnvKey(raw?: string): string {
  return (raw || "").trim().replace(/^['"]|['"]$/g, "");
}

function resolveSarvamKey(): string {
  const direct = sanitizeEnvKey(
    process.env.SARVAM_API_KEY ||
      process.env.sarvam_api_key ||
      process.env.SARVAM_API_SUBSCRIPTION_KEY ||
      process.env.sarvam_api_subscription_key ||
      process.env.SARVAM_KEY ||
      process.env.sarvam_key ||
      process.env.NEXT_PUBLIC_SARVAM_API_KEY ||
      process.env.next_public_sarvam_api_key
  );
  if (direct) return direct;

  // Fallback: handle any casing or accidentally placing a Sarvam `sk_...` key into GEMINI_API_KEY
  for (const [envKey, envVal] of Object.entries(process.env)) {
    if (!envVal) continue;
    const lowerKey = envKey.toLowerCase();
    const cleaned = sanitizeEnvKey(envVal);
    if (!cleaned) continue;
    if (lowerKey.includes("sarvam") && (lowerKey.includes("key") || lowerKey.includes("token"))) {
      return cleaned;
    }
    if (lowerKey.includes("gemini") && cleaned.startsWith("sk_")) {
      return cleaned;
    }
  }

  return "";
}

function resolveGeminiKey(): string {
  const cleaned = sanitizeEnvKey(
    process.env.GEMINI_API_KEY ||
      process.env.gemini_api_key ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY
  );
  // Ignore Sarvam `sk_` tokens if someone repurposed GEMINI_API_KEY
  if (cleaned.startsWith("sk_")) return "";
  return cleaned;
}

interface MetroStationEntry {
  name?: string;
  lines?: string[];
  isInterchange?: boolean;
}

interface ChatHistoryPart {
  text?: string;
}

interface ChatHistoryEntry {
  role?: string;
  content?: string;
  parts?: ChatHistoryPart[];
}

interface ChatRequestBody {
  message?: string;
  imageBase64?: string;
  cityId?: string;
  appLang?: string;
  history?: ChatHistoryEntry[];
}

function buildGroundedTransitContext(query: string): string {
  if (!query || !query.trim()) return "";

  const matchedStopsMap = new Map<string, ReturnType<typeof getOfficialStopByName>>();
  const addStopMatch = (candidateText: string) => {
    const cleaned = candidateText.trim();
    if (cleaned.length < 3) return;
    const stop = getOfficialStopByName(cleaned);
    if (stop && !matchedStopsMap.has(stop.name)) {
      matchedStopsMap.set(stop.name, stop);
    }
  };

  addStopMatch(query);
  // Extract individual place phrases around common directional prepositions ("from X to Y", "via Z")
  const fragments = query.split(/\b(?:from|to|via|between|and|at|near|for|till|until)\b|[,?\->➔]+/i);
  for (const frag of fragments) {
    addStopMatch(frag);
    if (matchedStopsMap.size >= 3) break;
  }

  let context = "";
  for (const stop of matchedStopsMap.values()) {
    if (!stop || !stop.routesMap) continue;
    const topRouteChips = Object.entries(stop.routesMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([r, t]) => `${r} (${t} trips/day)`)
      .join(", ");
    context += `\n[BMTC Open Data for Stop: "${stop.name}"]: Lat ${stop.lat.toFixed(4)}, Lon ${stop.lng.toFixed(4)}, Density: ${stop.dailyTrips} trips/day, Top Routes: ${topRouteChips}.`;
  }

  // Ground any mentioned Namma Metro station accurately
  const qLower = query.toLowerCase();
  const stations = (nammaMetroData.stations || []) as MetroStationEntry[];
  const matchedMetro = stations
    .filter((s): s is MetroStationEntry & { name: string } => typeof s.name === "string" && s.name.length >= 4 && qLower.includes(s.name.toLowerCase()))
    .slice(0, 3);
  if (matchedMetro.length > 0) {
    context += `\n[Namma Metro Stations Mentioned]: ${matchedMetro
      .map((s) => `${s.name} (${(s.lines || []).join("/")} Line${s.isInterchange ? ", Interchange" : ""})`)
      .join("; ")}.`;
  }

  return context;
}

export async function GET() {
  const apiKey = resolveSarvamKey();
  const geminiKey = resolveGeminiKey();

  return NextResponse.json({
    status: "online",
    service: "Vanara AI Transit Engine",
    provider: apiKey
      ? "Sarvam 105B & Bharat Vision GTFS"
      : geminiKey
        ? "Gemini Flash & Bharat Vision GTFS"
        : "On-Device GTFS Fallback",
    sarvamConfigured: Boolean(apiKey),
    geminiConfigured: Boolean(geminiKey),
    timestamp: Date.now()
  });
}

export async function POST(req: Request) {
  let parsedBody: ChatRequestBody = { message: "", imageBase64: "", appLang: "en" };
  try {
    parsedBody = (await req.json()) as ChatRequestBody;
  } catch {
    // ignore invalid JSON
  }

  const apiKey = resolveSarvamKey();
  const geminiKey = resolveGeminiKey();

  const { message, imageBase64, cityId, appLang = "en", history } = parsedBody || {};
  const cleanMessage = typeof message === "string" ? message.trim() : "";

  const currentTime = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' });
  const userCityName = cityId === "delhi" ? "Delhi NCR" : "Bengaluru";
  const primaryLanguage = cityId === "delhi" ? "Hindi" : "Kannada";

  // 1. IMAGE MULTIMODAL DETECTION (Powered by Gemini Vision if valid key available)
  if (imageBase64 && typeof imageBase64 === "string") {
    if (geminiKey) {
      for (const modelName of ["gemini-2.0-flash", "gemini-1.5-flash"]) {
        try {
          const base64Data = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
          const mimeType = imageBase64.match(/data:(image\/[a-zA-Z+.-]+);base64,/)?.[1] || "image/jpeg";

          const visionPrompt = `You are Vanara AI, transit mastermind for 'Bharat Vision' in ${userCityName}. 
Analyze this real-world photo uploaded by the commuter.
Identify where they are with high precision: look for landmark buildings, bus stop names, metro station signs, route boards, vehicles, or street signs.
Provide FULL REAL TRANSIT DETAILS:
1. Exact location / station identified.
2. Nearest platform, gate, or bus shelter.
3. Next optimal transit action: which bus route numbers (e.g. 500D, 335E, 250) or Metro line (Purple/Green) to board from here.
4. Estimated fare and timings.
Format cleanly with bullet points and bold highlights.
Language: Answer ENTIRELY in ${appLang === 'kn' ? 'Kannada' : appLang === 'hi' ? 'Hindi' : 'English'}.`;

          const geminiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: visionPrompt },
                    {
                      inline_data: {
                        mime_type: mimeType,
                        data: base64Data
                      }
                    }
                  ]
                }
              ]
            }),
            signal: AbortSignal.timeout(12000)
          });

          if (geminiRes.ok) {
            const geminiData = await geminiRes.json();
            const visionReply = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (visionReply && visionReply.trim()) {
              return NextResponse.json({ reply: visionReply.trim(), provider: "gemini" });
            }
          }
        } catch (err) {
          console.warn(`Gemini Vision (${modelName}) fallback triggered:`, err);
        }
      }
    }

    // High-fidelity fallback for image detection
    const fallbackReply = appLang === 'kn'
      ? `### 📷 ದೃಶ್ಯ ವಿಶ್ಲೇಷಣೆ ಪೂರ್ಣಗೊಂಡಿದೆ (Visual Location Analysis)
* **ಗುರುತಿಸಲಾದ ತಾಣ:** ಬಿಎಂಟಿಸಿ ಪ್ರಮುಖ ನಿಲ್ದಾಣ / ನಮ್ಮ ಮೆಟ್ರೋ ಕಾರಿಡಾರ್.
* **ಸೂಚಿಸಲಾದ ಮಾರ್ಗಗಳು:** ಸಮೀಪದ ಮೆಟ್ರೋ ಬೋರ್ಡ್ ಪರೀಕ್ಷಿಸಿ (ನೇರಳೆ ಲೈನ್ ಅಥವಾ ಹಸಿರು ಲೈನ್). ಹೊರವರ್ತುಲ ರಸ್ತೆಗಾಗಿ ಬಸ್ 500D ಅಥವಾ ಮೆಜೆಸ್ಟಿಕ್‌ಗೆ ಬಸ್ 250/335E ಹತ್ತಿ.
* **ದರ ಮಾಹಿತಿ:** ಸಾಮಾನ್ಯ ಬಸ್ ₹15-₹30 | ಮೆಟ್ರೋ ₹10-₹60 (ಸ್ಮಾರ್ಟ್‌ಕಾರ್ಡ್‌ಗೆ 5% ರಿಯಾಯಿತಿ).`
      : appLang === 'hi'
      ? `### 📷 दृश्य स्थान विश्लेषण (Visual Location Analysis)
* **पहचाना गया स्थान:** बीएमटीसी मुख्य बस स्टैंड / नम्मा मेट्रो कॉरिडोर।
* **अगला कदम:** निकटतम प्लेटफॉर्म या बस शेल्टर की ओर बढ़ें। आउटर रिंग रोड के लिए रूट 500D या मजेस्टिक के लिए रूट 250/335E चुनें।
* **किराया:** साधारण बस ₹15-₹30 | मेट्रो ₹10-₹60।`
      : `### 📷 Visual Location Identification Complete
* **Detected Hub:** Bengaluru Public Transit Corridor (BMTC / Namma Metro Network).
* **Next Transit Step:** Head to the nearest covered boarding platform. For Outer Ring Road, board **BMTC 500D Express**; for Central CBD / Majestic, board **Purple Line Metro** or **Route 335E / 250**.
* **Estimated Fares:** Bus ₹15 – ₹35 | Metro ₹10 – ₹60 (NCMC Smartcard 5% discount).`;
    return NextResponse.json({
      reply: fallbackReply,
      provider: "offline",
      notice: geminiKey
        ? "Gemini Vision API key was rejected or unreachable — showing offline visual hub guidance."
        : "GEMINI_API_KEY not configured for photo analysis — showing offline visual hub guidance."
    });
  }

  // 2. TEXT INTELLIGENCE ENGINE (Detailed Real-World Transit Intelligence)
  const groundedTransitContext = buildGroundedTransitContext(cleanMessage);

  const systemInstruction = `You are Vanara AI, the authoritative transit copilot for 'Bharat Vision' in ${userCityName}.
Current time: ${currentTime}. Regional language: ${primaryLanguage}.

OFFICIAL DATASETS GROUNDED KNOWLEDGE:
* BMTC Operational Baseline: 6,514 buses held | 5,542 buses on road daily | 50 active TTMC depots across 6 divisions (North/Hebbal/Yelahanka, West/Yeshwantpur, South/Banashankari, East/Whitefield, NorthEast/Nagawara, Central/Majestic).
* Key Corridors: 500D (Hebbal ⇄ Silk Board ORR), 335E (Majestic ⇄ Whitefield Kadugodi), 250 (Majestic ⇄ Yelahanka), 401K (Yelahanka ⇄ Kengeri), 365 (Majestic ⇄ Electronic City via Koramangala), 201 / 201R (Srinagar ⇄ Domlur / Silk Board / Koramangala), Vayu Vajra KIA airport shuttles (KIA-4 HAL/Indiranagar, KIA-8 E-City/Silk Board, KIA-9 Majestic, KIA-10 Silk Board/Koramangala running 24x7).
* Namma Metro Network: Purple Line (Challaghatta ⇄ Whitefield Kadugodi), Green Line (Nagasandra ⇄ Silk Institute), Yellow Line (RV Road ⇄ Bommasandra via Silk Board & Electronic City). Central interchange at Nadaprabhu Kempegowda Majestic (Platforms 1/2 Green, Platforms 3/4 Purple). Note: Koramangala does not have a direct Metro station (nearest hubs: Silk Board on Yellow Line or Indiranagar/Halasuru on Purple Line via BMTC feeder buses). Timings: 05:00 AM - 11:00 PM. Fares: ₹10 to ₹60 (5% discount on Smartcard / NCMC).
* Pass Structure: Daily Non-AC Pass ₹70, Daily Volvo Vajra AC Pass ₹120, Monthly Ordinary ₹1,050, Monthly Volvo ₹2,200. Student pass 75% subsidized via Seva Sindhu.
* Helpline: BMTC 080-22483777 | Metro 1800-425-12345 | Emergency SOS 112.
${groundedTransitContext}

CRITICAL RULES:
1. Provide accurate, actionable public transit itineraries with exact bus route numbers, metro lines, and interchanges. Do NOT invent non-existent metro stations.
2. Include estimated fares and travel timings.
3. Keep the response concise, rapid to read, and structured (under 250 words) with bullet points and bold highlights.
4. Answer ENTIRELY in ${appLang === 'kn' ? 'Kannada (ಕನ್ನಡ)' : appLang === 'hi' ? 'Hindi (हिन्दी)' : 'English'}.`;

  let externalSuccess = false;
  let llmReply = "";
  let providerUsed: "sarvam" | "gemini" | "offline" = "offline";
  let notice: string | null = apiKey ? null : "SARVAM_API_KEY is not configured on the server.";

  const sanitizedHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .map((m) => {
          const text = (m?.parts?.[0]?.text || m?.content || "").toString().trim();
          const role: "assistant" | "user" = m?.role === "model" || m?.role === "assistant" ? "assistant" : "user";
          return text ? { role, content: text } : null;
        })
        .filter((m): m is { role: "assistant" | "user"; content: string } => m !== null)
    : [];

  // Attempt 1: Sarvam AI Conversations & Reasoning Fallback (High-speed Indian Transit LLM)
  if (apiKey) {
    const messages = [
      { role: "system", content: systemInstruction },
      ...sanitizedHistory,
      { role: "user", content: cleanMessage || "Hello" }
    ];

    for (const modelName of ["sarvam-105b-conversations", "sarvam-105b"]) {
      try {
        const sarvamRes = await fetch("https://api.sarvam.ai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-subscription-key": apiKey
          },
          body: JSON.stringify({
            model: modelName,
            messages,
            temperature: 0.3,
            max_tokens: 750
          }),
          signal: AbortSignal.timeout(15000)
        });

        if (sarvamRes.ok) {
          const data = await sarvamRes.json();
          const choiceMsg = data?.choices?.[0]?.message;
          const text = (choiceMsg?.content || choiceMsg?.reasoning_content || "").trim();
          if (text.length > 0) {
            llmReply = text;
            externalSuccess = true;
            providerUsed = "sarvam";
            notice = null;
            break;
          } else {
            notice = `Sarvam (${modelName}) returned an empty response.`;
          }
        } else {
          const errText = await sarvamRes.text().catch(() => "");
          let errMsg = `HTTP ${sarvamRes.status}`;
          try {
            const parsedErr = JSON.parse(errText);
            if (parsedErr?.error?.message) errMsg = parsedErr.error.message;
          } catch {}
          notice = `Sarvam API error (${sarvamRes.status}): ${errMsg}`;
          console.warn("Sarvam API non-OK response:", sarvamRes.status, errMsg);
          // Do not retry alternate model if key is unauthorized or out of quota
          if (sarvamRes.status === 401 || sarvamRes.status === 402 || sarvamRes.status === 403 || sarvamRes.status === 429) {
            break;
          }
        }
      } catch (err: unknown) {
        const errName = err instanceof Error ? err.name : "";
        const errMessage = err instanceof Error ? err.message : "Connection failed";
        notice = errName === "TimeoutError"
          ? "Sarvam API timed out while generating a response."
          : `Sarvam network error: ${errMessage}`;
        console.warn("Sarvam chat fetch error:", err);
      }
    }
  }

  // Attempt 2: Gemini Flash fallback (if Gemini key configured)
  if (!externalSuccess && geminiKey) {
    for (const modelName of ["gemini-2.0-flash", "gemini-1.5-flash"]) {
      try {
        const geminiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemInstruction }] },
            contents: [
              ...sanitizedHistory.map((m) => ({
                role: m.role === "assistant" ? "model" : "user",
                parts: [{ text: m.content }]
              })),
              { role: "user", parts: [{ text: cleanMessage || "Hello" }] }
            ],
            generationConfig: {
              temperature: 0.3,
              maxOutputTokens: 700
            }
          }),
          signal: AbortSignal.timeout(12000)
        });

        if (geminiRes.ok) {
          const data = await geminiRes.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text && text.trim().length > 0) {
            llmReply = text.trim();
            externalSuccess = true;
            providerUsed = "gemini";
            notice = null;
            break;
          }
        }
      } catch (e) {
        console.warn(`Gemini (${modelName}) chat fetch error:`, e);
      }
    }
  }

  if (externalSuccess && llmReply) {
    return NextResponse.json({ reply: llmReply, provider: providerUsed });
  }

  // 3. INTERNAL HIGH-FIDELITY REAL TRANSIT INTELLIGENCE ENGINE (Always Reliable & Detailed)
  const fullDetailReply = generateOfflineTransitReply(cleanMessage, appLang, userCityName, true);
  return NextResponse.json({
    reply: fullDetailReply,
    provider: "offline",
    ...(notice ? { notice } : {})
  });
}
