"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import {
    casePrioritySchema,
    caseStatusSchema,
    caseTypeSchema,
} from "@/app/(chat)/api/cases/schema";
import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { AdministrativeCase } from "@/features/cases/db";
import { useCreateCase } from "@/features/cases/hooks/use-create-case";
import { useUpdateCase } from "@/features/cases/hooks/use-update-case";
import { PRIORITY_LABELS, STATUS_LABELS, TYPE_LABELS } from "./labels";

const caseFormSchema = z.object({
    title: z
        .string()
        .min(1, "Tytuł jest wymagany")
        .max(500, "Tytuł może mieć maksymalnie 500 znaków"),
    description: z
        .string()
        .max(5000, "Opis może mieć maksymalnie 5000 znaków")
        .optional()
        .or(z.literal("")),
    caseNumber: z
        .string()
        .max(100, "Numer sprawy może mieć maksymalnie 100 znaków")
        .optional()
        .or(z.literal("")),
    type: caseTypeSchema,
    status: caseStatusSchema,
    priority: casePrioritySchema,
    deadlineAt: z.string().optional().or(z.literal("")),
});

type CaseFormData = z.infer<typeof caseFormSchema>;

interface CaseSheetProps {
    caseItem: AdministrativeCase | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSuccess?: () => void;
}

export function EditCaseSheet({
    caseItem,
    open,
    onOpenChange,
    onSuccess,
}: CaseSheetProps) {
    const updateCase = useUpdateCase();
    const createCase = useCreateCase();
    const isEditing = !!caseItem;

    const form = useForm<CaseFormData>({
        resolver: zodResolver(caseFormSchema),
        defaultValues: {
            title: "",
            description: "",
            caseNumber: "",
            type: "inne",
            status: "nowa",
            priority: "normalny",
            deadlineAt: "",
        },
    });

    useEffect(() => {
        if (caseItem) {
            form.reset({
                title: caseItem.title,
                description: caseItem.description ?? "",
                caseNumber: caseItem.caseNumber ?? "",
                type: caseItem.type,
                status: caseItem.status,
                priority: caseItem.priority,
                deadlineAt: caseItem.deadlineAt
                    ? format(new Date(caseItem.deadlineAt), "yyyy-MM-dd")
                    : "",
            });
        } else {
            form.reset({
                title: "",
                description: "",
                caseNumber: "",
                type: "inne",
                status: "nowa",
                priority: "normalny",
                deadlineAt: "",
            });
        }
    }, [caseItem, form]);

    const onSubmit = async (data: CaseFormData) => {
        try {
            if (isEditing) {
                await updateCase.mutateAsync({
                    id: caseItem.id,
                    data: {
                        title: data.title,
                        description: data.description || null,
                        type: data.type,
                        status: data.status,
                        priority: data.priority,
                        deadlineAt: data.deadlineAt ? new Date(data.deadlineAt) : null,
                    },
                });
                toast.success("Sprawa została zaktualizowana");
            } else {
                await createCase.mutateAsync({
                    title: data.title,
                    description: data.description || undefined,
                    caseNumber: data.caseNumber || undefined,
                    type: data.type,
                    status: data.status,
                    priority: data.priority,
                    deadlineAt: data.deadlineAt ? new Date(data.deadlineAt) : undefined,
                });
                toast.success("Sprawa została utworzona");
                onSuccess?.();
            }
            onOpenChange(false);
        } catch {
            toast.error(
                isEditing
                    ? "Nie udało się zaktualizować sprawy"
                    : "Nie udało się utworzyć sprawy"
            );
        }
    };

    return (
        <Sheet onOpenChange={onOpenChange} open={open}>
            <SheetContent className="flex flex-col overflow-hidden sm:max-w-lg">
                <SheetHeader>
                    <SheetTitle>
                        {isEditing ? "Edytuj sprawę" : "Utwórz nową sprawę"}
                    </SheetTitle>
                    <SheetDescription>
                        {isEditing
                            ? caseItem?.caseNumber ?? "Ładowanie..."
                            : "Wypełnij formularz aby utworzyć nową sprawę administracyjną"}
                    </SheetDescription>
                </SheetHeader>

                <Form {...form}>
                    <form
                        className="flex flex-1 flex-col gap-4 overflow-auto py-4"
                        onSubmit={form.handleSubmit(onSubmit)}
                    >
                        <FormField
                            control={form.control}
                            name="title"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Tytuł sprawy *</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Wpisz tytuł sprawy..." {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        {!isEditing && (
                            <FormField
                                control={form.control}
                                name="caseNumber"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Numer sprawy</FormLabel>
                                        <FormControl>
                                            <Input placeholder="np. MSIT/2025/00001" {...field} />
                                        </FormControl>
                                        <FormDescription>
                                            Opcjonalnie - zostanie wygenerowany automatycznie
                                        </FormDescription>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        )}

                        <FormField
                            control={form.control}
                            name="description"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Opis</FormLabel>
                                    <FormControl>
                                        <Textarea
                                            placeholder="Szczegółowy opis sprawy..."
                                            rows={3}
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <div className="grid grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="type"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Typ sprawy</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Wybierz typ" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {Object.entries(TYPE_LABELS).map(([value, label]) => (
                                                    <SelectItem key={value} value={value}>
                                                        {label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="status"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Status</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Wybierz status" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                                                    <SelectItem key={value} value={value}>
                                                        {label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="priority"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Priorytet</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Wybierz priorytet" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {Object.entries(PRIORITY_LABELS).map(
                                                    ([value, label]) => (
                                                        <SelectItem key={value} value={value}>
                                                            {String(label)}
                                                        </SelectItem>
                                                    )
                                                )}
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="deadlineAt"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Termin realizacji</FormLabel>
                                        <FormControl>
                                            <Input type="date" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <SheetFooter className="mt-auto pt-4">
                            <Button
                                onClick={() => onOpenChange(false)}
                                type="button"
                                variant="outline"
                            >
                                Anuluj
                            </Button>
                            <Button
                                disabled={updateCase.isPending || createCase.isPending}
                                type="submit"
                            >
                                {updateCase.isPending || createCase.isPending
                                    ? "Zapisywanie..."
                                    : isEditing
                                        ? "Zapisz zmiany"
                                        : "Utwórz sprawę"}
                            </Button>
                        </SheetFooter>
                    </form>
                </Form>
            </SheetContent>
        </Sheet>
    );
}
