import React from "react";
import { LockKeyhole, MessageSquareMore, Sparkles } from "lucide-react";
export const NoChatSelected = () => {
  return (
    <div className="chat-empty-state chat-empty-state--welcome">
      <div className="max-w-md">
        <div className="chat-empty-icon">
          <MessageSquareMore size={60} strokeWidth={1.8} />
        </div>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold tracking-wide text-accent">
          <Sparkles size={13} />
          YOUR SPACE, YOUR PEOPLE
        </div>
        {/* <h1 className="mb-3 text-3xl font-semibold tracking-tight text-text">
          Make room for a good conversation.
        </h1> */}
        <p className="mx-auto max-w-sm text-sm leading-6 text-muted">
          Choose someone from your conversations and pick up right where you left off.
        </p>
        <div className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-muted">
          <LockKeyhole size={16} className="text-accent" />
          Private conversations, protected end-to-end
        </div>
      </div>
    </div>
  );
};


