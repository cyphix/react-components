"use client";

import {
  CircleCheck, CircleMinus, CircleX, Clock, LoaderCircle, OctagonX,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CodeBlock, CodeBlockContent } from "@/components/ui/code-block";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Trace, TraceIcon, TraceLine, TraceTitle } from "@/components/ui/trace";

export type TaskRunStatus = "queued" | "running" | "succeeded" | "failed" | "stopped" | "canceled";

export interface TaskRunItem {
  id: number;
  task: string;
  status: TaskRunStatus;
  dryRun?: boolean;
  queuedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  progressDone: number;
  progressTotal: number;
  summary: readonly { key: string; value: number }[];
  error: string | null;
  lines: readonly string[];
}

export type TaskRunAction = "Stop" | "Cancel" | "Remove";

export interface TaskRunCardProps {
  run: TaskRunItem;
  onRunAction: (id: TaskRunItem["id"], action: TaskRunAction) => void | Promise<unknown>;
}

export interface TaskRunsProps extends Pick<TaskRunCardProps, "onRunAction"> {
  title: string;
  runs?: readonly TaskRunItem[];
  loading?: boolean;
  error?: string;
  onClearFinished: () => void | Promise<unknown>;
  children?: ReactNode;
}

const statusIcons = {
  queued: Clock,
  running: LoaderCircle,
  succeeded: CircleCheck,
  failed: CircleX,
  stopped: OctagonX,
  canceled: CircleMinus,
} satisfies Record<TaskRunStatus, typeof Clock>;

const traceStatuses: Record<TaskRunStatus, "pending" | "running" | "error" | undefined> = {
  queued: "pending",
  running: "running",
  succeeded: undefined,
  failed: "error",
  stopped: undefined,
  canceled: undefined,
};

function runAction(status: TaskRunStatus): TaskRunAction {
  if (status === "running") return "Stop";
  if (status === "queued") return "Cancel";
  return "Remove";
}

function formatTime(value: string | null) {
  return value ? <time dateTime={value}>{new Date(value).toLocaleString()}</time> : "—";
}

function useTaskRunAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function submit(action: () => void | Promise<unknown>, errorMessage: string) {
    setPending(true);
    setError(undefined);
    try {
      await action();
    } catch {
      setError(errorMessage);
    } finally {
      setPending(false);
    }
  }

  return { pending, error, submit };
}

export function TaskRunCard({ run, onRunAction }: TaskRunCardProps) {
  const { pending, error, submit } = useTaskRunAction();
  const action = runAction(run.status);
  const StatusIcon = statusIcons[run.status];
  const percent = run.progressTotal > 0
    ? Math.min(100, Math.max(0, Math.round((run.progressDone / run.progressTotal) * 100)))
    : null;
  const duration = run.startedAt
    ? `${Math.max(0, ((run.finishedAt ? Date.parse(run.finishedAt) : Date.now()) - Date.parse(run.startedAt)) / 1000).toFixed(1)}s`
    : "—";

  return (
    <Card className="w-full min-w-0">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>{run.task}</CardTitle>
          <span className="text-muted-foreground">#{run.id}</span>
          <Trace className="w-auto">
            <TraceLine status={traceStatuses[run.status]} className="data-[status=pending]:text-foreground">
              <TraceIcon>
                <StatusIcon className={run.status === "running" ? "motion-safe:animate-spin" : undefined} />
              </TraceIcon>
              <TraceTitle>{run.status}</TraceTitle>
            </TraceLine>
          </Trace>
          {run.dryRun && <Badge variant="outline">dry run</Badge>}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger
                render={<button type="button" disabled={pending} />}
                className={buttonVariants({ className: "ml-auto", variant: "outline" })}
                onClick={() => void submit(
                  () => onRunAction(run.id, action),
                  `Failed to ${action.toLowerCase()} run`,
                )}
              >
                {action}
              </TooltipTrigger>
              <TooltipContent>{action} run #{run.id}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-muted-foreground text-sm">
          Queued: {formatTime(run.queuedAt)} · Started: {formatTime(run.startedAt)} ·
          Finished: {formatTime(run.finishedAt)} · Duration: {duration}
        </p>
        {(percent !== null || run.status === "running") && (
          <div>
            {percent === null
              ? <p className="text-muted-foreground text-sm">Progress unknown</p>
              : <p className="text-sm">{percent}% ({run.progressDone}/{run.progressTotal})</p>}
            <Progress aria-label="Task progress" value={percent} />
          </div>
        )}
        {run.summary.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {run.summary.map(({ key, value }) => (
              <Badge key={key} variant="secondary">{key}: {value}</Badge>
            ))}
          </div>
        )}
        {run.error && <p className="text-destructive text-sm">{run.error}</p>}
        {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
        <Collapsible>
          <CollapsibleTrigger render={<Button type="button" variant="ghost" size="sm" />}>
            Output ({run.lines.length})
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CodeBlock size="sm">
              <CodeBlockContent aria-label="Task output" className="max-h-48" wrap>
                {run.lines.join("\n") || "(no output)"}
              </CodeBlockContent>
            </CodeBlock>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
}

export function TaskRuns({
  title,
  runs = [],
  loading,
  error,
  onClearFinished,
  onRunAction,
  children,
}: TaskRunsProps) {
  const clear = useTaskRunAction();

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-bold text-2xl">{title}</h1>
        <Button
          type="button"
          variant="outline"
          disabled={clear.pending || !runs.some((run) => runAction(run.status) === "Remove")}
          onClick={() => void clear.submit(onClearFinished, "Failed to clear finished runs")}
        >
          Clear finished
        </Button>
      </div>
      {children}
      {clear.error && <p role="alert" className="text-destructive">{clear.error}</p>}
      {loading && <p role="status">Loading runs…</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {!loading && !error && runs.length === 0 && (
        <Empty><EmptyTitle>No runs yet</EmptyTitle></Empty>
      )}
      {runs.map((run) => <TaskRunCard key={run.id} run={run} onRunAction={onRunAction} />)}
    </div>
  );
}
