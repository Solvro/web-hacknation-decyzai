"use client";

import { FileIcon, Loader2Icon, UploadIcon, XIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";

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
    processingStatus?: "pending" | "processing" | "completed" | "failed";
}

export function CaseFileUpload({ caseId, onFileUploaded }: CaseFileUploadProps) {
    const [files, setFiles] = useState<UploadedFile[]>([]);
    const [isUploading, setIsUploading] = useState(false);

    // TODO: Fetch existing documents for this case on mount
    useEffect(() => {
        // Placeholder for fetching existing documents
        // fetch(`/api/cases/${caseId}/documents`)
        //   .then(res => res.json())
        //   .then(data => setFiles(data))
    }, [caseId]);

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
                    toast.error(`Nie udało się przesłać pliku ${file.name}: ${errorMessage}`);
                    return null;
                }
            });

            try {
                const uploadedFiles = await Promise.all(uploadPromises);
                const successfulUploads = uploadedFiles.filter(
                    (file): file is UploadedFile => file !== null
                );

                if (successfulUploads.length > 0) {
                    setFiles((prev) => [...prev, ...successfulUploads]);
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

    const handleRemoveFile = async (fileId: string) => {
        try {
            // TODO: Implement delete API call
            // await fetch(`/api/documents/${fileId}`, { method: 'DELETE' });

            setFiles((prev) => prev.filter((f) => f.id !== fileId));
            toast.success("Plik został usunięty");
        } catch (error) {
            toast.error("Nie udało się usunąć pliku");
        }
    };

    const formatFileSize = (bytes: number): string => {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    const getProcessingStatusLabel = (
        status?: "pending" | "processing" | "completed" | "failed"
    ): string => {
        switch (status) {
            case "pending":
                return "Oczekuje na przetworzenie";
            case "processing":
                return "Przetwarzanie...";
            case "completed":
                return "Przetworzony";
            case "failed":
                return "Błąd przetwarzania";
            default:
                return "";
        }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>Dokumenty i pliki</CardTitle>
                <CardDescription>
                    Dodaj dokumenty związane z tą sprawą
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Upload area */}
                <div
                    {...getRootProps()}
                    className={`cursor-pointer rounded-lg border-2 border-dashed p-8 text-center transition-colors ${isDragActive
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

                {/* File list */}
                {files.length > 0 && (
                    <div className="space-y-2">
                        <h4 className="font-medium text-sm">
                            Przesłane pliki ({files.length})
                        </h4>
                        <div className="space-y-2">
                            {files.map((file) => (
                                <div
                                    className="flex items-center justify-between rounded-lg border bg-muted/30 p-3"
                                    key={file.id}
                                >
                                    <div className="flex items-center gap-3">
                                        <FileIcon className="h-5 w-5 text-muted-foreground" />
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2">
                                                <p className="font-medium text-sm">{file.name}</p>
                                                {file.processingStatus === "processing" && (
                                                    <Loader2Icon className="h-3 w-3 animate-spin text-muted-foreground" />
                                                )}
                                            </div>
                                            <p className="text-muted-foreground text-xs">
                                                {formatFileSize(file.size)} •{" "}
                                                {file.uploadedAt.toLocaleDateString("pl-PL")}
                                                {file.processingStatus && (
                                                    <>
                                                        {" "}
                                                        • {getProcessingStatusLabel(file.processingStatus)}
                                                    </>
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                    <Button
                                        onClick={() => handleRemoveFile(file.id)}
                                        size="icon"
                                        variant="ghost"
                                    >
                                        <XIcon className="h-4 w-4" />
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
