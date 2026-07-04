import React, { useEffect, useRef, useState, useCallback } from "react";
import { io } from "socket.io-client";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:4000";
const TYPING_IDLE_MS = 1500;

/**
 * ChatWidget
 * -----------------------------------------------------------------
 * A floating, launcher-triggered support chat widget.
 *
 * Props:
 *  - roomId:   which support room/thread to join (defaults to a demo room)
 *  - name:     display name for this client
 *  - role:     "visitor" | "agent" — changes bubble alignment/labels
 */
export default function ChatWidget({
  roomId = "demo-room",
  name = "You",
  role = "visitor",
}) {
  const [open, setOpen] = useState(false);
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [typingNames, setTypingNames] = useState([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [unread, setUnread] = useState(0);

  const socketRef = useRef(null);
  const scrollRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);

  // ---- Connect once on mount -------------------------------------------
  useEffect(() => {
    const socket = io(SOCKET_URL, { autoConnect: true });
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("join_room", { roomId, name, role });
    });

    socket.on("disconnect", () => setConnected(false));

    socket.on("room_history", (history) => setMessages(history));

    socket.on("receive_message", (message) => {
      setMessages((prev) => [...prev, message]);
      setOpen((currentlyOpen) => {
        if (!currentlyOpen && message.senderId !== socket.id) {
          setUnread((u) => u + 1);
        }
        return currentlyOpen;
      });
    });

    socket.on("typing_update", ({ typingNames }) => setTypingNames(typingNames));

    socket.on("online_count", ({ count }) => setOnlineCount(count));

    socket.on("presence", ({ type, name: who, role: whoRole }) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `sys_${Date.now()}_${Math.random()}`,
          system: true,
          text:
            type === "joined"
              ? `${who} (${whoRole}) joined the chat`
              : `${who} (${whoRole}) left the chat`,
          timestamp: Date.now(),
        },
      ]);
    });

    return () => {
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  // ---- Auto-scroll to newest message -------------------------------------
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, typingNames, open]);

  // ---- Clear unread badge when opened -------------------------------------
  useEffect(() => {
    if (open) setUnread(0);
  }, [open]);

  // ---- Typing lifecycle ----------------------------------------------------
  const stopTyping = useCallback(() => {
    if (isTypingRef.current) {
      isTypingRef.current = false;
      socketRef.current?.emit("typing_stop", { roomId });
    }
  }, [roomId]);

  const handleDraftChange = (e) => {
    const value = e.target.value;
    setDraft(value);

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socketRef.current?.emit("typing_start", { roomId });
    }

    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(stopTyping, TYPING_IDLE_MS);
  };

  const sendMessage = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;

    socketRef.current?.emit("send_message", { roomId, text });
    setDraft("");
    clearTimeout(typingTimeoutRef.current);
    stopTyping();
  };

  const othersTyping = typingNames.filter((n) => n !== name);

  return (
    <div className="fixed bottom-5 right-5 z-50 font-body">
      {open && (
        <div className="mb-3 flex h-[520px] w-[360px] flex-col overflow-hidden rounded-2xl border border-harbor-deep/10 bg-white shadow-2xl animate-pop">
          {/* Header */}
          <div className="relative bg-harbor-deep px-4 py-3.5 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-harbor-tide font-display text-sm font-semibold">
                  SA
                </div>
                <div>
                  <p className="font-display text-sm font-semibold leading-tight">
                    Support
                  </p>
                  <p className="flex items-center gap-1.5 text-[11px] text-white/70">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        connected ? "bg-harbor-ok" : "bg-white/40"
                      }`}
                    />
                    {connected
                      ? `Online · ${onlineCount} in chat`
                      : "Connecting…"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label="Minimize chat"
                className="rounded-md p-1 text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M6 6l12 12M18 6L6 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
            {/* Signature: amber "beam" sweep under the header, only when live */}
            <div className="absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-white/10">
              <div className="h-full w-1/3 origin-left animate-beam bg-harbor-beam" />
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="chat-scroll flex-1 space-y-2.5 overflow-y-auto bg-harbor-mist px-3.5 py-4"
          >
            {messages.length === 0 && (
              <p className="pt-8 text-center text-xs text-harbor-deep/40">
                Say hello — a support agent will jump in shortly.
              </p>
            )}

            {messages.map((m) =>
              m.system ? (
                <p
                  key={m.id}
                  className="py-1 text-center text-[11px] text-harbor-deep/40"
                >
                  {m.text}
                </p>
              ) : (
                <MessageBubble
                  key={m.id}
                  message={m}
                  isOwn={m.senderId === socketRef.current?.id}
                />
              )
            )}

            {othersTyping.length > 0 && <TypingIndicator names={othersTyping} />}
          </div>

          {/* Composer */}
          <form
            onSubmit={sendMessage}
            className="flex items-center gap-2 border-t border-harbor-deep/10 bg-white p-2.5"
          >
            <input
              value={draft}
              onChange={handleDraftChange}
              onBlur={stopTyping}
              placeholder="Type a message…"
              className="flex-1 rounded-full border border-harbor-deep/10 bg-harbor-mist px-3.5 py-2 text-sm text-harbor-deep placeholder:text-harbor-deep/40 focus:outline-none focus:ring-2 focus:ring-harbor-tide/40"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-harbor-deep text-white transition disabled:opacity-30"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M3 11l18-7-7 18-2.5-7.5L3 11z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </form>
        </div>
      )}

      {/* Launcher */}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close chat" : "Open chat"}
        className="relative flex h-14 w-14 items-center justify-center rounded-full bg-harbor-deep text-white shadow-xl transition hover:scale-105 active:scale-95"
      >
        {open ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path
              d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8A2.5 2.5 0 0 1 17.5 16H9l-4.5 4v-4h-.01A2.5 2.5 0 0 1 4 13.5v-8z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        )}

        {!open && unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-harbor-beam px-1 text-[11px] font-semibold text-harbor-deep">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
    </div>
  );
}

function MessageBubble({ message, isOwn }) {
  const time = new Date(message.timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[78%] ${isOwn ? "items-end" : "items-start"} flex flex-col gap-0.5`}>
        {!isOwn && (
          <span className="px-1 text-[11px] font-medium text-harbor-deep/50">
            {message.senderName}
          </span>
        )}
        <div
          className={`rounded-2xl px-3.5 py-2 text-sm leading-snug shadow-sm ${
            isOwn
              ? "rounded-br-sm bg-harbor-deep text-white"
              : "rounded-bl-sm bg-white text-harbor-deep"
          }`}
        >
          {message.text}
        </div>
        <span className="px-1 text-[10px] text-harbor-deep/35">{time}</span>
      </div>
    </div>
  );
}

function TypingIndicator({ names }) {
  const label =
    names.length === 1 ? `${names[0]} is typing` : `${names.length} people are typing`;

  return (
    <div className="flex items-center gap-2 px-1">
      <div className="flex items-center gap-1 rounded-full bg-white px-3 py-2 shadow-sm">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1.5 w-1.5 animate-bounce rounded-full bg-harbor-beam"
            style={{ animationDelay: `${i * 0.12}s` }}
          />
        ))}
      </div>
      <span className="text-[11px] text-harbor-deep/45">{label}</span>
    </div>
  );
}
