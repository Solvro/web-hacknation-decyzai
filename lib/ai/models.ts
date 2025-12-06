export const DEFAULT_CHAT_MODEL: string = "gpt-4o-mini";

export type ChatModel = {
  id: string;
  name: string;
  description: string;
};

export const chatModels: ChatModel[] = [
  {
    id: "gpt-4o-mini",
    name: "GPT-4o Mini",
    description: "Fast and efficient model for most tasks",
  },
];
