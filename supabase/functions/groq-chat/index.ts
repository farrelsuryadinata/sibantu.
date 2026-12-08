import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODELS_URL = "https://api.groq.com/openai/v1/models";
const MODEL_CANDIDATES = ["llama-3.3-70b-versatile", "openai/gpt-oss-120b"] as const;

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface GroqMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface GroqRequestBody {
  action?: "health" | "chat";
  messages?: unknown;
}

interface GroqErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

interface GroqCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function isValidMessage(value: unknown): value is GroqMessage {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  const roleValid =
    candidate["role"] === "system" ||
    candidate["role"] === "user" ||
    candidate["role"] === "assistant";
  const contentValid =
    typeof candidate["content"] === "string" && candidate["content"].trim().length > 0;
  return roleValid && contentValid;
}

async function checkGroqHealth(apiKey: string): Promise<Response> {
  const res = await fetch(GROQ_MODELS_URL, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as GroqErrorPayload;
    return jsonResponse(
      {
        ok: false,
        error: err.error?.message ?? `Groq API mengembalikan status ${res.status}`,
        code: err.error?.code,
      },
      res.status,
    );
  }
  const data = (await res.json()) as { data?: Array<{ id: string }> };
  const available = new Set((data.data ?? []).map((m) => m.id));
  const model = MODEL_CANDIDATES.find((m) => available.has(m)) ?? MODEL_CANDIDATES[0];
  return jsonResponse({ ok: true, model }, 200);
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const apiKey = Deno.env.get("GROQ_API_KEY")?.trim();
    if (!apiKey) {
      return jsonResponse(
        {
          error: "GROQ_API_KEY belum diatur di Supabase Edge Function Secrets.",
          code: "missing_api_key",
        },
        503,
      );
    }

    let body: GroqRequestBody;
    try {
      body = (await req.json()) as GroqRequestBody;
    } catch {
      return jsonResponse({ error: "Request body harus berupa JSON yang valid." }, 400);
    }

    if (body.action === "health") {
      return await checkGroqHealth(apiKey);
    }

    const rawMessages = body.messages;
    if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
      return jsonResponse(
        { error: "Parameter 'messages' harus berupa array yang tidak kosong." },
        400,
      );
    }

    const messages = rawMessages.filter(isValidMessage);
    if (messages.length === 0) {
      return jsonResponse({ error: "Format 'messages' tidak valid." }, 400);
    }

    let lastStatus = 502;
    let lastError: unknown = { error: "Gagal menghubungi Groq API." };

    for (const model of MODEL_CANDIDATES) {
      const response = await fetch(GROQ_CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.3,
          max_completion_tokens: 1500,
          ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
        }),
      });

      const rawText = await response.text();
      let parsed: unknown;
      try {
        parsed = rawText ? JSON.parse(rawText) : {};
      } catch {
        parsed = { error: rawText || "Respons tidak valid dari Groq API." };
      }

      if (response.ok) {
        const completion = parsed as GroqCompletionResponse;
        const content = completion.choices?.[0]?.message?.content?.trim();
        if (!content) {
          return jsonResponse({ error: "Groq tidak memberikan jawaban." }, 502);
        }
        return jsonResponse({ ...completion, model, answer: content }, 200);
      }

      const errPayload = parsed as GroqErrorPayload;
      const code = errPayload.error?.code;
      const isModelUnavailable =
        response.status === 404 || code === "model_not_found" || code === "model_decommissioned";

      lastStatus = response.status;
      lastError = parsed;

      if (!isModelUnavailable) {
        return jsonResponse(parsed, response.status);
      }
    }

    return jsonResponse(lastError, lastStatus);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return jsonResponse({ error: message }, 500);
  }
});
