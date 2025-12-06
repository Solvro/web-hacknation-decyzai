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
  przedluzka: "Przedłużenie terminu",
  inne: "Inne",
} as const;

export const PROCESSING_STATUS_LABELS: Record<string, string> = {
  pending: "Oczekuje",
  extracting: "Wyodrębnianie tekstu...",
  embedding: "Generowanie embeddingów...",
  classifying: "Klasyfikacja dokumentu...",
  summarizing: "Generowanie streszczenia...",
  completed: "Przetworzony",
  failed: "Błąd",
} as const;
