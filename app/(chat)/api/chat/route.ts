import { geolocation } from "@vercel/functions";
import {
  convertToModelMessages,
  createUIMessageStream,
  JsonToSseTransformStream,
  smoothStream,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";
import { unstable_cache as cache } from "next/cache";
import { after } from "next/server";
import {
  createResumableStreamContext,
  type ResumableStreamContext,
} from "resumable-stream";
import type { ModelCatalog } from "tokenlens/core";
import { fetchModels } from "tokenlens/fetch";
import { getUsage } from "tokenlens/helpers";
import { auth, type UserType } from "@/app/(auth)/auth";
import { getCaseById } from "@/features/cases/queries";
import { getDecisionsByCaseId } from "@/features/decisions/api";
import type { Decision } from "@/features/decisions/db";
import { entitlementsByUserType } from "@/lib/ai/entitlements";
import { type RequestHints, systemPrompt } from "@/lib/ai/prompts";
import { chatModel } from "@/lib/ai/providers";
import { createCreateDecisionTool } from "@/lib/ai/tools/create-decision";
import { createFinalizeDecisionTool } from "@/lib/ai/tools/finalize-decision";
import { getCourtRuling } from "@/lib/ai/tools/get-court-ruling";
import { createGetDeadlineAlertsTool } from "@/lib/ai/tools/get-deadline-alerts";
import { createGetDocumentTool } from "@/lib/ai/tools/get-document";
import { createGetSimilarCasesTool } from "@/lib/ai/tools/get-similar-cases";
import { createRagSearchTool } from "@/lib/ai/tools/rag-search";
import { createRemoveDecisionTool } from "@/lib/ai/tools/remove-decision";
import { createSetDeadlineTool } from "@/lib/ai/tools/set-deadline";
import { isProductionEnvironment } from "@/lib/constants";
import {
  createStreamId,
  deleteChatById,
  getChatById,
  getMessageCountByUserId,
  getMessagesByChatId,
  saveChat,
  saveMessages,
  updateChatLastContextById,
  updateChatTitleById,
} from "@/lib/db/queries";
import type { DBMessage } from "@/lib/db/schema";
import { ChatSDKError } from "@/lib/errors";
import type { ChatMessage } from "@/lib/types";
import type { AppUsage } from "@/lib/usage";
import { convertToUIMessages, generateUUID } from "@/lib/utils";
import { generateTitleFromUserMessage } from "../../actions";
import { type PostRequestBody, postRequestBodySchema } from "./schema";

/**
 * Converts file parts in messages to text parts that describe the uploaded documents.
 * This allows the AI to know about uploaded files without needing to download them.
 * All file parts are removed to prevent OpenAI from trying to download them.
 */
function convertFilePartsToText(messages: UIMessage[]): UIMessage[] {
  return messages.map((message) => {
    const allFileParts = message.parts.filter((part) => part.type === "file");

    // If no file parts, return message unchanged
    if (allFileParts.length === 0) {
      return message;
    }

    // Get file parts that have documentId for the notice
    const filePartsWithDocId = allFileParts.filter(
      (part) => "documentId" in part && part.documentId
    );

    // Filter out ALL file parts
    const nonFileParts = message.parts.filter((part) => part.type !== "file");

    // If we have files with documentIds, create a notice about them
    if (filePartsWithDocId.length > 0) {
      const fileDescriptions = filePartsWithDocId
        .map((part) => {
          const filePart = part as unknown as {
            type: "file";
            name: string;
            documentId: string;
          };
          return `- Dokument "${filePart.name}" (ID: ${filePart.documentId})`;
        })
        .join("\n");

      const fileNotice = {
        type: "text" as const,
        text: `[Użytkownik przesłał następujący(e) dokument(y):\n${fileDescriptions}\n\nUżyj narzędzia ragSearch, aby znaleźć konkretne informacje (ustaw source na 'case_documents'), lub narzędzia getDocument, aby przeczytać pełną treść dokumentu.]`,
      };

      return {
        ...message,
        parts: [fileNotice, ...nonFileParts],
      } as UIMessage;
    }

    // Files without documentId - just remove them and add a generic notice
    const fileNames = allFileParts
      .map((part) => {
        const filePart = part as unknown as { name?: string };
        return filePart.name || "nieznany plik";
      })
      .join(", ");

    const fileNotice = {
      type: "text" as const,
      text: `[Użytkownik przesłał plik(i): ${fileNames}. UWAGA: Te pliki są nadal przetwarzane i NIE mają jeszcze ID dokumentu. NIE próbuj używać narzędzi getDocument ani ragSearch dla tych plików - zakończą się niepowodzeniem. Poinformuj użytkownika, że pliki są nadal przetwarzane i poproś o chwilę cierpliwości przed ponowną próbą.]`,
    };

    return {
      ...message,
      parts: [fileNotice, ...nonFileParts],
    } as UIMessage;
  });
}

export const maxDuration = 60;

let globalStreamContext: ResumableStreamContext | null = null;

const getTokenlensCatalog = cache(
  async (): Promise<ModelCatalog | undefined> => {
    try {
      return await fetchModels();
    } catch (err) {
      console.warn(
        "TokenLens: catalog fetch failed, using default catalog",
        err
      );
      return; // tokenlens helpers will fall back to defaultCatalog
    }
  },
  ["tokenlens-catalog"],
  { revalidate: 24 * 60 * 60 } // 24 hours
);

export function getStreamContext() {
  if (!globalStreamContext) {
    try {
      globalStreamContext = createResumableStreamContext({
        waitUntil: after,
      });
    } catch (error: any) {
      if (error.message.includes("REDIS_URL")) {
        console.log(
          " > Resumable streams are disabled due to missing REDIS_URL"
        );
      } else {
        console.error(error);
      }
    }
  }

  return globalStreamContext;
}

export async function POST(request: Request) {
  let requestBody: PostRequestBody;

  try {
    const json = await request.json();
    const parseResult = postRequestBodySchema.safeParse(json);
    if (!parseResult.success) {
      console.error("Chat API request validation failed:", {
        errors: parseResult.error.errors,
        receivedBody: JSON.stringify(json, null, 2),
      });
      return new ChatSDKError("bad_request:api").toResponse();
    }
    requestBody = parseResult.data;
  } catch (error) {
    console.error("Chat API request parsing failed:", error);
    return new ChatSDKError("bad_request:api").toResponse();
  }

  try {
    const {
      id,
      message,
      caseId,
    }: {
      id: string;
      message: ChatMessage;
      caseId?: string;
    } = requestBody;

    const session = await auth();

    if (!session?.user) {
      return new ChatSDKError("unauthorized:chat").toResponse();
    }

    const userType: UserType = session.user.type;

    const messageCount = await getMessageCountByUserId({
      id: session.user.id,
      differenceInHours: 24,
    });

    if (messageCount > entitlementsByUserType[userType].maxMessagesPerDay) {
      return new ChatSDKError("rate_limit:chat").toResponse();
    }

    const chat = await getChatById({ id });
    let messagesFromDb: DBMessage[] = [];

    if (chat) {
      if (chat.userId !== session.user.id) {
        return new ChatSDKError("forbidden:chat").toResponse();
      }
      // Only fetch messages if chat already exists
      messagesFromDb = await getMessagesByChatId({ id });

      // If this is the first message and chat has default title, update it
      if (messagesFromDb.length === 0 && chat.title === "Nowy czat") {
        const title = await generateTitleFromUserMessage({
          message,
        });
        await updateChatTitleById({ chatId: id, title });
      }
    } else {
      const title = await generateTitleFromUserMessage({
        message,
      });

      await saveChat({
        id,
        userId: session.user.id,
        title,
        visibility: "private",
        caseId,
      });
      // New chat - no need to fetch messages, it's empty
    }

    const uiMessages = [...convertToUIMessages(messagesFromDb), message];

    const { longitude, latitude, city, country } = geolocation(request);

    const requestHints: RequestHints = {
      longitude,
      latitude,
      city,
      country,
    };

    // Fetch case summary if this chat is associated with a case
    let caseSummary: string | null = null;
    let caseStatus: string | undefined;
    let caseDeadline: Date | null = null;
    let caseRiskScore: number | null = null;
    let caseRiskAssessment: string | null = null;
    let caseType: string | undefined;
    let caseDecisions: Decision[] = [];
    if (caseId) {
      try {
        const caseRecord = await getCaseById(caseId);
        caseSummary = caseRecord?.aiSummary ?? null;
        caseStatus = caseRecord?.status;
        caseDeadline = caseRecord?.deadlineAt ?? null;
        caseRiskScore = caseRecord?.aiRiskScore ?? null;
        caseRiskAssessment = caseRecord?.aiRiskAssessment ?? null;
        caseType = caseRecord?.type;

        // Fetch existing decisions for this case
        caseDecisions = await getDecisionsByCaseId(caseId);
      } catch (error) {
        console.warn(
          `Failed to fetch case summary for caseId ${caseId}:`,
          error
        );
      }
    }

    await saveMessages({
      messages: [
        {
          chatId: id,
          id: message.id,
          role: "user",
          parts: message.parts,
          attachments: [],
          createdAt: new Date(),
        },
      ],
    });

    const streamId = generateUUID();
    await createStreamId({ streamId, chatId: id });

    // Convert file parts to text descriptions so the AI knows about uploaded documents
    const processedMessages = convertFilePartsToText(uiMessages);

    let finalMergedUsage: AppUsage | undefined;

    const stream = createUIMessageStream({
      execute: ({ writer: dataStream }) => {
        // Create user-scoped tools (always available)
        const getDocument = createGetDocumentTool(session.user.id);
        const getSimilarCases = createGetSimilarCasesTool(session.user.id);
        const ragSearch = createRagSearchTool(session.user.id);
        const getDeadlineAlerts = createGetDeadlineAlertsTool(session.user.id);

        // Base tools available in all contexts
        const baseTools = {
          ragSearch,
          getDocument,
          getCourtRuling,
          getSimilarCases,
          getDeadlineAlerts,
        };

        // Case-specific tools (only available when caseId is present)
        if (caseId) {
          const createDecision = createCreateDecisionTool(
            dataStream,
            session.user.id
          );
          const finalizeDecision = createFinalizeDecisionTool(
            session.user.id,
            caseId
          );
          const removeDecision = createRemoveDecisionTool(
            session.user.id,
            caseId
          );
          const setDeadline = createSetDeadlineTool(session.user.id);

          const allTools = {
            ...baseTools,
            createDecision,
            finalizeDecision,
            removeDecision,
            setDeadline,
          };

          const result = streamText({
            model: chatModel,
            system: systemPrompt({
              requestHints,
              caseSummary,
              caseId,
              caseStatus,
              caseDeadline,
              caseRiskScore,
              caseRiskAssessment,
              caseType,
              caseDecisions,
            }),
            messages: convertToModelMessages(processedMessages),
            stopWhen: stepCountIs(5),
            experimental_activeTools: [
              "ragSearch",
              "getDocument",
              "getCourtRuling",
              "getSimilarCases",
              "getDeadlineAlerts",
              "createDecision",
              "finalizeDecision",
              "removeDecision",
              "setDeadline",
            ],
            experimental_transform: smoothStream({ chunking: "word" }),
            tools: allTools,
            experimental_telemetry: {
              isEnabled: isProductionEnvironment,
              functionId: "stream-text",
            },
            onFinish: async ({ usage }) => {
              try {
                const providers = await getTokenlensCatalog();
                const modelId = chatModel.modelId;
                if (!modelId) {
                  finalMergedUsage = usage;
                  dataStream.write({
                    type: "data-usage",
                    data: finalMergedUsage,
                  });
                  return;
                }

                if (!providers) {
                  finalMergedUsage = usage;
                  dataStream.write({
                    type: "data-usage",
                    data: finalMergedUsage,
                  });
                  return;
                }

                const summary = getUsage({ modelId, usage, providers });
                finalMergedUsage = {
                  ...usage,
                  ...summary,
                  modelId,
                } as AppUsage;
                dataStream.write({
                  type: "data-usage",
                  data: finalMergedUsage,
                });
              } catch (err) {
                console.warn("TokenLens enrichment failed", err);
                finalMergedUsage = usage;
                dataStream.write({
                  type: "data-usage",
                  data: finalMergedUsage,
                });
              }
            },
          });

          result.consumeStream();

          dataStream.merge(
            result.toUIMessageStream({
              sendReasoning: true,
            })
          );
        } else {
          // Global chat - only base tools available
          const result = streamText({
            model: chatModel,
            system: systemPrompt({
              requestHints,
              caseSummary,
              caseId,
              caseStatus,
              caseDeadline,
              caseRiskScore,
              caseRiskAssessment,
              caseType,
              caseDecisions,
            }),
            messages: convertToModelMessages(processedMessages),
            stopWhen: stepCountIs(5),
            experimental_activeTools: [
              "ragSearch",
              "getDocument",
              "getCourtRuling",
              "getSimilarCases",
              "getDeadlineAlerts",
            ],
            experimental_transform: smoothStream({ chunking: "word" }),
            tools: baseTools,
            experimental_telemetry: {
              isEnabled: isProductionEnvironment,
              functionId: "stream-text",
            },
            onFinish: async ({ usage }) => {
              try {
                const providers = await getTokenlensCatalog();
                const modelId = chatModel.modelId;
                if (!modelId) {
                  finalMergedUsage = usage;
                  dataStream.write({
                    type: "data-usage",
                    data: finalMergedUsage,
                  });
                  return;
                }

                if (!providers) {
                  finalMergedUsage = usage;
                  dataStream.write({
                    type: "data-usage",
                    data: finalMergedUsage,
                  });
                  return;
                }

                const summary = getUsage({ modelId, usage, providers });
                finalMergedUsage = {
                  ...usage,
                  ...summary,
                  modelId,
                } as AppUsage;
                dataStream.write({
                  type: "data-usage",
                  data: finalMergedUsage,
                });
              } catch (err) {
                console.warn("TokenLens enrichment failed", err);
                finalMergedUsage = usage;
                dataStream.write({
                  type: "data-usage",
                  data: finalMergedUsage,
                });
              }
            },
          });

          result.consumeStream();

          dataStream.merge(
            result.toUIMessageStream({
              sendReasoning: true,
            })
          );
        }
      },
      generateId: generateUUID,
      onFinish: async ({ messages }) => {
        await saveMessages({
          messages: messages.map((currentMessage) => ({
            id: currentMessage.id,
            role: currentMessage.role,
            parts: currentMessage.parts,
            createdAt: new Date(),
            attachments: [],
            chatId: id,
          })),
        });

        if (finalMergedUsage) {
          try {
            await updateChatLastContextById({
              chatId: id,
              context: finalMergedUsage,
            });
          } catch (err) {
            console.warn("Unable to persist last usage for chat", id, err);
          }
        }
      },
      onError: () => {
        return "Oops, an error occurred!";
      },
    });

    // const streamContext = getStreamContext();

    // if (streamContext) {
    //   return new Response(
    //     await streamContext.resumableStream(streamId, () =>
    //       stream.pipeThrough(new JsonToSseTransformStream())
    //     )
    //   );
    // }

    return new Response(stream.pipeThrough(new JsonToSseTransformStream()));
  } catch (error) {
    const vercelId = request.headers.get("x-vercel-id");

    if (error instanceof ChatSDKError) {
      return error.toResponse();
    }

    console.error("Unhandled error in chat API:", error, { vercelId });
    return new ChatSDKError("offline:chat").toResponse();
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return new ChatSDKError("bad_request:api").toResponse();
  }

  const session = await auth();

  if (!session?.user) {
    return new ChatSDKError("unauthorized:chat").toResponse();
  }

  const chat = await getChatById({ id });

  if (chat?.userId !== session.user.id) {
    return new ChatSDKError("forbidden:chat").toResponse();
  }

  const deletedChat = await deleteChatById({ id });

  return Response.json(deletedChat, { status: 200 });
}
