import { memo, useCallback, useDeferredValue, useRef, useState } from "react";
import { Group as PanelGroup, Panel, Separator as PanelResizeHandle } from "react-resizable-panels";
import { Columns2, Eye, PenLine } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@studio/components/ui/button";
import { actions } from "./formatting";
import { Toolbar } from "./toolbar";
import { WordCount } from "./word-count";

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}

const modes = [
  { label: "Write", icon: PenLine },
  { label: "Split", icon: Columns2 },
  { label: "Preview", icon: Eye }
] as const;

const MarkdownPreview = memo(function MarkdownPreview({ text }: { text: string }) {
  if (!text.trim()) {
    return <p className="text-sm text-muted-foreground/50">Preview will appear here...</p>;
  }

  return (
    <div className="ink-prose text-base leading-7 [overflow-wrap:anywhere] [&_h1]:text-3xl [&_h2]:text-2xl [&_h3]:text-xl [&_ol]:list-decimal [&_ul]:list-disc">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
        a: ({ children, href }) => <span className="text-primary underline" title={href}>{children}</span>
      }}>{text}</ReactMarkdown>
    </div>
  );
});

export function MarkdownEditor({ value, onChange, disabled }: MarkdownEditorProps) {
  const [mode, setMode] = useState<typeof modes[number]["label"]>("Write");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const deferredValue = useDeferredValue(value);

  const handleInsert = useCallback((before: string, after = "") => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end);
    const replacement = `${before}${selected || "text"}${after}`;
    const next = value.slice(0, start) + replacement + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + before.length;
      const cursorEnd = cursorPos + (selected || "text").length;
      el.setSelectionRange(cursorPos, cursorEnd);
    });
  }, [value, onChange]);

  return (
    <div className="flex min-h-52 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-card/70">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        {mode !== "Preview" && <Toolbar onInsert={handleInsert} disabled={disabled} />}
        <div role="group" aria-label="Editor view" className="ml-auto flex rounded-xl bg-muted/50 p-0.5">
          {modes.map(({ label, icon: Icon }) => (
            <Button
              key={label}
              type="button"
              aria-pressed={mode === label}
              aria-label={label}
              title={label}
              size="sm"
              className="h-7 gap-1.5 px-2 text-xs"
              variant={mode === label ? "secondary" : "ghost"}
              onClick={() => setMode(label)}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{label}</span>
            </Button>
          ))}
        </div>
      </div>

      <PanelGroup
        orientation="horizontal"
        className="min-h-0 flex-1"
      >
        {mode !== "Preview" && <Panel id="write" minSize="25%" className="min-w-0">
          <textarea
            ref={textareaRef}
            className="mx-auto block h-full w-full max-w-[78ch] resize-none bg-transparent px-6 py-5 text-base leading-7 text-foreground caret-primary placeholder:text-muted-foreground focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring/40"
            placeholder="Write your post in Markdown..."
            aria-label="Post body"
            value={value}
            disabled={disabled}
            onKeyDown={(event) => {
              if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.nativeEvent.isComposing) return;
              const action = actions.find(({ key }) => key === event.key.toLowerCase());
              if (!action) return;
              event.preventDefault();
              handleInsert(action.before, action.after);
            }}
            onChange={(e) => onChange(e.target.value)}
          />
        </Panel>}
        {mode === "Split" && <PanelResizeHandle className="w-px bg-border hover:bg-accent/40 transition-colors" />}
        {mode !== "Write" && <Panel id="preview" minSize="25%" className="min-w-0">
          <div className="mx-auto h-full max-w-[78ch] overflow-y-auto px-6 py-5">
            <MarkdownPreview text={deferredValue} />
          </div>
        </Panel>}
      </PanelGroup>
      <div className="flex justify-end border-t border-border px-4 py-2">
        <WordCount text={deferredValue} />
      </div>
    </div>
  );
}
