"use client";

import type { ToolUIPart } from "ai";
import {
  CalendarClockIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  CircleIcon,
  ClockIcon,
  FileCheckIcon,
  FileSearchIcon,
  FileTextIcon,
  FolderSearchIcon,
  GavelIcon,
  Trash2Icon,
  WrenchIcon,
  XCircleIcon,
} from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { CodeBlock } from "./code-block";

export type ToolProps = ComponentProps<typeof Collapsible>;

export const Tool = ({ className, ...props }: ToolProps) => (
  <Collapsible
    className={cn("not-prose mb-4 w-full rounded-md border", className)}
    {...props}
  />
);

export type ToolHeaderProps = {
  type: ToolUIPart["type"];
  state: ToolUIPart["state"];
  className?: string;
};

/**
 * Get user-friendly tool name and icon
 */
const getToolInfo = (type: ToolUIPart["type"]) => {
  const toolMap: Record<string, { name: string; icon: ReactNode }> = {
    "tool-ragSearch": {
      name: "Przeszukiwanie bazy wiedzy",
      icon: <FileSearchIcon className="size-4 shrink-0 text-emerald-500" />,
    },
    "tool-getDocument": {
      name: "Pobieranie dokumentu",
      icon: <FileTextIcon className="size-4 shrink-0 text-green-500" />,
    },
    "tool-getCourtRuling": {
      name: "Pobieranie orzeczenia",
      icon: <GavelIcon className="size-4 shrink-0 text-emerald-500" />,
    },
    "tool-createDecision": {
      name: "Tworzenie draftu decyzji",
      icon: <FileCheckIcon className="size-4 shrink-0 text-purple-500" />,
    },
    "tool-finalizeDecision": {
      name: "Finalizacja decyzji",
      icon: <FileCheckIcon className="size-4 shrink-0 text-emerald-500" />,
    },
    "tool-removeDecision": {
      name: "Usuwanie decyzji",
      icon: <Trash2Icon className="size-4 shrink-0 text-red-500" />,
    },
    "tool-getSimilarCases": {
      name: "Wyszukiwanie podobnych spraw",
      icon: <FolderSearchIcon className="size-4 shrink-0 text-indigo-500" />,
    },
    "tool-setDeadline": {
      name: "Ustawianie terminu sprawy",
      icon: <CalendarClockIcon className="size-4 shrink-0 text-emerald-500" />,
    },
  };

  return (
    toolMap[type] ?? {
      name: type.replace("tool-", ""),
      icon: <WrenchIcon className="size-4 shrink-0 text-muted-foreground" />,
    }
  );
};

const getStatusBadge = (status: ToolUIPart["state"]) => {
  const labels = {
    "input-streaming": "Oczekuje",
    "input-available": "Uruchomione",
    "output-available": "Ukończone",
    "output-error": "Błąd",
  } as const;

  const icons = {
    "input-streaming": <CircleIcon className="size-4" />,
    "input-available": <ClockIcon className="size-4 animate-pulse" />,
    "output-available": <CheckCircleIcon className="size-4 text-green-600" />,
    "output-error": <XCircleIcon className="size-4 text-red-600" />,
  } as const;

  return (
    <Badge
      className="flex items-center gap-1 rounded-full text-xs"
      variant="secondary"
    >
      {icons[status]}
      <span>{labels[status]}</span>
    </Badge>
  );
};

export const ToolHeader = ({
  className,
  type,
  state,
  ...props
}: ToolHeaderProps) => {
  const toolInfo = getToolInfo(type);

  return (
    <CollapsibleTrigger
      className={cn(
        "flex w-full min-w-0 items-center justify-between gap-2 p-3",
        className
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {toolInfo.icon}
        <span className="truncate font-medium text-sm">{toolInfo.name}</span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {getStatusBadge(state)}
        <ChevronDownIcon className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
      </div>
    </CollapsibleTrigger>
  );
};

export type ToolContentProps = ComponentProps<typeof CollapsibleContent>;

export const ToolContent = ({ className, ...props }: ToolContentProps) => (
  <CollapsibleContent
    className={cn(
      "data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-top-2 data-[state=open]:slide-in-from-top-2 text-popover-foreground outline-hidden data-[state=closed]:animate-out data-[state=open]:animate-in",
      className
    )}
    {...props}
  />
);

export type ToolInputProps = ComponentProps<"div"> & {
  input: ToolUIPart["input"];
};

export const ToolInput = ({ className, input, ...props }: ToolInputProps) => (
  <div className={cn("space-y-2 overflow-hidden p-4", className)} {...props}>
    <h4 className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
      Parametry
    </h4>
    <div className="rounded-md bg-muted/50">
      <CodeBlock code={JSON.stringify(input, null, 2)} language="json" />
    </div>
  </div>
);

export type ToolOutputProps = ComponentProps<"div"> & {
  output: ReactNode;
  errorText: ToolUIPart["errorText"];
};

export const ToolOutput = ({
  className,
  output,
  errorText,
  ...props
}: ToolOutputProps) => {
  if (!(output || errorText)) {
    return null;
  }

  return (
    <div className={cn("space-y-2 p-4", className)} {...props}>
      <h4 className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
        {errorText ? "Błąd" : "Wynik"}
      </h4>
      <div
        className={cn(
          "overflow-x-auto rounded-md text-xs [&_table]:w-full",
          errorText
            ? "bg-destructive/10 text-destructive"
            : "bg-muted/50 text-foreground"
        )}
      >
        {errorText && <div>{errorText}</div>}
        {output && <div>{output}</div>}
      </div>
    </div>
  );
};
