import Anthropic from "@anthropic-ai/sdk";
import { config } from "../config";
import { pool } from "../db";
import {
  SHARED_BASE_PROMPT,
  SMART_SCORE_EXPLANATION_ADDITION,
  SmartScoreExplanationInput,
  buildSmartScoreUserMessage,
} from "./prompts";

const client = config.ai.anthropicApiKey ? new Anthropic({ apiKey: config.ai.anthropicApiKey }) : null;

async function logAiOutput(outputType: string, referenceId: string | null, content: string) {
  await pool.query(
    `INSERT INTO ai_output_audit_log (output_type, reference_id, original_content) VALUES ($1, $2, $3)`,
    [outputType, referenceId, content]
  );
}

// Deterministic fallback used only when ANTHROPIC_API_KEY isn't configured
// (local dev without a key yet). It never invents a number — it just
// arranges the components already computed by the Smart Score engine into
// a sentence, following the same "strongest two, then weakest" shape the
// prompt asks the LLM for.
function fallbackExplanation(input: SmartScoreExplanationInput): string {
  const named = [
    { label: "الأساسيات المالية", value: input.financialComponent },
    { label: "جودة الإدارة", value: input.managementComponent },
    { label: "التقييم", value: input.valuationComponent },
    { label: "التحليل الفني", value: input.technicalComponent },
    { label: "الأخبار والإفصاحات", value: input.newsComponent },
    { label: "معنويات السوق", value: input.sentimentComponent },
  ].sort((a, b) => b.value - a.value);

  const [strongest1, strongest2] = named;
  const weakest = named[named.length - 1];

  return (
    `Smart Score ${input.smartScore}/100 — أقوى نقطتين: ${strongest1.label} (${strongest1.value}/100) و${strongest2.label} (${strongest2.value}/100). ` +
    `أضعف نقطة حاليًا: ${weakest.label} (${weakest.value}/100). ` +
    `هذا التحليل لأغراض تعليمية ومعلوماتية فقط، وليس نصيحة استثمارية.`
  );
}

export async function explainSmartScore(
  input: SmartScoreExplanationInput,
  smartScoreId: string | null
): Promise<string> {
  let explanation: string;

  if (client) {
    const response = await client.messages.create({
      model: config.ai.model,
      max_tokens: 300,
      temperature: 0.25,
      system: `${SHARED_BASE_PROMPT}\n\n${SMART_SCORE_EXPLANATION_ADDITION}`,
      messages: [{ role: "user", content: buildSmartScoreUserMessage(input) }],
    });
    const textBlock = response.content.find((block) => block.type === "text");
    explanation = textBlock && textBlock.type === "text" ? textBlock.text.trim() : fallbackExplanation(input);
  } else {
    explanation = fallbackExplanation(input);
  }

  await logAiOutput("smart_score_explanation", smartScoreId, explanation);
  return explanation;
}
