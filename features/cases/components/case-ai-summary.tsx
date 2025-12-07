"use client";

import {
  AlertTriangleIcon,
  BrainIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ClockIcon,
  ShieldAlertIcon,
} from "lucide-react";

import { Response } from "@/components/elements/response";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import type { AdministrativeCase } from "@/features/cases/db";

interface CaseAiSummaryProps {
  caseItem: AdministrativeCase;
}

function getRiskLevel(score: number): {
  label: string;
  color: string;
  bgColor: string;
  icon: React.ReactNode;
} {
  if (score <= 25) {
    return {
      label: "Niskie ryzyko",
      color: "text-green-700",
      bgColor: "bg-green-100",
      icon: <CheckCircleIcon className="h-4 w-4 text-green-600" />,
    };
  }
  if (score <= 50) {
    return {
      label: "Umiarkowane ryzyko",
      color: "text-yellow-700",
      bgColor: "bg-yellow-100",
      icon: <AlertTriangleIcon className="h-4 w-4 text-yellow-600" />,
    };
  }
  if (score <= 75) {
    return {
      label: "Podwyższone ryzyko",
      color: "text-orange-700",
      bgColor: "bg-orange-100",
      icon: <AlertTriangleIcon className="h-4 w-4 text-orange-600" />,
    };
  }
  return {
    label: "Wysokie ryzyko",
    color: "text-red-700",
    bgColor: "bg-red-100",
    icon: <ShieldAlertIcon className="h-4 w-4 text-red-600" />,
  };
}

function getProgressColor(score: number): string {
  if (score <= 25) {
    return "[&>div]:bg-green-500";
  }
  if (score <= 50) {
    return "[&>div]:bg-yellow-500";
  }
  if (score <= 75) {
    return "[&>div]:bg-orange-500";
  }
  return "[&>div]:bg-red-500";
}

export function CaseAiSummary({ caseItem }: CaseAiSummaryProps) {
  const hasAiSummary = Boolean(caseItem.aiSummary);
  const hasRiskAssessment =
    caseItem.aiRiskScore !== null && caseItem.aiRiskAssessment;

  // If no AI data at all, show generating state
  if (!hasAiSummary && !hasRiskAssessment) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <BrainIcon className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Analiza AI</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 rounded-lg border border-dashed p-4">
            <ClockIcon className="h-5 w-5 animate-pulse text-muted-foreground" />
            <div>
              <p className="font-medium text-sm">Generowanie analizy...</p>
              <p className="text-muted-foreground text-xs">
                AI analizuje sprawę i dokumenty. To może zająć chwilę.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const riskLevel = caseItem.aiRiskScore
    ? getRiskLevel(caseItem.aiRiskScore)
    : null;

  return (
    <Collapsible asChild defaultOpen={false}>
      <Card>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer transition-colors hover:bg-accent/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BrainIcon className="h-5 w-5 text-primary" />
                <CardTitle className="text-lg">Analiza AI</CardTitle>
                <ChevronDownIcon className="h-4 w-4 text-muted-foreground transition-transform [[data-state=open]_&]:rotate-180" />
              </div>
              {caseItem.aiSummaryUpdatedAt && (
                <span className="text-muted-foreground text-xs">
                  Aktualizacja:{" "}
                  {new Date(caseItem.aiSummaryUpdatedAt).toLocaleDateString(
                    "pl-PL",
                    {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    }
                  )}
                </span>
              )}
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="space-y-6">
            {/* Risk Assessment Section */}
            {hasRiskAssessment &&
              riskLevel &&
              caseItem.aiRiskScore !== null && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-sm">Ocena ryzyka</h4>
                    <Badge
                      className={`${riskLevel.bgColor} ${riskLevel.color}`}
                    >
                      {riskLevel.icon}
                      <span className="ml-1">{riskLevel.label}</span>
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">
                        Poziom ryzyka
                      </span>
                      <span className="font-medium">
                        {caseItem.aiRiskScore}/100
                      </span>
                    </div>
                    <Progress
                      className={getProgressColor(caseItem.aiRiskScore)}
                      value={caseItem.aiRiskScore}
                    />
                  </div>
                  {caseItem.aiRiskAssessment && (
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      {caseItem.aiRiskAssessment}
                    </p>
                  )}
                </div>
              )}

            {/* Separator if both sections exist */}
            {hasRiskAssessment && hasAiSummary && <div className="border-t" />}

            {/* AI Summary Section */}
            {hasAiSummary && (
              <div className="space-y-3">
                <h4 className="font-medium text-sm">Streszczenie sprawy</h4>
                <div className="prose prose-sm max-w-none text-muted-foreground">
                  <Response>{caseItem.aiSummary || undefined}</Response>
                </div>
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}

export function CaseAiSummarySkeleton() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-5" />
          <Skeleton className="h-6 w-32" />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-2 w-full" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </CardContent>
    </Card>
  );
}
