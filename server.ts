import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

function createGeminiClient() {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
    return {
      status: 403,
      message: "Немає доступу до Gemini API. Перевірте ключ API у панелі Settings > Secrets.",
    };
  }
  if (lower.includes("resource_exhausted") || lower.includes("429") || lower.includes("quota")) {
    return {
      status: 429,
      message: "Перевищено ліміт запитів Gemini API (429). Спробуйте трохи пізніше або перевірте тариф ключа.",
    };
  }
  if (lower.includes("not_found") || lower.includes("404")) {
    return {
      status: 404,
      message: "Обрана модель недоступна для цього запиту (404).",
    };
  }
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: "Ключ GEMINI_API_KEY не налаштований на сервері. Додайте його в Settings > Secrets.",
    };
  }
  return {
    status: 502,
    message: `Помилка обробки запиту агентом: ${raw.slice(0, 240)}`,
  };
}

async function callAgentWithRetry(
  ai: GoogleGenAI,
  systemInstruction: string,
  prompt: string,
  maxAttempts = 2
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: "low",
        },
        store: false,
      });
      return interaction.output_text?.trim() || "Агент повернув порожню відповідь.";
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      const isTransient = msg.includes("503") || msg.includes("unavailable") || msg.includes("timeout");
      if (attempt < maxAttempts && isTransient) {
        await new Promise((r) => setTimeout(r, 450 * attempt));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

interface DispatchAgentInput {
  id: string;
  name: string;
  sector: string;
  role: string;
  systemInstruction: string;
}

interface NbuRateEntry {
  cc?: string;
  rate?: number;
  exchangedate?: string;
}

interface RatesCache {
  uahPerUsd: number;
  uahPerEur: number;
  eurPerUsd: number;
  exchangeDate: string;
  source: string;
  fetchedAt: string;
  expiresAt: number;
}

let ratesCache: RatesCache | null = null;

function parseHumanCount(raw: string | undefined | null): number {
  if (!raw) return 0;
  // Strip invisible Unicode bidi/formatting marks that YouTube embeds in labels
  const normalized = raw.replace(/[\u200e\u200f\u2066-\u2069\u00a0]/g, " ");
  // If string contains "•" (e.g. "@YouTube • 46.9M subscribers"), take the segment containing the count keyword
  const parts = normalized.split("•").map((s) => s.trim());
  const relevantPart =
    parts.find((p) => /(subscribers?|підписник|videos?|відео|views?|перегляд)/i.test(p)) ??
    parts[parts.length - 1] ??
    normalized;

  // Match number + optional K/M/B/тис/млн/млрд suffix directly
  const tokenMatch = relevantPart.match(
    /(\d[\d\s.,]*)\s*(млрд|млн|тис|billion|million|thousand|[kmb])?(?=\s|$|[^a-zа-яіїєґ])/i
  );
  if (!tokenMatch) return 0;

  let numStr = tokenMatch[1].trim();
  const suffix = (tokenMatch[2] ?? "").toLowerCase();

  let multiplier = 1;
  if (suffix === "b" || suffix === "billion" || suffix === "млрд") multiplier = 1_000_000_000;
  else if (suffix === "m" || suffix === "million" || suffix === "млн") multiplier = 1_000_000;
  else if (suffix === "k" || suffix === "thousand" || suffix === "тис") multiplier = 1_000;

  if (multiplier > 1) {
    numStr = numStr.replace(/\s+/g, "").replace(",", ".");
  } else {
    numStr = numStr.replace(/[\s,]/g, "");
  }

  const parsed = Number.parseFloat(numStr);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * multiplier);
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'");
}

/**
 * Strictly normalize a user-entered YouTube channel handle, ID, or URL
 * into an allowlisted https://www.youtube.com/... URL to prevent SSRF.
 */
function normalizeYouTubeChannelUrl(rawInput: string): { url: string; handleHint: string; directChannelId?: string } | null {
  const input = rawInput.trim();
  if (!input) return null;

  // Direct channel ID (UCxxxxxxxxxxxxxxxxxxxxxx)
  if (/^UC[a-zA-Z0-9_-]{20,26}$/.test(input)) {
    return {
      url: `https://www.youtube.com/channel/${input}`,
      handleHint: input,
      directChannelId: input,
    };
  }

  // Handle like @mychannel
  if (/^@[a-zA-Z0-9._-]{2,60}$/.test(input)) {
    return {
      url: `https://www.youtube.com/${input}`,
      handleHint: input,
    };
  }

  // Full URL check
  if (/^https?:\/\//i.test(input)) {
    try {
      const parsed = new URL(input);
      const host = parsed.hostname.toLowerCase();
      if (host !== "www.youtube.com" && host !== "youtube.com" && host !== "m.youtube.com") {
        return null;
      }
      const segments = parsed.pathname.split("/").filter(Boolean);
      if (segments.length === 0) return null;

      if (segments[0].startsWith("@") && /^@[a-zA-Z0-9._-]{2,60}$/.test(segments[0])) {
        return {
          url: `https://www.youtube.com/${segments[0]}`,
          handleHint: segments[0],
        };
      }
      if (segments[0] === "channel" && segments[1] && /^UC[a-zA-Z0-9_-]{20,26}$/.test(segments[1])) {
        return {
          url: `https://www.youtube.com/channel/${segments[1]}`,
          handleHint: segments[1],
          directChannelId: segments[1],
        };
      }
      if ((segments[0] === "c" || segments[0] === "user") && segments[1] && /^[a-zA-Z0-9._-]{2,60}$/.test(segments[1])) {
        return {
          url: `https://www.youtube.com/${segments[0]}/${segments[1]}`,
          handleHint: `@${segments[1]}`,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  // Bare handle without @
  if (/^[a-zA-Z0-9._-]{2,60}$/.test(input)) {
    return {
      url: `https://www.youtube.com/@${input}`,
      handleHint: `@${input}`,
    };
  }

  return null;
}

function extractMeta(html: string, attr: string, value: string): string | null {
  const re1 = new RegExp(`<meta[^>]+${attr}=["']${value}["'][^>]+content=["']([^"']*)["']`, "i");
  const m1 = html.match(re1);
  if (m1?.[1]) return decodeXmlEntities(m1[1].trim());
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+${attr}=["']${value}["']`, "i");
  const m2 = html.match(re2);
  if (m2?.[1]) return decodeXmlEntities(m2[1].trim());
  return null;
}

function parseYouTubeRss(xml: string): Array<{
  videoId: string;
  title: string;
  publishedAt: string;
  views: number;
  likes: number;
  url: string;
}> {
  const entries: Array<{
    videoId: string;
    title: string;
    publishedAt: string;
    views: number;
    likes: number;
    url: string;
  }> = [];

  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(xml)) !== null && entries.length < 15) {
    const block = match[1];
    const idMatch = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
    const pubMatch = block.match(/<published>(\d{4}-\d{2}-\d{2})/);
    const viewsMatch = block.match(/<media:statistics[^>]+views=["'](\d+)["']/);
    const likesMatch = block.match(/<media:starRating[^>]+count=["'](\d+)["']/);

    if (!idMatch?.[1]) continue;
    const videoId = idMatch[1].trim();
    entries.push({
      videoId,
      title: decodeXmlEntities((titleMatch?.[1] ?? "Відео без назви").trim()).slice(0, 120),
      publishedAt: pubMatch?.[1] ?? new Date().toISOString().slice(0, 10),
      views: viewsMatch?.[1] ? Number.parseInt(viewsMatch[1], 10) || 0 : 0,
      likes: likesMatch?.[1] ? Number.parseInt(likesMatch[1], 10) || 0 : 0,
      url: `https://www.youtube.com/watch?v=${videoId}`,
    });
  }
  return entries;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  app.get("/api/health", (_req, res) => {
    const hasApiKey = Boolean(process.env.GEMINI_API_KEY);
    res.json({
      ok: true,
      hasApiKey,
      maxParallelAgents: 6,
      serverTime: new Date().toISOString(),
      features: {
        geminiAi: hasApiKey,
        youtubePublicSync: true,
        nbuRates: true,
        firestorePersistence: true,
      },
      ratesCachedAt: ratesCache?.fetchedAt ?? null,
    });
  });

  app.get("/api/rates", async (req, res) => {
    const force = req.query.force === "1";
    if (!force && ratesCache && Date.now() < ratesCache.expiresAt) {
      res.json(ratesCache);
      return;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const response = await fetch("https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json", {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      clearTimeout(timeout);

      if (!response.ok) {
        res.status(502).json({ error: `Сервер НБУ повернув помилку HTTP ${response.status}.` });
        return;
      }

      const data = (await response.json()) as NbuRateEntry[];
      const usd = data.find((r) => r.cc === "USD" && typeof r.rate === "number" && r.rate > 0);
      const eur = data.find((r) => r.cc === "EUR" && typeof r.rate === "number" && r.rate > 0);

      if (!usd?.rate || !eur?.rate) {
        res.status(502).json({ error: "У відповіді НБУ не знайдено курси USD або EUR." });
        return;
      }

      const cache: RatesCache = {
        uahPerUsd: Number(usd.rate.toFixed(4)),
        uahPerEur: Number(eur.rate.toFixed(4)),
        eurPerUsd: Number((usd.rate / eur.rate).toFixed(4)),
        exchangeDate: usd.exchangedate ?? eur.exchangedate ?? new Date().toISOString().slice(0, 10),
        source: "НБУ (bank.gov.ua)",
        fetchedAt: new Date().toISOString(),
        expiresAt: Date.now() + 30 * 60 * 1000,
      };
      ratesCache = cache;
      res.json(cache);
    } catch {
      res.status(502).json({
        error: "Не вдалося отримати актуальний курс з bank.gov.ua. Використовується поточне значення.",
      });
    }
  });

  app.post("/api/youtube/fetch", async (req, res) => {
    const body = req.body as { query?: unknown };
    if (typeof body?.query !== "string" || !body.query.trim()) {
      res.status(400).json({ error: "Введіть @handle, ID або посилання на YouTube-канал." });
      return;
    }

    const target = normalizeYouTubeChannelUrl(body.query);
    if (!target) {
      res.status(400).json({
        error: "Невірний формат. Введіть @handle (напр. @mkbhd), посилання youtube.com/@... або ID каналу UC...",
      });
      return;
    }

    try {
      const ytHeaders = {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9,uk;q=0.8",
        Cookie:
          "SOCS=CAISNQgDEitib3FfaWRlbnRpdHlmcm9udGVuZHVpc2VydmVyXzIwMjMwODI5LjA3X3AxGgJlbiACGgYIgLC_pwY; CONSENT=YES+cb",
      };
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      const pageRes = await fetch(target.url, {
        signal: controller.signal,
        redirect: "manual",
        headers: ytHeaders,
      });
      clearTimeout(timeout);

      // Handle single safe youtube.com redirect if YouTube canonicalizes URL
      let html = "";
      if (pageRes.status >= 300 && pageRes.status < 400) {
        const loc = pageRes.headers.get("location");
        if (loc && (loc.startsWith("https://www.youtube.com/") || loc.startsWith("/"))) {
          const redirUrl = loc.startsWith("/") ? `https://www.youtube.com${loc}` : loc;
          const r2 = await fetch(redirUrl, {
            redirect: "manual",
            headers: ytHeaders,
          });
          if (!r2.ok) {
            res.status(404).json({ error: "Канал не знайдено на YouTube." });
            return;
          }
          html = await r2.text();
        } else {
          res.status(502).json({ error: "YouTube повернув неочікуване перенаправлення." });
          return;
        }
      } else if (!pageRes.ok) {
        res.status(pageRes.status === 404 ? 404 : 502).json({
          error:
            pageRes.status === 404
              ? "Такий канал не знайдено на YouTube. Перевірте @handle або посилання."
              : `YouTube тимчасово відхилив запит (HTTP ${pageRes.status}).`,
        });
        return;
      } else {
        html = await pageRes.text();
      }

      const channelIdMatch =
        html.match(/"externalId":"(UC[a-zA-Z0-9_-]{20,26})"/) ||
        html.match(/channel_id=(UC[a-zA-Z0-9_-]{20,26})/) ||
        html.match(/itemprop="identifier" content="(UC[a-zA-Z0-9_-]{20,26})"/);
      const channelId = target.directChannelId || channelIdMatch?.[1] || "";

      const name =
        extractMeta(html, "property", "og:title") ||
        extractMeta(html, "itemprop", "name") ||
        html.match(/"channelMetadataRenderer":\{"title":"([^"]+)"/)?.[1] ||
        "";

      const vanityMatch =
        html.match(/"vanityChannelUrl":"https:\/\/www\.youtube\.com\/(@[^"\\]+)"/) ||
        html.match(/rel="canonical" href="https:\/\/www\.youtube\.com\/(@[^"]+)"/);
      const handle = vanityMatch?.[1] || (target.handleHint.startsWith("@") ? target.handleHint : `@${target.handleHint}`);

      const subsRaw =
        html.match(/"subscriberCountText":\{"accessibility":\{"accessibilityData":\{"label":"([^"]+)"/)?.[1] ||
        html.match(/"subscriberCountText":\{"simpleText":"([^"]+)"/)?.[1] ||
        html.match(/"content":"([^"]*subscribers?[^"]*)"/i)?.[1] ||
        html.match(/"content":"([^"]*підписник[^"]*)"/i)?.[1] ||
        null;

      const videosRaw =
        html.match(/"videosCountText":\{"runs":\[\{"text":"([^"]+)"/)?.[1] ||
        html.match(/"videosCountText":\{"simpleText":"([^"]+)"/)?.[1] ||
        html.match(/"content":"([\d.,\s]+(?:K|M|B|тис|млн)?\s*videos?)"/i)?.[1] ||
        null;

      const viewsRaw =
        html.match(/"viewCountText":\{"simpleText":"([\d,.\s]+\s*views?)"/i)?.[1] ||
        html.match(/"viewCountText":"([\d,.\s]+\s*views?)"/i)?.[1] ||
        null;

      const cleanSubsRaw = subsRaw ? subsRaw.replace(/[\u200e\u200f\u2066-\u2069]/g, "").trim() : null;
      const subscribers = parseHumanCount(cleanSubsRaw);
      const videoCount = parseHumanCount(videosRaw);
      const totalViews = parseHumanCount(viewsRaw);

      let videos: ReturnType<typeof parseYouTubeRss> = [];
      let rssError: string | null = null;
      if (channelId) {
        try {
          const rssController = new AbortController();
          const rssTimeout = setTimeout(() => rssController.abort(), 8000);
          const rssRes = await fetch(
            `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`,
            { signal: rssController.signal, headers: { Accept: "application/xml,text/xml" } }
          );
          clearTimeout(rssTimeout);
          if (rssRes.ok) {
            const xml = await rssRes.text();
            videos = parseYouTubeRss(xml);
          } else {
            rssError = `RSS недоступний (HTTP ${rssRes.status})`;
          }
        } catch {
          rssError = "Не вдалося завантажити RSS-стрічку відео.";
        }
      }

      if (!name && !channelId && videos.length === 0) {
        res.status(404).json({
          error: "Не вдалося прочитати публічні дані цього каналу на YouTube. Можливо, доступ обмежений.",
        });
        return;
      }

      const monthlyViewsFromRss = videos
        .filter((v) => {
          const diffDays = (Date.now() - Date.parse(v.publishedAt)) / 86_400_000;
          return Number.isFinite(diffDays) && diffDays <= 35;
        })
        .reduce((sum, v) => sum + v.views, 0);

      res.json({
        ok: true,
        source: "youtube_public",
        fetchedAt: new Date().toISOString(),
        channel: {
          channelId: channelId || null,
          name: (name || handle).slice(0, 80),
          handle: handle.slice(0, 60),
          subscribers,
          subscribersRaw: subsRaw,
          videoCount: videoCount || videos.length,
          totalViews,
          recent30dViews: monthlyViewsFromRss,
        },
        videos,
        rssError,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Мережева помилка";
      res.status(502).json({
        error: `Не вдалося підключитися до YouTube: ${msg.slice(0, 140)}`,
      });
    }
  });

  app.post("/api/youtube/analyze", async (req, res) => {
    const body = req.body as {
      name?: unknown;
      niche?: unknown;
      currency?: unknown;
      subscribers?: unknown;
      monthlyViews?: unknown;
      watchHours?: unknown;
      rpm?: unknown;
      cpm?: unknown;
      ctr?: unknown;
      avgRetentionSec?: unknown;
      sponsorIncome?: unknown;
      membershipIncome?: unknown;
      isMonetized?: unknown;
    };

    if (typeof body?.name !== "string" || !body.name.trim()) {
      res.status(400).json({ error: "Не вказано назву каналу." });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "Ключ GEMINI_API_KEY не налаштований на сервері. Додайте його в Settings > Secrets.",
      });
      return;
    }

    const name = body.name.trim().slice(0, 80);
    const niche = typeof body.niche === "string" ? body.niche.slice(0, 50) : "Загальна";
    const currency = typeof body.currency === "string" ? body.currency.slice(0, 10) : "USD";
    const subs = Number(body.subscribers) || 0;
    const views = Number(body.monthlyViews) || 0;
    const hours = Number(body.watchHours) || 0;
    const rpm = Number(body.rpm) || 0;
    const cpm = Number(body.cpm) || 0;
    const ctr = Number(body.ctr) || 0;
    const retention = Number(body.avgRetentionSec) || 0;
    const sponsor = Number(body.sponsorIncome) || 0;
    const membership = Number(body.membershipIncome) || 0;
    const monetized = Boolean(body.isMonetized);
    const adRevenue = monetized ? (views / 1000) * rpm : 0;

    const prompt = [
      `Проаналізуй реальні показники YouTube-каналу "${name}" (ніша: ${niche}).`,
      `Підписники: ${subs}. Перегляди за місяць: ${views}. Години перегляду: ${hours}.`,
      `Монетизація: ${monetized ? "увімкнена" : "ще не підключена"}.`,
      `RPM: ${rpm} ${currency}, CPM: ${cpm} ${currency}, CTR: ${ctr}%, середнє утримання: ${retention} сек.`,
      `Дохід з реклами: ${adRevenue.toFixed(2)} ${currency}/міс, спонсорство: ${sponsor} ${currency}/міс, підписки/донати: ${membership} ${currency}/міс.`,
      "Дай 4 конкретні практичні кроки українською мовою: як виростити підписників, покращити CTR/утримання та збільшити місячний дохід цього каналу.",
    ].join("\n");

    try {
      const ai = createGeminiClient();
      const output = await callAgentWithRetry(
        ai,
        "Ти — практичний стратег YouTube для україномовних креаторів. Пиши чітко, по суті, з конкретними цифрами та діями без загальних фраз і води.",
        prompt
      );
      res.json({ advice: output });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/agents/dispatch", async (req, res) => {
    const body = req.body as { prompt?: unknown; agents?: unknown };

    if (typeof body?.prompt !== "string" || body.prompt.trim().length === 0) {
      res.status(400).json({ error: "Введіть текст задачі для агентів." });
      return;
    }

    const prompt = body.prompt.trim().slice(0, 4000);
    if (!Array.isArray(body.agents) || body.agents.length === 0) {
      res.status(400).json({ error: "Оберіть хоча б одного підключеного агента." });
      return;
    }

    if (body.agents.length > 6) {
      res.status(400).json({ error: "За один пакет можна викликати максимум 6 агентів одночасно." });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "Ключ GEMINI_API_KEY не налаштований на сервері. Додайте його в Settings > Secrets.",
      });
      return;
    }

    const validAgents: DispatchAgentInput[] = [];
    for (const item of body.agents) {
      if (
        item &&
        typeof item === "object" &&
        typeof (item as DispatchAgentInput).id === "string" &&
        typeof (item as DispatchAgentInput).name === "string" &&
        typeof (item as DispatchAgentInput).sector === "string" &&
        typeof (item as DispatchAgentInput).role === "string"
      ) {
        validAgents.push({
          id: (item as DispatchAgentInput).id.slice(0, 32),
          name: (item as DispatchAgentInput).name.slice(0, 80),
          sector: (item as DispatchAgentInput).sector.slice(0, 60),
          role: (item as DispatchAgentInput).role.slice(0, 120),
          systemInstruction:
            typeof (item as DispatchAgentInput).systemInstruction === "string"
              ? (item as DispatchAgentInput).systemInstruction.slice(0, 600)
              : "",
        });
      }
    }

    if (validAgents.length === 0) {
      res.status(400).json({ error: "Некоректний список агентів." });
      return;
    }

    const ai = createGeminiClient();
    const results = await Promise.all(
      validAgents.map(async (agent) => {
        const startedAt = Date.now();
        const sys = [
          `Ти — спеціалізований агент ${agent.id} (${agent.name}) у секторі "${agent.sector}".`,
          `Твоя роль: ${agent.role}.`,
          agent.systemInstruction,
          "Відповідай українською мовою. Давай структуровану, практичну і стислу відповідь по суті (3–6 речень або короткі пункти) без води, вступних фраз про те, що ти ШІ, та без зайвого форматування.",
        ]
          .filter(Boolean)
          .join(" ");

        try {
          const output = await callAgentWithRetry(ai, sys, prompt);
          return {
            agentId: agent.id,
            ok: true as const,
            output,
            durationMs: Date.now() - startedAt,
            timestamp: new Date().toISOString(),
          };
        } catch (err) {
          const formatted = formatApiError(err);
          return {
            agentId: agent.id,
            ok: false as const,
            error: formatted.message,
            durationMs: Date.now() - startedAt,
            timestamp: new Date().toISOString(),
          };
        }
      })
    );

    const anyOk = results.some((r) => r.ok);
    if (!anyOk && results.length > 0) {
      res.status(502).json({
        error: results[0].error,
        results,
      });
      return;
    }

    res.json({ results });
  });

  if (!isProduction) {
    process.env.DISABLE_HMR = "true";
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
    });
    // Prevent Vite 8's injected /@vite/client from opening a failing HMR WebSocket on port 24678
    app.get("/@vite/client", (_req, res) => {
      res.type("application/javascript; charset=utf-8").send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const search = url.includes('?') ? url.slice(url.indexOf('?')).replace(/#.*$/, '') : '';
  const hash = url.includes('#') ? url.slice(url.indexOf('#')) : '';
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + hash;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
