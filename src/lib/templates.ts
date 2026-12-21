import { formatUsd } from "./format";
import type { Company, FilingSummary, Industry, PeerRow } from "./types";
import { INDUSTRY_LABELS } from "./types";

export interface OutreachTemplate {
  id: string;
  label: string;
  industries: Industry[];
  subject: string;
  body: string;
  updatedAt?: string;
}

/**
 * Starting drafts, picked by industry. Text in [brackets] is for the sender to
 * fill in. Claims about Thirst Project should be checked against current
 * numbers before anything is sent.
 */
export const TEMPLATES: OutreachTemplate[] = [
  {
    id: "beverage_cpg",
    label: "Beverage and CPG",
    industries: ["beverage_cpg"],
    subject: "Water access partnership with Thirst Project",
    body: `Hi {{first}},

I work with Thirst Project, a youth-led nonprofit that funds freshwater wells and water projects in communities without safe drinking water.

{{hook}}

Water sits at the center of what {{company}} makes, so I think there is a real fit here. Students in our school programs raise money for wells, and corporate partners let us fund entire communities instead of one project at a time. [One line on a current project, its location and its cost.]

Would you be open to a 20-minute call in the next few weeks to see whether this lines up with {{company}}'s giving priorities? I can send a one-page overview first if that is easier.

Thank you,
{{sender}}`,
  },
  {
    id: "outdoor_apparel",
    label: "Outdoor and apparel",
    industries: ["outdoor_apparel"],
    subject: "Thirst Project and {{company}}",
    body: `Hi {{first}},

I work with Thirst Project, a youth-led nonprofit that funds freshwater wells and water projects in communities without safe drinking water.

{{hook}}

{{company}}'s customers care about where their water comes from and who has access to it. We work with brands on campaigns where a product, a trip or an event funds a named well, and students in our school programs carry the story to their own communities. [One line on a recent brand campaign or a project that needs a sponsor.]

Could we set up a short call this month? I would like to hear what {{company}} looks for in a nonprofit partner and share a couple of ways this could work.

Thank you,
{{sender}}`,
  },
  {
    id: "tech",
    label: "Technology",
    industries: ["tech"],
    subject: "Student-led water projects: a partnership idea for {{company}}",
    body: `Hi {{first}},

I work with Thirst Project, a youth-led nonprofit that funds freshwater wells and water projects in communities without safe drinking water.

{{hook}}

Most of our fundraising is done by high school and college students, which makes us a good match for companies that invest in young people and in employee giving. Partners support us through grants, matching gift campaigns and team volunteer events, and each one is tied to a specific water project they can follow. [One line on a current project and what a grant of a given size would fund.]

Would you have 20 minutes in the coming weeks to talk about whether this fits {{company}}'s social impact work? Happy to send a short overview ahead of time.

Thank you,
{{sender}}`,
  },
  {
    id: "entertainment",
    label: "Entertainment companies",
    industries: ["entertainment"],
    subject: "Entertainment partnership opportunity with Thirst Project",
    body: `Hi {{first}},

My name is {{sender_name}}, and I’m reaching out on behalf of Thirst Project (https://www.thirstproject.org/) to explore a potential partnership with {{company}}.

Thirst Project is a nonprofit working to end the global water crisis by helping communities gain access to safe, clean drinking water through youth-led fundraising and sustainable water projects.

Entertainment companies like {{company}} have the ability to engage audiences and raise awareness of important causes. We would love to explore how your platform and creative community could help bring attention to the global water crisis and support our mission.

Would you be open to supporting Thirst Project through a financial contribution, event sponsorship, or awareness campaign? We’d be happy to discuss recognition opportunities, such as event acknowledgment, logo placement, or social media promotion, depending on the partnership.

If you’re interested, we’d love to schedule a brief conversation. If someone else handles community impact or charitable partnerships, I’d greatly appreciate a connection to the appropriate person.

Thank you for your time and consideration!

Best,
{{sender}}`,
  },
  {
    id: "small_business",
    label: "Small businesses",
    industries: [],
    subject: "Community partnership with Thirst Project",
    body: `Hi {{first}},

My name is {{sender_name}}, and I’m reaching out on behalf of Thirst Project (https://www.thirstproject.org/) to explore a potential partnership with {{company}}.

Thirst Project is a nonprofit working to end the global water crisis by helping communities gain access to safe, clean drinking water through youth-led fundraising and sustainable water projects.

As a Los Angeles–based nonprofit, we would love to partner with local businesses like {{company}} to bring our community together around a meaningful global cause.

Would you be open to supporting Thirst Project through a financial contribution, checkout round-up, or community fundraising event? We’d be happy to discuss recognition opportunities and explore a partnership that aligns with your business.

If you’re interested, we’d love to schedule a brief conversation. If someone else handles partnerships or charitable contributions, I’d greatly appreciate a connection to the appropriate person.

Thank you for your time and consideration!

Best,
{{sender}}`,
  },
  {
    id: "general",
    label: "General",
    industries: ["water_industrial", "financial", "retail", "other"],
    subject: "Introducing Thirst Project to {{company}}",
    body: `Hi {{first}},

I work with Thirst Project, a youth-led nonprofit that funds freshwater wells and water projects in communities without safe drinking water.

{{hook}}

We partner with companies through grants, employee giving and sponsored projects, and every gift is tied to a specific community water project. [One line on a current project and its cost.]

Would you be open to a 20-minute call in the next few weeks to see whether this fits {{company}}'s giving priorities? I can send a one-page overview first if that is easier.

Thank you,
{{sender}}`,
  },
];

export function templateFor(industry: Industry, templates: OutreachTemplate[] = TEMPLATES): OutreachTemplate {
  return templates.find((t) => t.industries.includes(industry)) ?? templates.find((t) => t.id === "general") ?? templates.find((t) => !t.industries.length) ?? templates[0] ?? TEMPLATES[TEMPLATES.length - 1];
}

export const TEMPLATE_TOKENS = ["first", "company", "hook", "sender_name", "sender"] as const;
export const MAX_PERSONAL_TEMPLATES = 100;
export function validateTemplate(value: unknown): OutreachTemplate {
  if (!value || typeof value !== "object") throw new Error("Invalid template.");
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || !/^[a-z0-9][a-z0-9_-]{0,99}$/.test(row.id)) throw new Error("Invalid template ID.");
  if (typeof row.label !== "string" || !row.label.trim() || row.label.length > 80) throw new Error("Enter a template name of 1–80 characters.");
  if (typeof row.subject !== "string" || !row.subject.trim() || row.subject.length > 200) throw new Error("Enter a subject of 1–200 characters.");
  if (typeof row.body !== "string" || !row.body.trim() || row.body.length > 5000) throw new Error("Enter a message of 1–5,000 characters.");
  if (!Array.isArray(row.industries) || !row.industries.every((industry) => typeof industry === "string" && Object.hasOwn(INDUSTRY_LABELS, industry))) throw new Error("Choose valid industries.");
  const text = row.subject + "\n" + row.body;
  for (const match of text.matchAll(/\{\{([\s\S]*?)\}\}/g)) {
    if (!(TEMPLATE_TOKENS as readonly string[]).includes(match[1])) throw new Error(`Unknown placeholder {{${match[1]}}}. Use {{first}}, {{company}}, {{hook}}, {{sender_name}} or {{sender}}.`);
  }
  if (text.replace(/\{\{[\s\S]*?\}\}/g, "").includes("{{") || text.replace(/\{\{[\s\S]*?\}\}/g, "").includes("}}")) throw new Error("A placeholder has unmatched braces.");
  return { id: row.id, label: row.label.trim(), subject: row.subject.trim(), body: row.body,
    industries: [...new Set(row.industries)] as Industry[], ...(typeof row.updatedAt === "string" ? {updatedAt: row.updatedAt} : {}) };
}
export function validatePersonalTemplates(value: unknown): OutreachTemplate[] {
  if (!Array.isArray(value) || value.length > MAX_PERSONAL_TEMPLATES) throw new Error(`A library can contain up to ${MAX_PERSONAL_TEMPLATES} personal templates.`);
  const templates = value.map(validateTemplate);
  if (new Set(templates.map((template) => template.id)).size !== templates.length) throw new Error("The file contains duplicate template IDs.");
  return templates;
}
export function mergeTemplates(personal: OutreachTemplate[]): OutreachTemplate[] {
  const templates = new Map(TEMPLATES.map((template) => [template.id, template]));
  for (const template of personal) templates.set(template.id, template);
  return [...templates.values()];
}
export function parseTemplateBackup(text: string): OutreachTemplate[] {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new Error("Choose a valid JSON template backup."); }
  if (!data || typeof data !== "object" || !("version" in data) || data.version !== 1 || !("templates" in data)) throw new Error("Choose a Sponsor Scout template backup (version 1).");
  return validatePersonalTemplates(data.templates);
}
export function templateBackup(templates: OutreachTemplate[]): string {
  return JSON.stringify({version: 1, templates: validatePersonalTemplates(templates)}, null, 2);
}

/** One sentence that shows the sender did their homework, drawn from the evidence on file. */
export function hookLine(company: Company, filing: FilingSummary | null, peers: PeerRow[]): string {
  const giver = filing?.name ?? company.name;
  if (peers.length > 0) {
    const names = [...new Set(peers.map((p) => p.peerNonprofit))];
    const listed = names.length > 2 ? `${names.slice(0, 2).join(", ")} and others` : names.join(" and ");
    const year = peers.find((p) => p.year)?.year;
    return `I noticed that ${giver} has supported ${listed}${year ? ` (${year} filing)` : ""}, so I know water access is something you already fund.`;
  }
  if (filing?.stats && filing.stats.waterCount > 0) {
    return `I saw that ${giver} made ${filing.stats.waterCount} water-related grant${
      filing.stats.waterCount === 1 ? "" : "s"
    } in ${filing.taxYear}, totaling ${formatUsd(filing.stats.waterAmount)}.`;
  }
  if (company.research.waterFocus === "yes") {
    return `I have been reading about ${company.name}'s water commitments and wanted to introduce our work.`;
  }
  if (company.research.focusAreas.length > 0) {
    return `I know ${company.name} invests in ${company.research.focusAreas
      .slice(0, 2)
      .join(" and ")
      .toLowerCase()}, which is where our work with students overlaps with yours.`;
  }
  return `[One sentence on why ${company.name} specifically: a program, a statement or a recent gift you found.]`;
}

export function fillTemplate(text: string, values: Record<string, string>): string {
  // The sender may include a multi-line signature. Introductions use its first line.
  const senderName = values.sender_name ?? values.sender?.split(/\r?\n/, 1)[0].trim();
  const templateValues: Record<string, string | undefined> = { ...values, sender_name: senderName };
  return text.replace(/\{\{(\w+)\}\}/g, (whole, key: string) => templateValues[key] ?? whole);
}
