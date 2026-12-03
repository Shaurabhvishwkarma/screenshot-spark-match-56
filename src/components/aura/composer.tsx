import { useEffect, useRef } from "react";
import type { ChatStatus } from "ai";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";

type Props = {
  onSend: (text: string) => void;
  placeholder: string;
  status?: ChatStatus;
  onStop?: () => void;
  disabled?: boolean;
  /** Changes whenever the composer should take focus again. */
  focusKey?: string;
};

export function Composer({ onSend, placeholder, status, onStop, disabled, focusKey }: Props) {
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    wrap.current?.querySelector("textarea")?.focus();
  }, [focusKey, status]);

  return (
    <div ref={wrap}>
      <PromptInput
        onSubmit={({ text }) => {
          const value = text.trim();
          if (value) onSend(value);
        }}
      >
        <PromptInputTextarea placeholder={placeholder} autoFocus />
        <PromptInputFooter className="justify-end">
          <PromptInputSubmit
            {...(status ? { status } : {})}
            {...(onStop ? { onStop } : {})}
            disabled={disabled ?? false}
          />
        </PromptInputFooter>
      </PromptInput>
    </div>
  );
}
