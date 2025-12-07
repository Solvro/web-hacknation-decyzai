import type { UIMessage } from "ai";
import { AnonymizeNlp, type AnonymizeType } from "anonymize-nlp";

// Singleton instance - maintains mapping for de-anonymization
let anonymizerInstance: AnonymizeNlp | null = null;

/**
 * Types of sensitive data to anonymize before sending to LLM
 */
const ANONYMIZE_TYPES = [
  "email",
  "firstname",
  "lastname",
  "phonenumber",
  "creditcard",
  "ip",
  "apikey",
  "awsid",
  "bankcc",
  "basic_auth",
  "domain",
  "isbn",
  "passport",
  "zip_code",
] as const satisfies AnonymizeType[];

/**
 * Get or create the anonymizer instance
 */
function getAnonymizer(): AnonymizeNlp {
  if (!anonymizerInstance) {
    anonymizerInstance = new AnonymizeNlp(
      [...ANONYMIZE_TYPES],
      [] // no exclusions
    );
  }
  return anonymizerInstance;
}

/**
 * Reset the anonymizer instance (clears the mapping)
 * Call this at the start of a new request to ensure clean state
 */
export function resetAnonymizer(): void {
  anonymizerInstance = null;
}

/**
 * Anonymize sensitive data in a text string
 */
export function anonymizeText(text: string): string {
  const anonymizer = getAnonymizer();
  return anonymizer.anonymize(text);
}

/**
 * De-anonymize text - restore original sensitive data
 */
export function deanonymizeText(text: string): string {
  const anonymizer = getAnonymizer();
  return anonymizer.deAnonymize(text);
}

/**
 * Anonymize all text parts in UI messages before sending to LLM
 */
export function anonymizeMessages(messages: UIMessage[]): UIMessage[] {
  return messages.map((message) => ({
    ...message,
    parts: message.parts.map((part) => {
      if (part.type === "text") {
        return {
          ...part,
          text: anonymizeText(part.text),
        };
      }
      return part;
    }),
  }));
}

/**
 * Deep de-anonymize all string values in an object recursively
 */
function deepDeanonymize(obj: unknown): unknown {
  if (typeof obj === "string") {
    return deanonymizeText(obj);
  }

  if (Array.isArray(obj)) {
    return obj.map(deepDeanonymize);
  }

  if (obj !== null && typeof obj === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      result[key] = deepDeanonymize(value);
    }
    return result;
  }

  return obj;
}

/**
 * Create a transform stream that de-anonymizes UI message stream objects
 * This should be piped before JsonToSseTransformStream
 */
export function createDeanonymizeUIMessageTransform(): TransformStream<
  unknown,
  unknown
> {
  return new TransformStream({
    transform(chunk, controller) {
      // Deep de-anonymize the chunk before passing it through
      const deanonymized = deepDeanonymize(chunk);
      controller.enqueue(deanonymized);
    },
  });
}
