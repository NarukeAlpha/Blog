import { estimateReadingTimeMinutes, stripMarkdown } from "@shared/site";

interface WordCountProps {
  text: string;
}

export function WordCount({ text }: WordCountProps) {
  const words = stripMarkdown(text).split(/\s+/).filter(Boolean).length;
  const minutes = estimateReadingTimeMinutes(text);

  return (
    <div className="flex items-center gap-3 text-xs tabular-nums text-muted-foreground">
      <span>{words} {words === 1 ? "word" : "words"}</span>
      {words > 0 && <span>{minutes} min read</span>}
    </div>
  );
}
