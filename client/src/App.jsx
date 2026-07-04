import React from "react";
import ChatWidget from "./ChatWidget.jsx";

export default function App() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 to-slate-200">
      <header className="border-b border-slate-200 bg-white px-8 py-5">
        <p className="font-display text-lg font-semibold text-harbor-deep">
          Harbor
        </p>
      </header>

      <main className="mx-auto max-w-3xl px-8 py-16">
        <h1 className="font-display text-3xl font-semibold text-harbor-deep">
          Chat widget demo
        </h1>
        <p className="mt-3 max-w-xl text-slate-600">
          Open the widget in the corner and, in a second browser tab pointed
          at the same URL, send a message. You should see it arrive instantly,
          along with a typing indicator while the other tab is composing a
          reply.
        </p>
        <p className="mt-2 max-w-xl text-sm text-slate-500">
          Both tabs join the same room ({" "}
          <code className="rounded bg-slate-200 px-1.5 py-0.5">demo-room</code>
          ) by default — open one as a visitor and edit the{" "}
          <code className="rounded bg-slate-200 px-1.5 py-0.5">role</code>{" "}
          prop to "agent" in the other to see both sides.
        </p>
      </main>

      <ChatWidget roomId="demo-room" name="You" role="visitor" />
    </div>
  );
}
