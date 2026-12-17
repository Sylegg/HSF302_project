import { api } from './tv2';

export type AiChatRole = 'user' | 'assistant';

export type AiChatMessage = {
  role: AiChatRole;
  content: string;
};

export type AiChatResponse = {
  reply: string;
  source: 'gemini' | 'courtline' | 'assistant_fallback';
  suggestions: string[];
  action?: 'tournaments' | null;
};

export function sendAiChat(message: string, history: AiChatMessage[]) {
  return api<AiChatResponse>('/ai/chat', 'POST', { message, history });
}
