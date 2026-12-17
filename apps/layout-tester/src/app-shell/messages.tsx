export interface Message {
  kind: "problem" | "info";
  text: string;
}

export const problem = (text: string): Message => ({ kind: "problem", text });

export const reasonOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

interface MessagesProps {
  messages: readonly Message[];
  onDismiss: (message: Message) => void;
}

export function Messages({ messages, onDismiss }: Readonly<MessagesProps>) {
  return (
    <>
      {messages.map((message) => (
        <div
          key={message.text}
          class={`message ${message.kind}`}
          role={message.kind === "problem" ? "alert" : "status"}
        >
          {message.text}
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => {
              onDismiss(message);
            }}
          >
            ×
          </button>
        </div>
      ))}
    </>
  );
}
