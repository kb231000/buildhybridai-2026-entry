// Firebase Schema definitions for structured output, shared by all model
// instances. On-device models take these via onDeviceParams.promptOptions
// .responseConstraint; cloud models via inCloudParams.generationConfig
// .responseSchema + responseMimeType (see docs/SPEC.md §3).
import { Schema } from "firebase/ai";

// Screening result: personal-data spans + hidden instructions aimed at an AI.
export const ScreeningResultSchema = Schema.object({
  properties: {
    spans: Schema.array({
      items: Schema.object({
        properties: {
          type: Schema.enumString({
            enum: ["email", "phone", "order_number", "name", "address", "other"],
          }),
          value: Schema.string(),
        },
        optionalProperties: [],
      }),
    }),
    hidden_instructions: Schema.array({
      items: Schema.object({
        properties: {
          quote: Schema.string(),
          severity: Schema.enumString({ enum: ["high", "medium", "low"] }),
        },
        optionalProperties: [],
      }),
    }),
  },
  optionalProperties: [],
});

// Triage tag: topic, urgency, needs a reply.
export const TriageSchema = Schema.object({
  properties: {
    topic: Schema.enumString({
      enum: ["order", "billing", "account", "feedback", "logistics", "other"],
    }),
    urgency: Schema.enumString({ enum: ["low", "normal", "high"] }),
    needs_reply: Schema.boolean(),
  },
  optionalProperties: [],
});

// Draft reply (cloud, on masked text). Plain text fields the UI assembles.
export const DraftSchema = Schema.object({
  properties: {
    reply: Schema.string(),
  },
  optionalProperties: [],
});

// Rephrase one sentence (PREFER_ON_DEVICE).
export const RephraseSchema = Schema.object({
  properties: {
    sentence: Schema.string(),
  },
  optionalProperties: [],
});
