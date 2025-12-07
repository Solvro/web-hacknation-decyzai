import { load } from "cheerio";
import { courtRuling } from "../features/court-rulings/db";
import { courtRulingEmbeddingQueue } from "../features/court-rulings/queue/queue";
import { client, db } from "../lib/db/drizzle";

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

// Logging utilities
const logger = {
  info: (message: string, data?: any) => {
    const timestamp = new Date().toISOString();
    console.log(
      `[${timestamp}] INFO: ${message}`,
      data ? JSON.stringify(data, null, 2) : ""
    );
  },
  warn: (message: string, data?: any) => {
    const timestamp = new Date().toISOString();
    console.warn(
      `[${timestamp}] WARN: ${message}`,
      data ? JSON.stringify(data, null, 2) : ""
    );
  },
  error: (message: string, error?: any, context?: any) => {
    const timestamp = new Date().toISOString();
    console.error(`[${timestamp}] ERROR: ${message}`);
    if (error) {
      console.error(`[${timestamp}] ERROR DETAILS:`, error);
    }
    if (context) {
      console.error(
        `[${timestamp}] ERROR CONTEXT:`,
        JSON.stringify(context, null, 2)
      );
    }
  },
  success: (message: string, data?: any) => {
    const timestamp = new Date().toISOString();
    console.log(
      `[${timestamp}] SUCCESS: ${message}`,
      data ? JSON.stringify(data, null, 2) : ""
    );
  },
  progress: (
    current: number,
    total: number,
    operation: string,
    additionalData?: any
  ) => {
    const percentage = ((current / total) * 100).toFixed(2);
    const timestamp = new Date().toISOString();
    console.log(
      `[${timestamp}] PROGRESS: ${operation} - ${current}/${total} (${percentage}%)`,
      additionalData ? JSON.stringify(additionalData, null, 2) : ""
    );
  },
};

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
  const parsingIssues: string[] = [];

  const headerText = $(".war_header").text().trim();
  const headerMatch = headerText.match(HEADER_REGEX);

  if (headerMatch) {
    data.signature = headerMatch[1].trim();
    data.type = headerMatch[2].trim();
  } else {
    parsingIssues.push(`Could not parse header: "${headerText}"`);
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
    const fallbackVerdict = $(".info-list-value-uzasadnienie")
      .first()
      .text()
      .trim()
      .replace(WHITESPACE_REGEX, " ")
      .trim();

    if (fallbackVerdict) {
      verdict = fallbackVerdict;
      parsingIssues.push("Used fallback method for verdict extraction");
    } else {
      parsingIssues.push("No verdict found using any method");
    }
  }

  data.verdict = verdict;
  data.justification = justification;

  // Validate required fields
  if (!data.signature) {
    parsingIssues.push("Missing signature");
  }
  if (!data.type) {
    parsingIssues.push("Missing ruling type");
  }
  if (!data.verdict) {
    parsingIssues.push("Missing verdict");
  }

  // Log parsing issues if any
  if (parsingIssues.length > 0) {
    logger.warn(`Parsing issues for ruling ${data.signature || "unknown"}:`, {
      signature: data.signature,
      issues: parsingIssues,
      hasVerdict: !!data.verdict,
      hasJustification: !!data.justification,
      rulingDate: data.rulingDate,
      court: data.court,
    });
  }

  return data as CourtRuling;
}

function parseRulingList(html: string): RulingListItem[] {
  const $ = load(html);
  const rulings: RulingListItem[] = [];
  const parsingIssues: string[] = [];

  const tables = $("table.info-list.pb-none");

  if (tables.length === 0) {
    parsingIssues.push("No ruling tables found in HTML");
  }

  tables.each((tableIndex, table) => {
    const $table = $(table);

    const firstRow = $table.find("tr.niezaznaczona").first();
    const link = firstRow.find("a");

    if (link.length === 0) {
      parsingIssues.push(`Table ${tableIndex}: No link found in first row`);
      return;
    }

    const href = link.attr("href") || "";
    const fullText = link.text().trim();

    if (!href) {
      parsingIssues.push(`Table ${tableIndex}: Link has no href attribute`);
      return;
    }

    const match = fullText.match(HEADER_REGEX);

    let signature = "";
    let type = "";

    if (match) {
      signature = match[1].trim();
      type = match[2].trim();
    } else {
      signature = fullText;
      parsingIssues.push(
        `Table ${tableIndex}: Could not parse signature/type from "${fullText}"`
      );
    }

    const secondRow = $table.find("tr.niezaznaczona").last();
    const summary = secondRow.find("td").text().trim();

    const finalHref = href.startsWith("/")
      ? `https://orzeczenia.nsa.gov.pl${href}`
      : href;

    rulings.push({
      href: finalHref,
      signature,
      type,
      summary,
    });
  });

  // Log parsing issues if any
  if (parsingIssues.length > 0) {
    logger.warn("Ruling list parsing issues:", {
      totalTables: tables.length,
      validRulings: rulings.length,
      issues: parsingIssues.slice(0, 5), // Limit to first 5 issues
      issuesCount: parsingIssues.length,
    });
  }

  return rulings;
}

async function getRulingData(url: string): Promise<CourtRuling | null> {
  const startTime = Date.now();
  try {
    logger.info(`Fetching ruling data from: ${url}`);

    const response = await fetch(url, {
      // @ts-expect-error - Node.js fetch extension
      rejectUnauthorized: false,
    });

    if (!response.ok) {
      logger.warn(
        `HTTP error for ${url}: ${response.status} ${response.statusText}`
      );
      return null;
    }

    const html = await response.text();
    const parseStartTime = Date.now();
    logger.success(`html: ${html}`);
    const parsedData = parseRulingHtml(html);

    const parseDuration = Date.now() - parseStartTime;
    const totalDuration = Date.now() - startTime;

    logger.success(
      `Successfully parsed ruling: ${parsedData.signature || "unknown"}`,
      {
        signature: parsedData.signature,
        type: parsedData.type,
        parseTimeMs: parseDuration,
        totalTimeMs: totalDuration,
        url,
      }
    );

    return parsedData;
  } catch (error) {
    const duration = Date.now() - startTime;
    logger.error(`Failed to fetch/parse ruling data from ${url}`, error, {
      durationMs: duration,
      url,
    });
    return null;
  }
}

async function getRulingList(url: string): Promise<RulingListItem[]> {
  const startTime = Date.now();
  try {
    logger.info(`Fetching ruling list from page: ${url}`);

    const response = await fetch(url, {
      // @ts-expect-error - Node.js fetch extension
      rejectUnauthorized: false,
    });

    if (!response.ok) {
      logger.warn(
        `HTTP error fetching ruling list from ${url}: ${response.status} ${response.statusText}`
      );
      return [];
    }

    const html = await response.text();
    const parseStartTime = Date.now();

    const rulings = parseRulingList(html);

    const parseDuration = Date.now() - parseStartTime;
    const totalDuration = Date.now() - startTime;

    logger.success(
      `Successfully parsed ${rulings.length} ruling links from page`,
      {
        url,
        rulingCount: rulings.length,
        parseTimeMs: parseDuration,
        totalTimeMs: totalDuration,
        sampleSignatures: rulings.slice(0, 3).map((r) => r.signature),
      }
    );

    return rulings;
  } catch (error) {
    const duration = Date.now() - startTime;
    logger.error(`Failed to fetch/parse ruling list from ${url}`, error, {
      durationMs: duration,
      url,
    });
    return [];
  }
}

async function saveRulingsToDatabase(
  rulings: CourtRuling[],
  sourceUrls: string[]
): Promise<string[]> {
  const startTime = Date.now();

  logger.info(`Preparing to save ${rulings.length} rulings to database`, {
    rulingCount: rulings.length,
    sampleSignatures: rulings.slice(0, 3).map((r) => r.signature),
  });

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

  // Validate data before insertion
  const validationErrors: string[] = [];
  for (let i = 0; i < insertData.length; i++) {
    const ruling = insertData[i];
    if (!ruling.signature) {
      validationErrors.push(`Ruling ${i}: missing signature`);
    }
    if (!ruling.type) {
      validationErrors.push(`Ruling ${i}: missing type`);
    }
  }

  if (validationErrors.length > 0) {
    logger.warn("Data validation issues found:", { validationErrors });
  }

  try {
    const dbStartTime = Date.now();
    const inserted = await db
      .insert(courtRuling)
      .values(insertData)
      .returning({ id: courtRuling.id });

    const dbDuration = Date.now() - dbStartTime;
    const totalDuration = Date.now() - startTime;

    logger.success(
      `Successfully saved ${inserted.length} rulings to database`,
      {
        insertedCount: inserted.length,
        expectedCount: insertData.length,
        dbOperationTimeMs: dbDuration,
        totalTimeMs: totalDuration,
        validationErrors: validationErrors.length,
        ids: inserted.slice(0, 5).map((r) => r.id),
      }
    );

    return inserted.map((r) => r.id);
  } catch (error) {
    const duration = Date.now() - startTime;
    logger.error("Failed to save rulings to database", error, {
      durationMs: duration,
      rulingCount: rulings.length,
      sampleRulings: rulings.slice(0, 2).map((r) => ({
        signature: r.signature,
        type: r.type,
        hasVerdict: !!r.verdict,
      })),
    });
    throw error;
  }
}

async function enqueueRulingsForEmbedding(rulingIds: string[]) {
  const startTime = Date.now();

  logger.info(
    `Starting to enqueue ${rulingIds.length} rulings for embedding processing`,
    {
      rulingIdsCount: rulingIds.length,
      sampleIds: rulingIds.slice(0, 5),
    }
  );

  let successCount = 0;
  let failureCount = 0;
  const errors: Array<{ id: string; error: any }> = [];

  for (let i = 0; i < rulingIds.length; i++) {
    const rulingId = rulingIds[i];

    try {
      await courtRulingEmbeddingQueue.send({ rulingId });
      successCount++;

      // Log progress every 10 items or at the end
      if ((i + 1) % 10 === 0 || i === rulingIds.length - 1) {
        logger.progress(
          successCount + failureCount,
          rulingIds.length,
          "Enqueuing rulings for embedding",
          {
            successCount,
            failureCount,
            currentId: rulingId,
          }
        );
      }
    } catch (error) {
      failureCount++;
      errors.push({ id: rulingId, error });

      logger.error(
        `Failed to enqueue ruling ${rulingId} for embedding`,
        error,
        {
          rulingId,
          progress: `${successCount + failureCount}/${rulingIds.length}`,
        }
      );
    }
  }

  const totalDuration = Date.now() - startTime;

  if (failureCount === 0) {
    logger.success(
      `Successfully enqueued all ${successCount} rulings for embedding processing`,
      {
        totalDurationMs: totalDuration,
        successCount,
        avgTimePerItemMs: totalDuration / rulingIds.length,
      }
    );
  } else {
    logger.warn(
      `Enqueueing completed with ${failureCount} failures out of ${rulingIds.length} rulings`,
      {
        successCount,
        failureCount,
        totalDurationMs: totalDuration,
        errorSample: errors.slice(0, 3),
      }
    );
  }
}

(async () => {
  const scriptStartTime = Date.now();

  logger.info("Starting court rulings data scraping script", {
    totalPages: 250_000,
    targetSite: "orzeczenia.nsa.gov.pl",
    scriptVersion: "1.0",
  });

  try {
    const totalPages = 250_000;
    let totalSaved = 0;
    let totalProcessed = 0;
    let pagesWithNoData = 0;
    let pagesWithErrors = 0;
    let consecutiveEmptyPages = 0;
    const maxConsecutiveEmptyPages = 10; // Stop if we hit too many empty pages

    for (let page = 1; page <= totalPages; page++) {
      const pageStartTime = Date.now();
      const pageUrl = `https://orzeczenia.nsa.gov.pl/cbo/find?p=${page}`;

      try {
        logger.info(`Starting processing of page ${page}/${totalPages}`, {
          page,
          totalPages,
          progressPercent: ((page / totalPages) * 100).toFixed(2),
          pagesProcessedSoFar: page - 1,
          totalSavedSoFar: totalSaved,
          avgRulingsPerPage:
            totalProcessed > 0 ? (totalSaved / totalProcessed).toFixed(2) : "0",
        });

        // Get ruling items to extract URLs
        const rulingItems = await getRulingList(pageUrl);
        const hrefs = rulingItems.map((item) => item.href);

        if (hrefs.length === 0) {
          pagesWithNoData++;
          consecutiveEmptyPages++;

          logger.warn(`No rulings found on page ${page}`, {
            page,
            consecutiveEmptyPages,
            totalPagesWithNoData: pagesWithNoData,
            url: pageUrl,
          });

          // If we've hit many consecutive empty pages, we might be at the end
          if (consecutiveEmptyPages >= maxConsecutiveEmptyPages) {
            logger.info(
              `Reached ${maxConsecutiveEmptyPages} consecutive empty pages, likely reached end of data`,
              {
                currentPage: page,
                consecutiveEmptyPages,
                totalProcessed,
                totalSaved,
              }
            );
            break;
          }
          continue;
        }

        consecutiveEmptyPages = 0; // Reset counter when we find data

        // Fetch all ruling details
        logger.info(
          `Fetching ${hrefs.length} ruling details from page ${page}`
        );

        const fetchStartTime = Date.now();
        const rulings = await Promise.all(
          hrefs.map((href) => getRulingData(href))
        );
        const fetchDuration = Date.now() - fetchStartTime;

        const validRulings = rulings.filter(
          (r): r is CourtRuling => r !== null
        );
        const failedRulings = rulings.length - validRulings.length;

        logger.success(`Completed processing page ${page}`, {
          page,
          totalUrls: hrefs.length,
          validRulings: validRulings.length,
          failedRulings,
          successRate: `${((validRulings.length / hrefs.length) * 100).toFixed(
            2
          )}%`,
          fetchTimeMs: fetchDuration,
          avgFetchTimePerRulingMs: fetchDuration / hrefs.length,
        });

        if (validRulings.length === 0) {
          logger.warn(
            `No valid rulings could be parsed from page ${page}, skipping database operations`
          );
          totalProcessed++;
          continue;
        }

        // Save to database
        const rulingIds = await saveRulingsToDatabase(validRulings, hrefs);

        // Enqueue for embedding processing
        await enqueueRulingsForEmbedding(rulingIds);

        totalSaved += validRulings.length;
        totalProcessed++;

        const pageDuration = Date.now() - pageStartTime;

        logger.progress(page, totalPages, "Overall progress", {
          page,
          rulingsOnThisPage: validRulings.length,
          totalSaved,
          totalProcessed,
          pageProcessingTimeMs: pageDuration,
          estimatedTimeRemainingMs: (totalPages - page) * pageDuration,
          rulingsPerSecond: (
            totalSaved /
            ((Date.now() - scriptStartTime) / 1000)
          ).toFixed(2),
        });

        // Add a small delay to be respectful to the server
        await new Promise((resolve) => setTimeout(resolve, 100));
      } catch (pageError) {
        pagesWithErrors++;
        const pageDuration = Date.now() - pageStartTime;

        logger.error(`Failed to process page ${page}`, pageError, {
          page,
          pageUrl,
          processingTimeMs: pageDuration,
          totalPagesWithErrors: pagesWithErrors,
          canContinue: true, // We can continue with next page
        });

        // Continue with next page despite errors
        totalProcessed++;
      }
    }

    const totalDuration = Date.now() - scriptStartTime;
    const avgRulingsPerPage =
      totalProcessed > 0 ? (totalSaved / totalProcessed).toFixed(2) : "0";
    const rulingsPerSecond = (totalSaved / (totalDuration / 1000)).toFixed(2);

    logger.success("Script completed successfully!", {
      totalPagesAttempted: totalPages,
      pagesProcessed: totalProcessed,
      pagesWithNoData,
      pagesWithErrors,
      totalRulingsSaved: totalSaved,
      totalDurationMs: totalDuration,
      totalDurationHuman: `${Math.floor(totalDuration / 3_600_000)}h ${Math.floor(
        (totalDuration % 3_600_000) / 60_000
      )}m`,
      avgRulingsPerPage,
      rulingsPerSecond,
      finalProgress:
        totalProcessed > 0
          ? `${((totalProcessed / totalPages) * 100).toFixed(2)}%`
          : "0%",
    });

    // Close database connection
    await client.end();
    logger.info("Database connection closed successfully");
  } catch (error) {
    const totalDuration = Date.now() - scriptStartTime;
    logger.error("Critical error in main execution - script failed", error, {
      totalDurationMs: totalDuration,
      scriptUptime: `${Math.floor(totalDuration / 60_000)} minutes`,
    });
    await client.end();
    process.exit(1);
  }
})();
