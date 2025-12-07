import { load } from "cheerio";
import { courtRuling } from "../features/court-rulings/db";
import { courtRulingEmbeddingQueue } from "../features/court-rulings/queue/queue";
import { client, db } from "../lib/db/drizzle";

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

// Top-level regex patterns for performance
const HEADER_REGEX = /^(.+?)\s*-\s*(.+)$/;
const JUDGE_REGEX = /^([^/]+)/;
const WHITESPACE_REGEX = /\s+/g;

interface CourtRuling {
  signature: string;
  type: string;
  rulingDate: string;
  status: string;
  filingDate: string;
  court: string;
  judges: string[];
  symbolDescription: string;
  appealedBody: string;
  resultContent: string;
  verdict: string;
  justification: string | null;
}

interface RulingListItem {
  href: string;
  signature: string;
  type: string;
  summary: string;
}

function parseRulingHtml(html: string): CourtRuling {
  const $ = load(html);
  const data: Partial<CourtRuling> = {};

  const headerText = $(".war_header").text().trim();
  const headerMatch = headerText.match(HEADER_REGEX);

  if (headerMatch) {
    data.signature = headerMatch[1].trim();
    data.type = headerMatch[2].trim();
  }

  $(".info-list tr.niezaznaczona").each((_, element) => {
    const $row = $(element);
    const label = $row.find(".lista-label").text().trim();

    if (label === "Data orzeczenia") {
      const valueCell = $row.find(".info-list-value");
      const tableCells = valueCell.find("table td");
      if (tableCells.length >= 2) {
        data.rulingDate = $(tableCells[0]).text().trim();
        data.status = $(tableCells[1]).text().trim();
      } else {
        data.rulingDate = valueCell.text().trim();
      }
    } else if (label === "Data wpływu") {
      data.filingDate = $row.find(".info-list-value").text().trim();
    } else if (label === "Sąd") {
      data.court = $row.find(".info-list-value").text().trim();
    } else if (label === "Sędziowie") {
      const judgeText = $row.find(".info-list-value").text().trim();
      // Extract judge name before the slash (role description)
      const judgeMatch = judgeText.match(JUDGE_REGEX);
      if (judgeMatch) {
        data.judges = [judgeMatch[1].trim()];
      } else {
        data.judges = [judgeText];
      }
    } else if (label === "Symbol z opisem") {
      data.symbolDescription = $row.find(".info-list-value").text().trim();
    } else if (label === "Skarżony organ") {
      data.appealedBody = $row.find(".info-list-value").text().trim();
    } else if (label === "Treść wyniku") {
      data.resultContent = $row.find(".info-list-value").text().trim();
    }
  });

  // Parse verdict/sentence and justification from separate sections
  let verdict = "";
  let justification: string | null = null;

  $(".info-list-label-uzasadnienie").each((_, element) => {
    const $row = $(element);
    const label = $row.find(".lista-label").text().trim();
    const content = $row.find(".info-list-value-uzasadnienie").text().trim();

    if (label === "Sentencja") {
      verdict = content.replace(WHITESPACE_REGEX, " ").trim();
    } else if (label === "Uzasadnienie") {
      justification = content.replace(WHITESPACE_REGEX, " ").trim();
    }
  });

  // Fallback: if no separate sections, try old method
  if (!verdict) {
    verdict = $(".info-list-value-uzasadnienie")
      .first()
      .text()
      .trim()
      .replace(WHITESPACE_REGEX, " ")
      .trim();
  }

  data.verdict = verdict;
  data.justification = justification;

  return data as CourtRuling;
}

function parseRulingList(html: string): RulingListItem[] {
  const $ = load(html);
  const rulings: RulingListItem[] = [];

  $("table.info-list.pb-none").each((_, table) => {
    const $table = $(table);

    const firstRow = $table.find("tr.niezaznaczona").first();
    const link = firstRow.find("a");

    if (link.length > 0) {
      const href = link.attr("href") || "";
      const fullText = link.text().trim();

      const match = fullText.match(HEADER_REGEX);

      let signature = "";
      let type = "";

      if (match) {
        signature = match[1].trim();
        type = match[2].trim();
      } else {
        signature = fullText;
      }

      const secondRow = $table.find("tr.niezaznaczona").last();
      const summary = secondRow.find("td").text().trim();

      rulings.push({
        href: href.startsWith("/")
          ? `https://orzeczenia.nsa.gov.pl${href}`
          : href,
        signature,
        type,
        summary,
      });
    }
  });

  return rulings;
}

async function getRulingData(url: string): Promise<CourtRuling | null> {
  try {
    const response = await fetch(url, {
      // @ts-expect-error - Node.js fetch extension
      rejectUnauthorized: false,
    });
    const html = await response.text();
    const parsedData = parseRulingHtml(html);
    return parsedData;
  } catch (error) {
    console.error("Error fetching ruling data:", error);
    return null;
  }
}

async function getRulingList(url: string): Promise<RulingListItem[]> {
  try {
    const response = await fetch(url, {
      // @ts-expect-error - Node.js fetch extension
      rejectUnauthorized: false,
    });
    const html = await response.text();
    const rulings = parseRulingList(html);
    return rulings;
  } catch (error) {
    console.error("Error fetching ruling list:", error);
    return [];
  }
}

async function saveRulingsToDatabase(
  rulings: CourtRuling[],
  sourceUrls: string[]
): Promise<string[]> {
  console.log(`Saving ${rulings.length} rulings to database...`);

  const insertData = rulings.map((ruling, index) => ({
    signature: ruling.signature,
    type: ruling.type,
    rulingDate: ruling.rulingDate ? new Date(ruling.rulingDate) : null,
    status: ruling.status || null,
    filingDate: ruling.filingDate ? new Date(ruling.filingDate) : null,
    court: ruling.court || null,
    judges: ruling.judges || [],
    symbolDescription: ruling.symbolDescription || null,
    appealedBody: ruling.appealedBody || null,
    resultContent: ruling.resultContent || null,
    verdict: ruling.verdict || null,
    justification: ruling.justification || null,
    sourceUrl: sourceUrls[index] || null,
  }));

  try {
    const inserted = await db
      .insert(courtRuling)
      .values(insertData)
      .returning({ id: courtRuling.id });
    console.log(`Successfully saved ${insertData.length} rulings to database`);
    return inserted.map((r) => r.id);
  } catch (error) {
    console.error("Error saving rulings to database:", error);
    throw error;
  }
}

async function enqueueRulingsForEmbedding(rulingIds: string[]) {
  console.log(
    `Enqueuing ${rulingIds.length} rulings for embedding processing...`
  );

  for (const rulingId of rulingIds) {
    await courtRulingEmbeddingQueue.send({ rulingId });
  }

  console.log(`Successfully enqueued ${rulingIds.length} rulings`);
}

(async () => {
  try {
    const totalPages = 250_000;
    let totalSaved = 0;

    for (let page = 1; page <= totalPages; page++) {
      console.log(`\n=== Processing page ${page}/${totalPages} ===`);
      const pageUrl = `https://orzeczenia.nsa.gov.pl/cbo/find?p=${page}`;

      // Get ruling items to extract URLs
      const rulingItems = await getRulingList(pageUrl);
      const hrefs = rulingItems.map((item) => item.href);

      if (hrefs.length === 0) {
        console.log(`No rulings found on page ${page}, skipping...`);
        continue;
      }

      // Fetch all ruling details
      const rulings = await Promise.all(
        hrefs.map((href) => getRulingData(href))
      );

      const validRulings = rulings.filter((r): r is CourtRuling => r !== null);
      console.log(
        `Successfully fetched ${validRulings.length} rulings from page ${page}`
      );

      // Save to database
      const rulingIds = await saveRulingsToDatabase(validRulings, hrefs);

      // Enqueue for embedding processing
      await enqueueRulingsForEmbedding(rulingIds);

      totalSaved += validRulings.length;
    }

    console.log("\n=== Completed ===");
    console.log(`Total rulings saved: ${totalSaved}`);

    // Close database connection
    await client.end();
  } catch (error) {
    console.error("Error in main execution:", error);
    await client.end();
    process.exit(1);
  }
})();
