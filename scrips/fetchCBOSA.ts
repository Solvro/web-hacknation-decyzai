import * as cheerio from 'cheerio';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { courtRuling } from '../lib/db/schema';
import { config } from 'dotenv';

// Load environment variables
config({ path: '.env.local' });

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

// Database connection - fallback to docker-compose defaults
const postgresUrl = process.env.POSTGRES_URL || 'postgresql://postgres:postgres@localhost:5432/ai_chatbot';
const client = postgres(postgresUrl);
const db = drizzle(client);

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
}

interface RulingListItem {
    href: string;
    signature: string;
    type: string;
    summary: string;
}



function parseRulingHtml(html: string): CourtRuling {
    const $ = cheerio.load(html);
    const data: Partial<CourtRuling> = {};

    const headerText = $('.war_header').text().trim();
    const headerMatch = headerText.match(/^(.+?)\s*-\s*(.+)$/);

    if (headerMatch) {
        data.signature = headerMatch[1].trim();
        data.type = headerMatch[2].trim();
    }

    $('.info-list tr.niezaznaczona').each((_, element) => {
        const $row = $(element);
        const label = $row.find('.lista-label').text().trim();

        if (label === 'Data orzeczenia') {
            const valueCell = $row.find('.info-list-value');
            const tableCells = valueCell.find('table td');
            if (tableCells.length >= 2) {
                data.rulingDate = $(tableCells[0]).text().trim();
                data.status = $(tableCells[1]).text().trim();
            } else {
                data.rulingDate = valueCell.text().trim();
            }
        }
        else if (label === 'Data wpływu') {
            data.filingDate = $row.find('.info-list-value').text().trim();
        }
        else if (label === 'Sąd') {
            data.court = $row.find('.info-list-value').text().trim();
        }
        else if (label === 'Sędziowie') {
            const judgeText = $row.find('.info-list-value').text().trim();
            // Extract judge name before the slash (role description)
            const judgeMatch = judgeText.match(/^([^\/]+)/);
            if (judgeMatch) {
                data.judges = [judgeMatch[1].trim()];
            } else {
                data.judges = [judgeText];
            }
        }
        else if (label === 'Symbol z opisem') {
            data.symbolDescription = $row.find('.info-list-value').text().trim();
        }
        else if (label === 'Skarżony organ') {
            data.appealedBody = $row.find('.info-list-value').text().trim();
        }
        else if (label === 'Treść wyniku') {
            data.resultContent = $row.find('.info-list-value').text().trim();
        }
    });

    // Parse verdict/sentence
    const verdictText = $('.info-list-value-uzasadnienie').text().trim();
    data.verdict = verdictText.replace(/\s+/g, ' ').trim();

    return data as CourtRuling;
}

function parseRulingList(html: string): RulingListItem[] {
    const $ = cheerio.load(html);
    const rulings: RulingListItem[] = [];

    $('table.info-list.pb-none').each((_, table) => {
        const $table = $(table);

        const firstRow = $table.find('tr.niezaznaczona').first();
        const link = firstRow.find('a');

        if (link.length > 0) {
            const href = link.attr('href') || '';
            const fullText = link.text().trim();

            const match = fullText.match(/^(.+?)\s*-\s*(.+)$/);

            let signature = '';
            let type = '';

            if (match) {
                signature = match[1].trim();
                type = match[2].trim();
            } else {
                signature = fullText;
            }

            const secondRow = $table.find('tr.niezaznaczona').last();
            const summary = secondRow.find('td').text().trim();

            rulings.push({
                href: href.startsWith('/') ? `https://orzeczenia.nsa.gov.pl${href}` : href,
                signature,
                type,
                summary
            });
        }
    });

    return rulings;
}

async function getRulingData(url: string): Promise<CourtRuling | null> {
    try {
        const response = await fetch(url, {
            // @ts-ignore - Node.js fetch extension
            rejectUnauthorized: false
        });
        const html = await response.text();
        const parsedData = parseRulingHtml(html);
        return parsedData;
    } catch (error) {
        console.error('Error fetching ruling data:', error);
        return null;
    }
}

async function getRulingList(url: string): Promise<RulingListItem[]> {
    try {
        const response = await fetch(url, {
            // @ts-ignore - Node.js fetch extension
            rejectUnauthorized: false
        });
        const html = await response.text();
        const rulings = parseRulingList(html);
        return rulings;
    } catch (error) {
        console.error('Error fetching ruling list:', error);
        return [];
    }
}

async function getAllRulingsFromPage(pageUrl: string): Promise<CourtRuling[]> {
    console.log(`Fetching list from: ${pageUrl}`);

    const rulingItems = await getRulingList(pageUrl);
    console.log(`Found ${rulingItems.length} rulings on this page`);

    const hrefs = rulingItems.map(item => item.href);

    console.log(`Fetching details for ${hrefs.length} rulings...`);
    const rulings = await Promise.all(
        hrefs.map(href => getRulingData(href))
    );

    const validRulings = rulings.filter((r): r is CourtRuling => r !== null);
    console.log(`Successfully fetched ${validRulings.length} rulings`);

    return validRulings;
}

async function saveRulingsToDatabase(rulings: CourtRuling[], sourceUrls: string[]) {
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
        sourceUrl: sourceUrls[index] || null,
    }));

    try {
        await db.insert(courtRuling).values(insertData);
        console.log(`Successfully saved ${insertData.length} rulings to database`);
    } catch (error) {
        console.error('Error saving rulings to database:', error);
        throw error;
    }
}

(async () => {
    try {
        const totalPages = 10;
        let totalSaved = 0;

        for (let page = 1; page <= totalPages; page++) {
            console.log(`\n=== Processing page ${page}/${totalPages} ===`);
            const pageUrl = `https://orzeczenia.nsa.gov.pl/cbo/find?p=${page}`;

            // Get ruling items to extract URLs
            const rulingItems = await getRulingList(pageUrl);
            const hrefs = rulingItems.map(item => item.href);

            if (hrefs.length === 0) {
                console.log(`No rulings found on page ${page}, skipping...`);
                continue;
            }

            // Fetch all ruling details
            const rulings = await Promise.all(
                hrefs.map(href => getRulingData(href))
            );

            const validRulings = rulings.filter((r): r is CourtRuling => r !== null);
            console.log(`Successfully fetched ${validRulings.length} rulings from page ${page}`);

            // Save to database
            await saveRulingsToDatabase(validRulings, hrefs);
            totalSaved += validRulings.length;

            // Small delay between pages to avoid overwhelming the server
            if (page < totalPages) {
                console.log('Waiting 2 seconds before next page...');
                await new Promise(resolve => setTimeout(resolve, 2000));
            }
        }

        console.log(`\n=== Completed ===`);
        console.log(`Total rulings saved: ${totalSaved}`);

        // Close database connection
        await client.end();
    } catch (error) {
        console.error('Error in main execution:', error);
        await client.end();
        process.exit(1);
    }
})();