export interface ChatMessageRequest {
  message: string;
  sessionId: string;
}

export interface ChatMessageResponse {
  text: string;
  sessionId: string;
}

export interface N8nChatWebhookPayload {
  chatInput: string;
  sessionId: string;
}

export interface N8nChatWebhookResponse {
  data: Array<{ output: string }> | { output: string };
}
