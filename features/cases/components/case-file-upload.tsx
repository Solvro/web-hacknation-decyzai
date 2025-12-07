"use client";

import { Loader2Icon, UploadIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ProcessingStatus } from "@/lib/types";

interface CaseFileUploadProps {
  caseId: string;
  onFileUploaded?: () => void;
}

interface UploadedFile {
  id: string;
  name: string;
  size: number;
  url: string;
  uploadedAt: Date;
  processingStatus?: ProcessingStatus;
}

export function CaseFileUpload({
  caseId,
  onFileUploaded,
}: CaseFileUploadProps) {
  const [isUploading, setIsUploading] = useState(false);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      setIsUploading(true);

      const uploadPromises = acceptedFiles.map(async (file) => {
        try {
          const formData = new FormData();
          formData.append("file", file);
          formData.append("caseId", caseId);

          const response = await fetch("/api/files/upload", {
            method: "POST",
            body: formData,
          });

          if (!response.ok) {
            let errorMessage = "Upload failed";
            try {
              const errorData = await response.json();
              errorMessage = errorData.error || errorMessage;
            } catch {
              errorMessage = `Upload failed with status ${response.status}`;
            }
            throw new Error(errorMessage);
          }

          const data = await response.json();

          return {
            id: data.documentId,
            name: file.name,
            size: file.size,
            url: data.url,
            uploadedAt: new Date(),
            processingStatus: data.processingStatus,
          } as UploadedFile;
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : "Unknown error";
          console.error(`Failed to upload ${file.name}:`, errorMessage);
          toast.error(
            `Nie udało się przesłać pliku ${file.name}: ${errorMessage}`
          );
          return null;
        }
      });

      try {
        const uploadedFiles = await Promise.all(uploadPromises);
        const successfulUploads = uploadedFiles.filter(
          (file): file is UploadedFile => file !== null
        );

        if (successfulUploads.length > 0) {
          toast.success(
            `Przesłano ${successfulUploads.length} ${successfulUploads.length === 1 ? "plik" : "plików"}`
          );
          onFileUploaded?.();
        }
      } finally {
        setIsUploading(false);
      }
    },
    [caseId, onFileUploaded]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    disabled: isUploading,
    accept: {
      "application/pdf": [".pdf"],
    },
    maxSize: 50 * 1024 * 1024, // 50MB
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dokumenty i pliki</CardTitle>
        <CardDescription>Dodaj dokumenty związane z tą sprawą</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Upload area */}
        <div
          {...getRootProps()}
          className={`min-h-[200px] cursor-pointer rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
            isDragActive
              ? "border-primary bg-primary/5"
              : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50"
          } ${isUploading ? "pointer-events-none opacity-50" : ""}`}
        >
          <input {...getInputProps()} />
          {isUploading ? (
            <>
              <Loader2Icon className="mx-auto mb-4 h-12 w-12 animate-spin text-muted-foreground" />
              <p className="text-sm">Przesyłanie plików...</p>
            </>
          ) : isDragActive ? (
            <p className="text-sm">Upuść pliki tutaj...</p>
          ) : (
            <>
              <UploadIcon className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
              <p className="mb-2 font-medium text-sm">
                Przeciągnij i upuść pliki PDF lub kliknij aby wybrać
              </p>
              <p className="text-muted-foreground text-xs">
                Maksymalny rozmiar pliku: 50MB
              </p>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
