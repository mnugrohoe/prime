import "server-only";
import { renderToBuffer } from "@react-pdf/renderer";
import type { CurrentUser } from "@/features/auth";
import { findUserSettings } from "@/features/users";
import { parseMonthKey, toIsoDay, todayIn } from "@/lib/dates";
import { intlLocales, type Locale } from "@/lib/i18n/config";
import { messagesFor } from "@/lib/i18n/dictionaries";
import type { NumberFormat } from "@/lib/money";
import { ReportDocument } from "./reports-document";
import { loadReport, parsePerson } from "./reports.data";
import { pdfTabs } from "./reports.rules";

// The PDF of the selected report (R4.6, Q88): the tab, month and person the page shows, made on the server with
// @react-pdf/renderer (React 19 is in its peer range; Next.js keeps it outside the server bundle by default).
// Its built-in Helvetica has no Korean, Japanese or Chinese letters, so those readers get the English labels;
// names and amounts are as typed.

const latin = new Set<string>(["en", "id"]);

/** The PDF for `?month=…&person=…&tab=…` (`tab=all`: every tab, each from a new page), as a download. */
export async function reportPdfResponse(user: CurrentUser, query: URLSearchParams): Promise<Response> {
  try {
    const today = toIsoDay(todayIn(user.timezone));
    const month = parseMonthKey(query.get("month") ?? undefined) ?? today.slice(0, 7);
    const person = parsePerson(query.get("person") ?? undefined);
    const tabs = pdfTabs(query.get("tab") ?? undefined);
    const name = tabs.length === 1 ? tabs[0] : "all";
    const labels = latin.has(user.locale) ? user.locale : "en";
    const [messages, own, report] = await Promise.all([messagesFor(labels), findUserSettings(user.id), loadReport(month, person, today)]);
    const file = await renderToBuffer(
      <ReportDocument
        report={report}
        tabs={tabs}
        t={messages.reports}
        people={messages.people}
        format={(own?.numberFormat ?? "id") as NumberFormat}
        locale={intlLocales[labels as Locale]}
        made={today}
      />,
    );
    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="prime-${name}-${month}${person ? `-${person.toLowerCase()}` : ""}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(`[reports] pdf failed: ${error instanceof Error ? error.message : String(error)}`);
    return new Response(null, { status: 500 });
  }
}
