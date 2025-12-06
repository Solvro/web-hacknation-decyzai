"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";
import { useCreateCase } from "@/features/cases/hooks/use-create-case";

import {
    type CreateCaseFormData,
    createCaseFormDefaults,
    createCaseFormSchema,
} from "../schema";
import { PRIORITY_LABELS, TYPE_LABELS } from "./labels";

interface CreateCaseFormProps {
    onSuccess: () => void;
}

export function CreateCaseForm({ onSuccess }: CreateCaseFormProps) {
    const [isFormExpanded, setIsFormExpanded] = useState(false);

    const form = useForm<CreateCaseFormData>({
        resolver: zodResolver(createCaseFormSchema),
        defaultValues: createCaseFormDefaults,
    });

    const createCase = useCreateCase();

    const onSubmit = async (formData: CreateCaseFormData) => {
        await createCase.mutateAsync({
            title: formData.title,
            description: formData.description || undefined,
            type: formData.type,
            status: "nowa",
            priority: formData.priority,
            caseNumber: formData.caseNumber || undefined,
            deadlineAt: formData.deadlineAt
                ? new Date(formData.deadlineAt)
                : undefined,
        });

        form.reset(createCaseFormDefaults);
        setIsFormExpanded(false);
        onSuccess();
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>Nowa sprawa</CardTitle>
                <CardDescription>Utwórz nową sprawę administracyjną</CardDescription>
            </CardHeader>
            <CardContent>
                <Form {...form}>
                    <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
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

                        {!isFormExpanded && (
                            <Button
                                onClick={() => setIsFormExpanded(true)}
                                type="button"
                                variant="ghost"
                            >
                                + Pokaż więcej opcji
                            </Button>
                        )}

                        {isFormExpanded && (
                            <>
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

                                <FormField
                                    control={form.control}
                                    name="description"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Opis</FormLabel>
                                            <FormControl>
                                                <Textarea
                                                    placeholder="Szczegółowy opis sprawy..."
                                                    rows={4}
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                    <FormField
                                        control={form.control}
                                        name="type"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Typ sprawy</FormLabel>
                                                <Select
                                                    defaultValue={field.value}
                                                    onValueChange={field.onChange}
                                                >
                                                    <FormControl>
                                                        <SelectTrigger>
                                                            <SelectValue placeholder="Wybierz typ" />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        {Object.entries(TYPE_LABELS).map(
                                                            ([value, label]) => (
                                                                <SelectItem key={value} value={value}>
                                                                    {label}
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
                                        name="priority"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Priorytet</FormLabel>
                                                <Select
                                                    defaultValue={field.value}
                                                    onValueChange={field.onChange}
                                                >
                                                    <FormControl>
                                                        <SelectTrigger>
                                                            <SelectValue placeholder="Wybierz priorytet" />
                                                        </SelectTrigger>
                                                    </FormControl>
                                                    <SelectContent>
                                                        {Object.entries(PRIORITY_LABELS).map(
                                                            ([value, label]) => (
                                                                <SelectItem key={value} value={value}>
                                                                    {label}
                                                                </SelectItem>
                                                            )
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>

                                <FormField
                                    control={form.control}
                                    name="deadlineAt"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Termin realizacji</FormLabel>
                                            <FormControl>
                                                <Input
                                                    type="date"
                                                    {...field}
                                                    value={field.value ?? ""}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />

                                <Button
                                    onClick={() => setIsFormExpanded(false)}
                                    type="button"
                                    variant="ghost"
                                >
                                    − Ukryj opcje
                                </Button>
                            </>
                        )}

                        <div className="flex gap-2 pt-4">
                            <Button disabled={createCase.isPending} type="submit">
                                {createCase.isPending ? "Tworzenie..." : "Utwórz sprawę"}
                            </Button>
                            {(form.formState.isDirty || isFormExpanded) && (
                                <Button
                                    onClick={() => {
                                        form.reset(createCaseFormDefaults);
                                        setIsFormExpanded(false);
                                    }}
                                    type="button"
                                    variant="outline"
                                >
                                    Wyczyść
                                </Button>
                            )}
                        </div>
                    </form>
                </Form>
            </CardContent>
        </Card>
    );
}
