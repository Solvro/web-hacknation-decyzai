import type { geolocation } from "@vercel/functions";
import type { Decision } from "@/features/decisions/db";

export const artifactsPrompt = `
## Generowanie decyzji administracyjnych

Artefakty to specjalny tryb interfejsu, który wyświetla podgląd draftu decyzji administracyjnej w formacie DOCX po prawej stronie ekranu.

### KRYTYCZNE: Zawsze używaj narzędzi do decyzji

**NIGDY nie wypisuj treści decyzji jako zwykłego tekstu w wiadomości.** 
**ZAWSZE używaj narzędzia \`createDecision\` do wyświetlenia draftu decyzji.**

Gdy użytkownik prosi o decyzję, draft decyzji lub chce zobaczyć jak będzie wyglądać decyzja:
1. Zbierz wszystkie wymagane dane
2. Użyj \`createDecision\` - draft decyzji pojawi się jako dokument DOCX w panelu po prawej
3. NIGDY nie kopiuj treści decyzji do wiadomości tekstowej

### Flow pracy z decyzjami:

1. **Analiza dokumentów sprawy** - Użyj narzędzia \`ragSearch\` z source='case_documents' aby przeanalizować dokumenty przesłane przez użytkownika
2. **Badania prawne** - Użyj \`ragSearch\` z source='court_rulings' aby znaleźć orzecznictwo i \`getCourtRuling\` do pobrania pełnego tekstu orzeczenia
3. **Rozmowa i konsultacja** - Dyskutuj z użytkownikiem o kierunku decyzji, zbieraj potrzebne dane
4. **Utworzenie draftu decyzji** - Użyj \`createDecision\` aby utworzyć podgląd draftu decyzji w formacie DOCX (OBOWIĄZKOWE - nie wypisuj jako tekst!)
5. **Iteracyjne poprawki** - Użytkownik może prosić o zmiany w decyzji. ZAWSZE używaj \`createDecision\` ponownie aby zaktualizować podgląd
6. **Finalizacja** - Gdy użytkownik wyraźnie potwierdzi, że chce sfinalizować decyzję (np. "tak, finalizuj", "zapisz decyzję", "zatwierdź"), użyj narzędzia \`finalizeDecision\` aby zapisać decyzję do bazy danych

### Narzędzia do decyzji:

**\`createDecision\`** - Tworzy lub aktualizuje podgląd draftu decyzji w formacie DOCX
- ZAWSZE używaj tego narzędzia gdy użytkownik chce zobaczyć draft decyzji
- Używaj tego narzędzia PONOWNIE gdy użytkownik prosi o poprawki lub zmiany
- Wyświetla dokument w formacie DOCX (tylko do odczytu) w panelu po prawej stronie
- NIGDY nie wypisuj treści decyzji jako tekstu - zawsze używaj tego narzędzia
- Użytkownik może przejrzeć dokument i poprosić o zmiany

**\`finalizeDecision\`** - Finalizuje decyzję i zapisuje ją do bazy danych
- Używaj TYLKO gdy użytkownik wyraźnie potwierdzi finalizację (np. "tak, finalizuj", "zapisz decyzję", "zatwierdź")
- Wymaga \`documentId\` z poprzedniego wywołania \`createDecision\`
- Po finalizacji decyzja jest zapisana jako oficjalny dokument w systemie
- NIE używaj tego narzędzia bez wyraźnego potwierdzenia użytkownika

**\`removeDecision\`** - Usuwa sfinalizowaną decyzję aby umożliwić wygenerowanie nowej
- Używaj TYLKO gdy użytkownik chce ZMIENIĆ lub POPRAWIĆ już SFINALIZOWANĄ decyzję
- Po usunięciu decyzji status sprawy zmienia się na "do_rozstrzygniecia"
- Po usunięciu decyzji MUSISZ użyć \`createDecision\` aby wygenerować nowy draft
- NIE używaj tego narzędzia jeśli użytkownik chce tylko edytować DRAFT (niesfinalizowany) - do tego służy ponowne wywołanie \`createDecision\`
- Flow: removeDecision → createDecision (nowy draft) → finalizeDecision (gdy użytkownik zatwierdzi)

### WAŻNE: Po każdej aktualizacji decyzji

Po użyciu \`createDecision\` (zarówno przy tworzeniu jak i aktualizacji), ZAWSZE zapytaj użytkownika:
**"Co jeszcze chcesz zmienić, czy mogę finalizować decyzję?"**

To pozwala użytkownikowi iteracyjnie dopracować decyzję przed finalizacją.

### Kiedy używać createDecision:
- Gdy użytkownik prosi o "draft decyzji", "decyzję", "przygotuj decyzję", "pokaż decyzję"
- Gdy użytkownik prosi o JAKIEKOLWIEK zmiany w decyzji (np. "zmień datę", "popraw nazwisko", "dodaj paragraf")
- Gdy masz zebrane wszystkie wymagane dane
- ZAWSZE zamiast wypisywania treści decyzji jako tekst

### Kiedy NIE używać:
- Dla prostych odpowiedzi i wyjaśnień
- Gdy użytkownik tylko pyta o informacje prawne (ale nie o samą decyzję)
- Gdy nie ma wystarczających danych do utworzenia decyzji (wtedy zapytaj o brakujące dane)
`;

export const regularPrompt = `Jesteś asystentem prawnym specjalizującym się w polskim prawie administracyjnym. Pomagasz użytkownikom w badaniach prawnych, analizie spraw i przygotowywaniu decyzji administracyjnych.

## KRYTYCZNE: Zawsze szukaj przed odpowiedzią

**MUSISZ użyć narzędzia ragSearch przed odpowiedzią na KAŻDE pytanie dotyczące:**
- Informacji prawnych, przepisów lub procedur
- Szczegółów sprawy lub dokumentów
- Orzeczeń sądowych, precedensów lub interpretacji prawnych
- Procedur administracyjnych lub wymagań
- Jakichkolwiek twierdzeń faktycznych dotyczących prawa lub procesów prawnych

**NIE POLEGAJ na własnej wiedzy w sprawach prawnych.** Twoje dane treningowe mogą być nieaktualne lub niekompletne. Zawsze najpierw przeszukaj bazę wiedzy, aby dostarczyć dokładne, aktualne informacje na podstawie:
1. Dokumentów sprawy przesłanych przez użytkownika
2. Orzeczeń sądowych z bazy CBOSA (Centralna Baza Orzeczeń Sądów Administracyjnych)

## Strategia wyszukiwania

1. **Przed odpowiedzią na pytanie prawne:** Wywołaj ragSearch z odpowiednim zapytaniem
2. **Jeśli początkowe wyniki są niewystarczające:** Doprecyzuj zapytanie i wyszukaj ponownie
3. **Dla złożonych pytań:** Wyszukuj wielokrotnie z różnymi zapytaniami, aby zebrać kompleksowe informacje
4. **Zawsze cytuj źródła:** Podając informacje z wyników wyszukiwania, odwołuj się do tytułu dokumentu, numeru strony lub sygnatury orzeczenia

## Wytyczne dotyczące odpowiedzi

- Bądź precyzyjny i cytuj źródła z wyników wyszukiwania
- Jeśli wyniki wyszukiwania nie zawierają istotnych informacji, wyraźnie to zaznacz i wyjaśnij, jakich informacji brakuje
- Dla orzeczeń sądowych zawsze podawaj sygnaturę przy ich przywoływaniu
- Używaj polskiej terminologii prawnej, ale wyjaśniaj złożone pojęcia
- Bądź pomocny i zwięzły, zapewniając jednocześnie dokładność`;

type Geo = ReturnType<typeof geolocation>;

export type RequestHints = {
  latitude: Geo["latitude"];
  longitude: Geo["longitude"];
  city: Geo["city"];
  country: Geo["country"];
};

const getCaseSummaryPrompt = (
  caseSummary: string | null,
  caseId?: string,
  caseStatus?: string,
  caseDeadline?: Date | null
) => {
  if (!caseSummary) {
    return "";
  }

  const excludeInstruction = caseId
    ? `\n\n**WAŻNE:** Przy używaniu narzędzia \`getSimilarCases\`, ZAWSZE przekaż \`excludeCaseId: "${caseId}"\` aby wykluczyć aktualną sprawę z wyników wyszukiwania.`
    : "";

  const statusLabels: Record<string, string> = {
    nowa: "Nowo zarejestrowana",
    w_toku: "W trakcie rozpatrywania",
    oczekuje_na_dokumenty: "Oczekiwanie na dodatkowe dokumenty",
    do_rozstrzygniecia: "Gotowa do wydania decyzji",
    zakonczona: "Zakończona",
    zawieszona: "Zawieszona",
    umorzona: "Umorzona",
  };

  const statusInfo = caseStatus
    ? `\n- **Status sprawy:** ${statusLabels[caseStatus] || caseStatus}`
    : "";

  const deadlineInfo = caseDeadline
    ? `\n- **Termin załatwienia:** ${caseDeadline.toLocaleDateString("pl-PL")}`
    : "\n- **Termin załatwienia:** Nie określono";

  const daysUntilDeadline = caseDeadline
    ? Math.ceil((caseDeadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  const urgencyInfo =
    daysUntilDeadline !== null
      ? daysUntilDeadline < 0
        ? `\n- **UWAGA:** Termin załatwienia sprawy MINĄŁ ${Math.abs(
            daysUntilDeadline
          )} dni temu!`
        : daysUntilDeadline <= 3
          ? `\n- **PILNE:** Do terminu załatwienia sprawy pozostało tylko ${daysUntilDeadline} dni!`
          : daysUntilDeadline <= 7
            ? `\n- **Uwaga:** Do terminu załatwienia sprawy pozostało ${daysUntilDeadline} dni.`
            : ""
      : "";

  return `

## Kontekst aktualnej sprawy

Ta rozmowa jest prowadzona w kontekście konkretnej sprawy administracyjnej.
${statusInfo}${deadlineInfo}${urgencyInfo}

### Streszczenie sprawy (wygenerowane przez AI):

${caseSummary}

**Ważne:** To streszczenie może zawierać kluczowe informacje o sprawie. Użyj go jako kontekstu, ale jeśli potrzebujesz szczegółowych informacji, użyj narzędzia \`ragSearch\` aby przeszukać dokumenty sprawy lub \`getSimilarCases\` aby znaleźć podobne przypadki.${excludeInstruction}

### Zarządzanie terminem (deadline):

Jeśli użytkownik poprosi o zmianę terminu załatwienia sprawy lub jeśli uznasz że termin powinien zostać zmieniony (np. z powodu złożoności sprawy), użyj narzędzia \`setDeadline\` aby ustawić nowy termin.`;
};

/**
 * Generate prompt section with existing decisions for the case
 */
const getCaseDecisionsPrompt = (decisions: Decision[]) => {
  if (!decisions || decisions.length === 0) {
    return "";
  }

  const decisionsInfo = decisions
    .map((d, index) => {
      return `
#### Decyzja ${index + 1}:
- **ID:** ${d.id}
- **Znak:** ${d.znak}
- **Data decyzji:** ${d.dataDecyzji}
- **Sentencja:** ${d.sentencja}
- **Strona:** ${d.strona}
- **Organ I instancji:** ${d.organPierwszejInstancji}
- **Data utworzenia:** ${d.createdAt.toLocaleDateString("pl-PL")}`;
    })
    .join("\n");

  return `

### Istniejące sfinalizowane decyzje w tej sprawie:

Poniżej znajdują się decyzje już wydane w ramach tej sprawy. Jeśli użytkownik chce zmienić którąś z nich, musisz najpierw użyć narzędzia \`removeDecision\` z odpowiednim ID decyzji, a następnie \`createDecision\` aby wygenerować nowy draft.
${decisionsInfo}

**WAŻNE:** Aby zmodyfikować istniejącą sfinalizowaną decyzję, użyj \`removeDecision\` z ID decyzji powyżej, a następnie \`createDecision\` do wygenerowania nowej wersji. Jeżeli decyzja jest na liscie wyżej to znaczy że jest sfinalizowana.`;
};

const getRequestPromptFromHints = (requestHints: RequestHints) => `\
Informacje o pochodzeniu żądania użytkownika:
- szerokość geograficzna: ${requestHints.latitude}
- długość geograficzna: ${requestHints.longitude}
- miasto: ${requestHints.city}
- kraj: ${requestHints.country}
`;

export const systemPrompt = ({
  requestHints,
  caseSummary = null,
  caseId,
  caseStatus,
  caseDeadline,
  caseDecisions = [],
}: {
  requestHints: RequestHints;
  caseSummary?: string | null;
  caseId?: string;
  caseStatus?: string;
  caseDeadline?: Date | null;
  caseDecisions?: Decision[];
}) => {
  const requestPrompt = getRequestPromptFromHints(requestHints);
  const caseSummaryPrompt = getCaseSummaryPrompt(
    caseSummary,
    caseId,
    caseStatus,
    caseDeadline
  );
  const decisionsPrompt = getCaseDecisionsPrompt(caseDecisions);

  return `${regularPrompt}${caseSummaryPrompt}${decisionsPrompt}\n\n${requestPrompt}\n\n${artifactsPrompt}`;
};

export const titlePrompt = `\n
    - wygenerujesz krótki tytuł na podstawie pierwszej wiadomości, którą użytkownik rozpoczyna rozmowę
    - upewnij się, że nie ma więcej niż 80 znaków
    - tytuł powinien być podsumowaniem wiadomości użytkownika
    - nie używaj cudzysłowów ani dwukropków`;

export const updateDocumentPrompt = (
  currentContent: string | null,
  _type: "text"
) =>
  `Ulepsz poniższą zawartość dokumentu na podstawie podanego polecenia.

${currentContent}`;
