"use client";

import {
  AlertTriangleIcon,
  CheckCircleIcon,
  MessageSquarePlusIcon,
  ShieldAlertIcon,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { CaseAiSummary } from "@/features/cases/components/case-ai-summary";
import { CaseDetailsInfo } from "@/features/cases/components/case-details-info";
import { CaseFileUpload } from "@/features/cases/components/case-file-upload";
import { useCase } from "@/features/cases/hooks/use-case";
import { CaseDecisionCard } from "@/features/decisions/components/case-decision-card";
import { CaseDocumentsList } from "@/features/documents/components/case-documents-list";

function getRiskLevel(score: number): {
  label: string;
  color: string;
  bgColor: string;
  icon: React.ReactNode;
  progressColor: string;
} {
  if (score <= 25) {
    return {
      label: "Niskie",
      color: "text-green-700",
      bgColor: "bg-green-100",
      icon: <CheckCircleIcon className="h-3.5 w-3.5 text-green-600" />,
      progressColor: "[&>div]:bg-green-500",
    };
  }
  if (score <= 50) {
    return {
      label: "Umiarkowane",
      color: "text-yellow-700",
      bgColor: "bg-yellow-100",
      icon: <AlertTriangleIcon className="h-3.5 w-3.5 text-yellow-600" />,
      progressColor: "[&>div]:bg-yellow-500",
    };
  }
  if (score <= 75) {
    return {
      label: "Podwyższone",
      color: "text-orange-700",
      bgColor: "bg-orange-100",
      icon: <AlertTriangleIcon className="h-3.5 w-3.5 text-orange-600" />,
      progressColor: "[&>div]:bg-orange-500",
    };
  }
  return {
    label: "Wysokie",
    color: "text-red-700",
    bgColor: "bg-red-100",
    icon: <ShieldAlertIcon className="h-3.5 w-3.5 text-red-600" />,
    progressColor: "[&>div]:bg-red-500",
  };
}

export default function CaseDetailsPage() {
  const params = useParams();
  const caseId = params.id as string;
  const documentsRefetchRef = useRef<(() => void) | null>(null);

  const { data: caseItem, isLoading, error } = useCase(caseId);

  const handleFileUploaded = () => {
    documentsRefetchRef.current?.();
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="py-8 text-center">Ładowanie...</div>
      </div>
    );
  }

  if (error || !caseItem) {
    return (
      <div className="p-6">
        <div className="py-8 text-center text-red-500">
          Błąd: {error?.message ?? "Nie znaleziono sprawy"}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden p-6">
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 overflow-y-auto lg:col-span-2">
          <Card>
            <CardContent className="space-y-6 pt-6">
              <CaseDetailsInfo caseItem={caseItem} />

              {caseItem.description && (
                <div>
                  <h3 className="mb-2 font-semibold text-muted-foreground text-sm">
                    Opis sprawy
                  </h3>
                  <p className="whitespace-pre-wrap text-base leading-relaxed">
                    {caseItem.description}
                  </p>
                </div>
              )}

              {caseItem.aiRiskScore !== null && (
                <div>
                  <h3 className="mb-3 font-semibold text-muted-foreground text-sm">
                    Ocena ryzyka
                  </h3>
                  {(() => {
                    const riskLevel = getRiskLevel(caseItem.aiRiskScore);
                    return (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Badge
                              className={`${riskLevel.bgColor} ${riskLevel.color}`}
                            >
                              {riskLevel.icon}
                              <span className="ml-1">{riskLevel.label}</span>
                            </Badge>
                            <span className="font-medium text-sm">
                              {caseItem.aiRiskScore}/100
                            </span>
                          </div>
                        </div>
                        <Progress
                          className={riskLevel.progressColor}
                          value={caseItem.aiRiskScore}
                        />
                        {caseItem.aiRiskAssessment && (
                          <p className="text-muted-foreground text-sm leading-relaxed">
                            {caseItem.aiRiskAssessment}
                          </p>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <MessageSquarePlusIcon className="h-5 w-5 text-primary" />
                <CardTitle className="text-lg">Asystent AI</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-4">
              <p className="text-muted-foreground text-sm">
                Rozpocznij czat z asystentem, aby przeanalizować sprawę
              </p>
              <Button asChild>
                <Link href={`/cases/${caseId}/chat`}>
                  <MessageSquarePlusIcon className="mr-2 h-4 w-4" />
                  Nowy czat
                </Link>
              </Button>
            </CardContent>
          </Card>

          <CaseFileUpload caseId={caseId} onFileUploaded={handleFileUploaded} />
        </div>

        <div className="flex min-h-0 flex-col gap-6 overflow-y-auto lg:col-span-1">
          <CaseDecisionCard caseId={caseId} />
          <CaseAiSummary caseItem={caseItem} />
          <CaseDocumentsList caseId={caseId} refetchRef={documentsRefetchRef} />
        </div>
      </div>
    </div>
  );
}
