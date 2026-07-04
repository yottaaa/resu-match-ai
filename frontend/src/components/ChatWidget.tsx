import {
  type SubmitEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChatMarkdown } from '@/components/ChatMarkdown';

export interface ChatMessage {
  sender: 'user' | 'bot' | 'system';
  text: string;
  timestamp: Date;
}

const SESSION_STORAGE_KEY = 'resu_match_chat_session_id';
const MESSAGES_STORAGE_KEY = 'resu_match_chat_messages';

const FALLBACK_ERROR =
  "Sorry, I'm having trouble connecting right now. Please try again later.";

function loadStoredMessages(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(MESSAGES_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw) as Array<{
      sender: ChatMessage['sender'];
      text: string;
      timestamp: string;
    }>;

    return parsed.map((message) => ({
      ...message,
      timestamp: new Date(message.timestamp),
    }));
  } catch {
    return [];
  }
}

function resolveSessionId(userId?: string): string {
  const existing = sessionStorage.getItem(SESSION_STORAGE_KEY);
  if (existing) return existing;

  const sessionId = userId ?? crypto.randomUUID();
  sessionStorage.setItem(SESSION_STORAGE_KEY, sessionId);
  return sessionId;
}

export function ChatWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadStoredMessages());
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSessionId(resolveSessionId(user?.id));
  }, [user?.id]);

  useEffect(() => {
    sessionStorage.setItem(
      MESSAGES_STORAGE_KEY,
      JSON.stringify(
        messages.map((message) => ({
          ...message,
          timestamp: message.timestamp.toISOString(),
        })),
      ),
    );
  }, [messages]);

  useEffect(() => {
    if (!open) return;
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, loading, open]);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  const appendMessage = useCallback((message: ChatMessage) => {
    setMessages((current) => [...current, message]);
  }, []);

  const sendMessage = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || loading || !sessionId) return;

    setInput('');
    appendMessage({
      sender: 'user',
      text: trimmed,
      timestamp: new Date(),
    });
    setLoading(true);

    try {
      const { text } = await api.sendChatMessage(trimmed, sessionId);
      appendMessage({
        sender: 'bot',
        text,
        timestamp: new Date(),
      });
    } catch {
      appendMessage({
        sender: 'system',
        text: FALLBACK_ERROR,
        timestamp: new Date(),
      });
    } finally {
      setLoading(false);
    }
  }, [appendMessage, input, loading, sessionId]);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    void sendMessage();
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3">
      {open && (
        <div className="flex h-[28rem] w-[22rem] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl sm:w-96">
          <div className="flex items-center justify-between border-b border-border bg-primary px-4 py-3 text-primary-foreground">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              <div>
                <p className="text-sm font-semibold">ResuMatch Assistant</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 transition-colors hover:bg-primary-foreground/10"
              aria-label="Close chat"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Ask about open roles, application status, or interview tips.
              </p>
            )}

            {messages.map((message, index) => (
              <div
                key={`${message.timestamp.toISOString()}-${index}`}
                className={cn(
                  'rounded-lg px-3 py-2 text-sm',
                  message.sender === 'user' && 'ml-auto max-w-[85%] bg-primary text-primary-foreground',
                  message.sender === 'bot' && 'max-w-full bg-muted text-foreground',
                  message.sender === 'system' && 'max-w-[85%] bg-red-50 text-destructive',
                )}
              >
                {message.sender === 'bot' ? (
                  <ChatMarkdown content={message.text} />
                ) : (
                  message.text
                )}
              </div>
            ))}

            {loading && (
              <div className="max-w-[85%] rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
                <span className="inline-flex gap-1">
                  <span className="animate-pulse">.</span>
                  <span className="animate-pulse [animation-delay:150ms]">.</span>
                  <span className="animate-pulse [animation-delay:300ms]">.</span>
                </span>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="border-t border-border p-3">
            <div className="flex gap-2">
              <Input
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Type your message..."
                disabled={loading}
                className="flex-1"
              />
              <Button
                type="submit"
                className="h-10 w-10 shrink-0 px-0"
                disabled={loading || input.trim() === ''}
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </form>
        </div>
      )}

      <Button
        type="button"
        className="h-14 w-14 shrink-0 rounded-full bg-primary p-0 text-white shadow-lg hover:bg-primary/90"
        onClick={() => setOpen((current) => !current)}
        aria-label={open ? 'Close chat widget' : 'Open chat widget'}
      >
        {open ? (
          <X className="h-6 w-6 text-white" strokeWidth={2} />
        ) : (
          <MessageSquare className="h-6 w-6 text-white" strokeWidth={2} />
        )}
      </Button>
    </div>
  );
}
