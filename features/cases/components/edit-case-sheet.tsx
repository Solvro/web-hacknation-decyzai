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
import { useUpdateCase } from "@/features/cases/hooks/use-update-case";
import { PRIORITY_LABELS, STATUS_LABELS, TYPE_LABELS } from "./labels";


const editCaseFormSchema = z.object({
    title: z
        .string()
        .min(1, "Tytuł jest wymagany")
        .max(500, "Tytuł może mieć maksymalnie 500 znaków"),
    description: z
        .string()
        .max(5000, "Opis może mieć maksymalnie 5000 znaków")
        .optional()
        .or(z.literal("")),
    type: caseTypeSchema,
    status: caseStatusSchema,
    priority: casePrioritySchema,
    deadlineAt: z.string().optional().or(z.literal("")),
});

type EditCaseFormData = z.infer<typeof editCaseFormSchema>;

interface EditCaseSheetProps {
    caseItem: AdministrativeCase | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function EditCaseSheet({
    caseItem,
    open,
    onOpenChange,
}: EditCaseSheetProps) {
    const updateCase = useUpdateCase();

    const form = useForm<EditCaseFormData>({
        resolver: zodResolver(editCaseFormSchema),
        defaultValues: {
            title: "",
            description: "",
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
                type: caseItem.type,
                status: caseItem.status,
                priority: caseItem.priority,
                deadlineAt: caseItem.deadlineAt
                    ? format(new Date(caseItem.deadlineAt), "yyyy-MM-dd")
                    : "",
            });
        }
    }, [caseItem, form]);

    const onSubmit = async (data: EditCaseFormData) => {
        if (!caseItem) {
            return;
        }

        try {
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
            onOpenChange(false);
        } catch {
            toast.error("Nie udało się zaktualizować sprawy");
        }
    };

    return (
        <Sheet onOpenChange={onOpenChange} open={open}>
            <SheetContent className="flex flex-col overflow-hidden sm:max-w-lg">
                <SheetHeader>
                    <SheetTitle>Edytuj sprawę</SheetTitle>
                    <SheetDescription>
                        {caseItem?.caseNumber ?? "Ładowanie..."}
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
                            <Button disabled={updateCase.isPending} type="submit">
                                {updateCase.isPending ? "Zapisywanie..." : "Zapisz zmiany"}
                            </Button>
                        </SheetFooter>
                    </form>
                </Form>
            </SheetContent>
        </Sheet>
    );
}
