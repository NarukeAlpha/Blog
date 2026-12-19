import { Button } from "@studio/components/ui/button";
import { actions } from "./formatting";

interface ToolbarProps {
  onInsert: (before: string, after?: string) => void;
  disabled: boolean;
}

export function Toolbar({ onInsert, disabled }: ToolbarProps) {
  return (
    <div className="flex flex-wrap gap-0.5">
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <Button
            key={action.label}
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            disabled={disabled}
            onClick={() => onInsert(action.before, action.after)}
            aria-label={action.label}
            title={action.key ? `${action.label} (⌘ / Ctrl + ${action.key.toUpperCase()})` : action.label}
          >
            <Icon className="h-3.5 w-3.5" />
          </Button>
        );
      })}
    </div>
  );
}
