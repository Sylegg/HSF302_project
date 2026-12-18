import { api } from './tv2';

export type AiChatRole = 'user' | 'assistant';

export type AiChatMessage = {
  role: AiChatRole;
  content: string;
};

export type AiChatResponse = {
  reply: string;
  source: 'gemini' | 'assistant_fallback';
  suggestions: string[];
};

export function sendAiChat(message: string, history: AiChatMessage[]) {
  return api<AiChatResponse>('/ai/chat', 'POST', { message, history });
}
