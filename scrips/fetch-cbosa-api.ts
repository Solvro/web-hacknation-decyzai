import { load } from "cheerio";

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

// Configuration
const API_BASE_URL =
  process.env.API_BASE_URL || "http://localhost:3000/api/court-rulings";
const BATCH_SIZE = 10; // Number of rulings to send per API request
const DELAY_BETWEEN_PAGES = 5000; // 5 seconds between pages
const DELAY_BETWEEN_BATCHES = 1000; // 1 second between API uploads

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
  rulingDate: string | null;
  status: string | null;
  filingDate: string | null;
  court: string | null;
  judges: string[];
  symbolDescription: string | null;
  appealedBody: string | null;
  resultContent: string | null;
  verdict: string | null;
  justification: string | null;
  sourceUrl: string | null;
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

  if (!data.signature) {
    parsingIssues.push("Missing signature");
  }
  if (!data.type) {
    parsingIssues.push("Missing ruling type");
  }
  if (!data.verdict) {
    parsingIssues.push("Missing verdict");
  }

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

  return {
    signature: data.signature || "",
    type: data.type || "",
    rulingDate: data.rulingDate || null,
    status: data.status || null,
    filingDate: data.filingDate || null,
    court: data.court || null,
    judges: data.judges || [],
    symbolDescription: data.symbolDescription || null,
    appealedBody: data.appealedBody || null,
    resultContent: data.resultContent || null,
    verdict: data.verdict || null,
    justification: data.justification || null,
    sourceUrl: null, // Will be set by caller
  };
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

  if (parsingIssues.length > 0) {
    logger.warn("Ruling list parsing issues:", {
      totalTables: tables.length,
      validRulings: rulings.length,
      issues: parsingIssues.slice(0, 5),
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
    const parsedData = parseRulingHtml(html);
    parsedData.sourceUrl = url;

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

async function uploadRulingsToAPI(rulings: CourtRuling[]): Promise<boolean> {
  const startTime = Date.now();

  logger.info(`Uploading ${rulings.length} rulings to API`, {
    apiUrl: API_BASE_URL,
    rulingCount: rulings.length,
    sampleSignatures: rulings.slice(0, 3).map((r) => r.signature),
  });

  try {
    const response = await fetch(API_BASE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ rulings }),
    });

    const duration = Date.now() - startTime;

    if (!response.ok) {
      const errorText = await response.text();
      logger.error(
        `API upload failed with status ${response.status}`,
        errorText,
        {
          status: response.status,
          statusText: response.statusText,
          rulingCount: rulings.length,
          durationMs: duration,
        }
      );
      return false;
    }

    const result = await response.json();

    logger.success(
      `Successfully uploaded ${result.inserted || 0} rulings via API`,
      {
        ...result,
        durationMs: duration,
      }
    );

    return true;
  } catch (error) {
    const duration = Date.now() - startTime;
    logger.error("Failed to upload rulings to API", error, {
      durationMs: duration,
      rulingCount: rulings.length,
      apiUrl: API_BASE_URL,
    });
    return false;
  }
}

(async () => {
  const scriptStartTime = Date.now();

  logger.info("Starting court rulings data scraping script (API mode)", {
    totalPages: 250_000,
    targetSite: "orzeczenia.nsa.gov.pl",
    apiBaseUrl: API_BASE_URL,
    batchSize: BATCH_SIZE,
    delayBetweenPages: DELAY_BETWEEN_PAGES,
    scriptVersion: "2.0-api",
  });

  try {
    const totalPages = 250_000;
    let totalSaved = 0;
    let totalProcessed = 0;
    let pagesWithNoData = 0;
    let pagesWithErrors = 0;
    let consecutiveEmptyPages = 0;
    const maxConsecutiveEmptyPages = 10;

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

        consecutiveEmptyPages = 0;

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
            `No valid rulings could be parsed from page ${page}, skipping upload`
          );
          totalProcessed++;
          continue;
        }

        // Upload to API in batches
        let uploadedCount = 0;
        for (let i = 0; i < validRulings.length; i += BATCH_SIZE) {
          const batch = validRulings.slice(i, i + BATCH_SIZE);
          const success = await uploadRulingsToAPI(batch);

          if (success) {
            uploadedCount += batch.length;
          }

          // Small delay between batches
          if (i + BATCH_SIZE < validRulings.length) {
            await new Promise((resolve) =>
              setTimeout(resolve, DELAY_BETWEEN_BATCHES)
            );
          }
        }

        totalSaved += uploadedCount;
        totalProcessed++;

        const pageDuration = Date.now() - pageStartTime;

        logger.progress(page, totalPages, "Overall progress", {
          page,
          rulingsOnThisPage: validRulings.length,
          uploadedFromThisPage: uploadedCount,
          totalSaved,
          totalProcessed,
          pageProcessingTimeMs: pageDuration,
          estimatedTimeRemainingMs: (totalPages - page) * pageDuration,
          rulingsPerSecond: (
            totalSaved /
            ((Date.now() - scriptStartTime) / 1000)
          ).toFixed(2),
        });

        // Add delay to be respectful to the server
        await new Promise((resolve) =>
          setTimeout(resolve, DELAY_BETWEEN_PAGES)
        );
      } catch (pageError) {
        pagesWithErrors++;
        const pageDuration = Date.now() - pageStartTime;

        logger.error(`Failed to process page ${page}`, pageError, {
          page,
          pageUrl,
          processingTimeMs: pageDuration,
          totalPagesWithErrors: pagesWithErrors,
          canContinue: true,
        });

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
  } catch (error) {
    const totalDuration = Date.now() - scriptStartTime;
    logger.error("Critical error in main execution - script failed", error, {
      totalDurationMs: totalDuration,
      scriptUptime: `${Math.floor(totalDuration / 60_000)} minutes`,
    });
    process.exit(1);
  }
})();
