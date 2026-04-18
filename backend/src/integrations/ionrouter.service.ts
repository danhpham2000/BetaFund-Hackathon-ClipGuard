import { Injectable, Logger } from "@nestjs/common";
import { runtimeConfig } from "../config/env";
import { ObservationInput } from "../types/clipguard";

type ChatCompletionResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

type VideoGenerationResponse = {
  id?: string;
  status?: "pending" | "processing" | "succeeded" | "completed" | "failed";
  data?: Array<{ url: string }>;
  output?: { video_url?: string };
};

type ExtractedProcedureStep = {
  label: string;
  evidenceType: string;
  severityIfMissing: string;
};

@Injectable()
export class IonRouterService {
  private readonly logger = new Logger(IonRouterService.name);
  private readonly videoGenerationPaths = ["/v1/video/generations"];

  isConfigured() {
    return Boolean(runtimeConfig.ionrouterApiKey);
  }

  async extractProcedureSteps(input: {
    title: string;
    role?: string;
    sopText: string;
  }): Promise<ExtractedProcedureStep[] | null> {
    if (!this.isConfigured()) {
      return null;
    }

    try {
      const response = await this.chat({
        model: runtimeConfig.ionrouterTextModel,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: [
                  "Extract 3 to 5 ordered warehouse safety SOP steps.",
                  'Return JSON only with this shape: {"steps":[{"label":"...","evidenceType":"ppe|inspection|environment|action","severityIfMissing":"high|medium|low"}]}.',
                  `Procedure title: ${input.title}`,
                  `Role: ${input.role ?? "Unknown role"}`,
                  `SOP text:\n${input.sopText}`,
                ].join("\n\n"),
              },
            ],
          },
        ],
      });

      const payload = this.parseJsonResponse(response);
      const steps = Array.isArray(payload?.steps) ? payload.steps : [];
      const normalized = steps
        .filter((step) => step && typeof step === "object")
        .map((step) => ({
          label: String((step as Record<string, unknown>).label ?? "").trim(),
          evidenceType: String(
            (step as Record<string, unknown>).evidenceType ?? "action",
          ).trim(),
          severityIfMissing: String(
            (step as Record<string, unknown>).severityIfMissing ?? "medium",
          ).trim(),
        }))
        .filter((step) => step.label.length > 5)
        .slice(0, 5);

      return normalized.length >= 3 ? normalized : null;
    } catch (error) {
      this.logger.warn(
        `IonRouter SOP extraction failed, using heuristic fallback: ${this.stringifyError(error)}`,
      );
      return null;
    }
  }

  async analyzeVideo(input: {
    title: string;
    workerName: string;
    sopText: string;
    steps: Array<{
      label: string;
      evidenceType: string;
      severityIfMissing: string;
    }>;
    videoUrl: string;
    videoFilename?: string | null;
  }): Promise<ObservationInput[] | null> {
    if (!this.isConfigured()) {
      return null;
    }

    try {
      const response = await this.chat({
        model: runtimeConfig.ionrouterVisionModel,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: [
                  "You are analyzing a warehouse safety clip against an SOP.",
                  'Return JSON only with shape: {"observations":[{"stepLabel":"...","status":"observed|not_observed|uncertain","timestamp":"MM:SS","confidence":0.0,"notes":"..."}]}.',
                  "Only include observations that map to the provided SOP steps.",
                  `Procedure title: ${input.title}`,
                  `Worker: ${input.workerName}`,
                  `Video filename: ${input.videoFilename ?? "unknown.mp4"}`,
                  `SOP text:\n${input.sopText}`,
                  `Steps:\n${input.steps.map((step, index) => `${index + 1}. ${step.label}`).join("\n")}`,
                ].join("\n\n"),
              },
              {
                type: "video_url",
                video_url: {
                  url: input.videoUrl,
                },
              },
            ],
          },
        ],
      });

      const payload = this.parseJsonResponse(response);
      const observations = Array.isArray(payload?.observations)
        ? payload.observations
        : [];
      const normalized = observations
        .filter((item) => item && typeof item === "object")
        .map((item) => ({
          stepLabel: String(
            (item as Record<string, unknown>).stepLabel ?? "",
          ).trim(),
          status: String(
            (item as Record<string, unknown>).status ?? "uncertain",
          ).trim(),
          timestamp:
            String((item as Record<string, unknown>).timestamp ?? "").trim() ||
            undefined,
          confidence: Number(
            (item as Record<string, unknown>).confidence ?? 0.5,
          ),
          notes:
            String((item as Record<string, unknown>).notes ?? "").trim() ||
            undefined,
        }))
        .filter(
          (item) =>
            item.stepLabel.length > 0 &&
            ["observed", "not_observed", "uncertain"].includes(item.status) &&
            Number.isFinite(item.confidence),
        )
        .map((item) => ({
          ...item,
          status: item.status as ObservationInput["status"],
          confidence: Math.min(Math.max(item.confidence, 0), 1),
        }));

      return normalized.length ? normalized : null;
    } catch (error) {
      this.logger.warn(
        `IonRouter video analysis failed, using demo fallback: ${this.stringifyError(error)}`,
      );
      return null;
    }
  }

  async translateText(
    text: string,
    targetLanguage: string,
  ): Promise<string | null> {
    if (!this.isConfigured() || targetLanguage === "en") {
      return null;
    }

    try {
      const response = await this.chat({
        model: runtimeConfig.ionrouterTextModel,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: [
                  `Translate the following warehouse safety coaching message to language code "${targetLanguage}".`,
                  "Return only the translated text with no additional commentary or formatting.",
                  `Text:\n${text}`,
                ].join("\n\n"),
              },
            ],
          },
        ],
      });

      const content = response.choices?.[0]?.message?.content?.trim();
      return content ?? null;
    } catch (error) {
      this.logger.warn(
        `IonRouter translation to ${targetLanguage} failed: ${this.stringifyError(error)}`,
      );
      return null;
    }
  }

  async synthesizeSpeech(
    text: string,
    language = "en",
    voice = "alloy",
  ): Promise<Buffer | null> {
    if (!this.isConfigured()) {
      return null;
    }

    try {
      let inputText = text;

      if (language !== "en") {
        const translated = await this.translateText(text, language);
        if (translated) {
          inputText = translated;
        }
      }

      const response = await fetch(
        `${runtimeConfig.ionrouterApiUrl}/audio/speech`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${runtimeConfig.ionrouterApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: runtimeConfig.ionrouterTtsModel,
            input: inputText,
            voice,
            response_format: "mp3",
            language,
          }),
        },
      );

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`IonRouter TTS HTTP ${response.status}: ${body}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (error) {
      this.logger.warn(
        `IonRouter TTS failed for language ${language}: ${this.stringifyError(error)}`,
      );
      return null;
    }
  }

  async generateVideo(prompt: string): Promise<string> {
    if (!this.isConfigured()) {
      throw new Error("IonRouter is not configured for video generation");
    }
    let lastError = "";
    for (const path of this.videoGenerationPaths) {
      const response = await fetch(`${runtimeConfig.ionrouterApiUrl}${path}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${runtimeConfig.ionrouterApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: runtimeConfig.ionrouterVideoModel,
          prompt,
          n: 1,
          duration: 5,
          size: "1280x720",
        }),
      });

      if (!response.ok) {
        const body = await response.text();
        lastError = `${path} HTTP ${response.status}: ${body}`;
        continue;
      }

      const result = (await response.json()) as VideoGenerationResponse;
      const immediateUrl = result.output?.video_url ?? result.data?.[0]?.url;
      if (immediateUrl) {
        return immediateUrl;
      }
      if (result.id) {
        return this.pollVideoJob(result.id, path);
      }
      lastError = `${path} returned unexpected response shape`;
    }

    throw new Error(
      `IonRouter video gen failed across endpoints: ${lastError}`,
    );
  }

  private async pollVideoJob(
    jobId: string,
    endpointPath: string,
    maxAttempts = 36,
    intervalMs = 5000,
  ): Promise<string> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await new Promise<void>((resolve) => setTimeout(resolve, intervalMs));

      const response = await fetch(
        `${runtimeConfig.ionrouterApiUrl}${endpointPath}/${jobId}`,
        {
          headers: {
            Authorization: `Bearer ${runtimeConfig.ionrouterApiKey}`,
          },
        },
      );

      if (!response.ok) {
        const body = await response.text();
        throw new Error(
          `IonRouter video poll HTTP ${response.status}: ${body}`,
        );
      }

      const job = (await response.json()) as VideoGenerationResponse;

      if (job.status === "failed") {
        throw new Error(`IonRouter video job ${jobId} failed`);
      }

      const jobUrl = job.output?.video_url ?? job.data?.[0]?.url;
      if (
        (job.status === "succeeded" || job.status === "completed") &&
        jobUrl
      ) {
        return jobUrl;
      }
    }

    this.logger.warn(
      `IonRouter video job ${jobId} timed out after ${maxAttempts} attempts`,
    );
    throw new Error(
      `IonRouter video job ${jobId} timed out after ${maxAttempts} attempts`,
    );
  }

  /**
   * Qwen3 may emit a `<think>...</think>` block before the user-visible answer.
   * Keep only the final coaching text for iMessage.
   */
  private stripAssistantThinking(raw: string): string {
    let text = raw.trim();
    const qwenThinkClose = "</think>";
    const lastClose = text.lastIndexOf(qwenThinkClose);
    if (lastClose !== -1) {
      text = text.slice(lastClose + qwenThinkClose.length).trim();
    }
    text = text
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/<think>[\s\S]*?<\/redacted_thinking>/gi, "")
      .trim();
    return text;
  }

  /**
   * Conversational AI agent for incoming iMessage replies.
   * Returns a plain-text coaching response, not JSON.
   */
  async chatWithAgent(userMessage: string): Promise<string | null> {
    if (!this.isConfigured()) {
      this.logger.warn("ClipGuard agent is not configured");
      return null;
    }

    const messages: Array<{ role: string; content: string }> = [
      {
        role: "system",
        content: [
          "You are ClipGuard, an AI warehouse safety coaching agent.",
          "You help forklift operators and warehouse workers understand safety violations, review required safety procedures, and improve their compliance scores.",
          "Be concise, friendly, and actionable.",
          "Keep replies under 200 words.",
          "Write only what the worker should read in the chat bubble.",
          "Never show chain-of-thought, plans, analysis steps, or `<think>` blocks.",
          'If asked "what did I miss?", explain common missed steps: high-vis vest, brake check, clear path.',
          "If asked to be quizzed, ask one quick safety question.",
          "If asked for steps, list the forklift pre-op safety steps.",
        ].join(" "),
      },
      {
        role: "user",
        content: `${userMessage.trim()}\n/no_think`,
      },
    ];

    const completionBody = {
      model: runtimeConfig.ionrouterTextModel,
      messages,
      chat_template_kwargs: { enable_thinking: false },
    };

    try {
      let response: ChatCompletionResponse;
      try {
        response = await this.chatFreeform(completionBody);
      } catch (firstError) {
        const msg = this.stringifyError(firstError);
        if (msg.includes("400")) {
          this.logger.debug(
            `chat_template_kwargs rejected (${msg}); retrying without enable_thinking flag`,
          );
          const { chat_template_kwargs: _drop, ...rest } = completionBody;
          response = await this.chatFreeform(rest);
        } else {
          throw firstError;
        }
      }

      const content = response?.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content.trim().length === 0) {
        this.logger.warn("ClipGuard model returned empty content");
        return null;
      }

      const cleaned = this.stripAssistantThinking(content);
      const out = cleaned.length > 0 ? cleaned : content.trim();
      return out.length > 0 ? out : null;
    } catch (error) {
      this.logger.error("ClipGuard agent chat failed", error);
      this.logger.warn(
        `ClipGuard agent chat failed: ${this.stringifyError(error)}`,
      );
      return null;
    }
  }
  private async chat(
    body: Record<string, unknown>,
  ): Promise<ChatCompletionResponse> {
    const response = await fetch(
      `${runtimeConfig.ionrouterApiUrl}/chat/completions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${runtimeConfig.ionrouterApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          temperature: 0.1,
          response_format: { type: "json_object" },
          ...body,
        }),
      },
    );

    const rawBody = await response.text();
    if (!response.ok) {
      throw new Error(`IonRouter HTTP ${response.status}: ${rawBody}`);
    }

    return JSON.parse(rawBody) as ChatCompletionResponse;
  }

  private async chatFreeform(
    body: Record<string, unknown>,
  ): Promise<ChatCompletionResponse> {
    const response = await fetch(
      `${runtimeConfig.ionrouterApiUrl}/chat/completions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${runtimeConfig.ionrouterApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          temperature: 0.7,
          max_tokens: 350,
          ...body,
        }),
      },
    );

    const rawBody = await response.text();
    if (!response.ok) {
      throw new Error(`IonRouter HTTP ${response.status}: ${rawBody}`);
    }

    return JSON.parse(rawBody) as ChatCompletionResponse;
  }

  private parseJsonResponse(response: ChatCompletionResponse) {
    const content = response.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new Error("IonRouter returned an empty response");
    }

    const jsonCandidate = content.startsWith("{")
      ? content
      : content.slice(content.indexOf("{"), content.lastIndexOf("}") + 1);

    return JSON.parse(jsonCandidate) as Record<string, unknown>;
  }

  private stringifyError(error: unknown) {
    return error instanceof Error ? error.message : String(error);
  }
}
