export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
    wniosek: "Wniosek",
    pismo_procesowe: "Pismo procesowe",
    dowod: "Dowód",
    protokol: "Protokół",
    opinia: "Opinia",
    decyzja_projekt: "Projekt decyzji",
    decyzja_finalna: "Decyzja końcowa",
    odwolanie: "Odwołanie",
    postanowienie: "Postanowienie",
    wezwanie: "Wezwanie",
    zawiadomienie: "Zawiadomienie",
    inne: "Inne",
} as const;

export const DOCUMENT_STATUS_LABELS: Record<string, string> = {
    wersja_robocza: "Wersja robocza",
    do_weryfikacji: "Do weryfikacji",
    zaakceptowany: "Zaakceptowany",
    wyslany: "Wysłany",
    archiwalny: "Archiwalny",
} as const;

export const PROCESSING_STATUS_LABELS: Record<string, string> = {
    pending: "Oczekuje",
    processing: "Przetwarzanie...",
    completed: "Przetworzony",
    failed: "Błąd",
} as const;
