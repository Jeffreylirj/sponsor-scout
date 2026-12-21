"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useMemo, useState } from "react";
import { sameCompany } from "@/lib/names";
import { formatDate, formatUsdExact } from "@/lib/format";
import { sponsorshipHistory } from "@/lib/sponsorships";
import { useStore, type OutreachEntry } from "@/lib/store";
import type { Company, FactorKey, FilingSummary, Industry, PeerRow, ScoreCategory, ScoreResult, ScoringConfig, Sponsorship, Tier } from "@/lib/types";
import { INDUSTRY_LABELS, SCORE_CATEGORIES, SCORE_CATEGORY_LABELS } from "@/lib/types";
import { Bar, type BarTone, ConfidenceText, External, TierMark } from "./ui";
import { AS_OF_YEAR, score, useConfig } from "./useScore";
import { LA_LABELS } from "@/lib/local-presence";

export interface TableEntry {
  company: Company;
  filing: FilingSummary | null;
  alreadyPartner: boolean;
}

interface Row extends TableEntry {
  result: ScoreResult;
  href: string;
  savedLookup: boolean;
  history: Sponsorship[];
}

type SortKey = "name" | "overall" | FactorKey;

const COLUMNS: { key: SortKey; label: string; title?: string }[] = [
  { key: "overall", label: "Score" },
  { key: "mission_alignment", label: "Mission", title: "Mission alignment" },
  { key: "peer_signal", label: "Peers", title: "Peer signal" },
  { key: "capacity_fit", label: "Capacity", title: "Capacity fit" },
  { key: "accessibility", label: "Access", title: "Accessibility" },
  { key: "confidence", label: "Confidence" },
];

const TIERS: Tier[] = ["A", "B", "C", "D"];

function CompanyCell({ row }: { row: Row }) {
  return <td>
    <Link href={row.href} className="company-link">{row.company.name}</Link>
    <span className="sub">
      {[
        INDUSTRY_LABELS[row.company.industry],
        row.filing?.name ?? (row.company.foundation.status === "none_found" ? "No foundation found" : "Foundation not confirmed"),
        row.alreadyPartner ? "Existing partner" : row.result.category === "renewal" ? "Previous sponsor" : "",
        row.savedLookup ? "Saved lookup" : "",
      ].filter(Boolean).join("  ·  ")}
    </span>
  </td>;
}

function ValuesStatus({ row }: { row: Row }) {
  const check = row.result.ethics.check;
  return check === "conflict" ? <span className="renewal-warning">Not a fit</span>
    : check === "review" ? <span className="renewal-warning">Review before outreach</span>
    : <span className="sub">{check === "clear" ? "No concerns found" : "Not screened"}</span>;
}

function RenewalTable({ rows, outreach }: { rows: Row[]; outreach: OutreachEntry[] }) {
  return <table className="data renewals">
    <thead><tr>
      <th>Company</th>
      <th>Latest gala gift</th>
      <th className="num">Total recorded</th>
      <th>Outreach contact</th>
      <th>Outreach status</th>
      <th>Values check</th>
    </tr></thead>
    <tbody>
      {rows.map((row) => {
        const latest = row.history[0];
        const matching = outreach.filter((entry) => [row.company.name, ...(row.company.aliases ?? [])].some((name) => sameCompany(entry.company, name)));
        const recent = matching.sort((a, b) => b.date.localeCompare(a.date))[0];
        return <tr key={row.company.slug}>
          <CompanyCell row={row} />
          <td>{latest ? <><External href={latest.sourceUrl}>{formatUsdExact(latest.amountUsd)}</External><span className="sub">{latest.year}</span></> : <span className="quiet">No gift record</span>}</td>
          <td className="num">{row.history.length > 0 ? <>{formatUsdExact(row.history.reduce((total, gift) => total + gift.amountUsd, 0))}<span className="sub">{row.history.length} recorded gift{row.history.length === 1 ? "" : "s"}</span></> : "—"}</td>
          <td>{recent?.contact || <span className="quiet">{row.company.research.warmIntro ? "Warm intro recorded" : "Not recorded"}</span>}</td>
          <td>{recent ? <><Link href="/tracker">{recent.status}</Link><span className="sub">{formatDate(recent.date) || "Date unknown"}</span></> : <span className="quiet">No outreach logged</span>}</td>
          <td><ValuesStatus row={row} /></td>
        </tr>;
      })}
    </tbody>
  </table>;
}

export default function CompanyTable({
  entries,
  peersTable,
  defaultConfig,
  intro,
  stats,
}: {
  /** Page title and lede, shown above the search box inside the tinted band. */
  intro: ReactNode;
  /** Summary figures shown along the bottom of the band. */
  stats: ReactNode;
  entries: TableEntry[];
  peersTable: PeerRow[];
  defaultConfig: ScoringConfig;
}) {
  const router = useRouter();
  const config = useConfig(defaultConfig);
  const [research] = useStore("research");
  const [prospects] = useStore("prospects");
  const [outreach] = useStore("outreach");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ScoreCategory>("ranked");
  const [tier, setTier] = useState<Tier | "all">("all");
  const [industry, setIndustry] = useState<Industry | "all">("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "overall", dir: -1 });

  const rows = useMemo<Row[]>(() => {
    const bundled = entries.map((entry) => ({ ...entry, savedLookup: false }));
    const saved = prospects
      .filter((p) => !entries.some((e) => e.company.slug === p.company.slug))
      .map((p) => ({ company: p.company, filing: p.filing, alreadyPartner: p.company.relationshipStatus === "current_partner", savedLookup: true }));
    return [...bundled, ...saved].map((entry) => {
      const company = research[entry.company.slug]
        ? { ...entry.company, research: research[entry.company.slug] }
        : entry.company;
      const params = new URLSearchParams({
        q: company.name,
        ein: entry.filing?.ein ?? "none",
        industry: company.industry,
      });
      return {
        ...entry,
        company,
        result: score(company, entry.filing, peersTable, config, entry.alreadyPartner).result,
        history: sponsorshipHistory(company, AS_OF_YEAR),
        href: entry.savedLookup ? `/lookup?${params}` : `/company/${company.slug}`,
      };
    });
  }, [entries, prospects, research, peersTable, config]);

  const counts = useMemo(() => {
    const tally: Record<Tier, number> = { A: 0, B: 0, C: 0, D: 0 };
    for (const row of rows) if (row.result.category === "ranked") tally[row.result.tier] += 1;
    return tally;
  }, [rows]);
  const matchingRows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => industry === "all" || row.company.industry === industry)
      .filter((row) => !needle || `${row.company.name} ${(row.company.aliases ?? []).join(" ")} ${row.filing?.name ?? ""}`.toLowerCase().includes(needle));
  }, [rows, industry, query]);
  const categoryCounts = Object.fromEntries(SCORE_CATEGORIES.map((key) => [key, matchingRows.filter((row) => row.result.category === key).length]));
  const provisional = rows.filter((row) => row.result.category === "ranked" && row.result.provisional).length;

  const visible = useMemo(() => {
    const filtered = matchingRows.filter((row) => row.result.category === category);
    if (category === "unscored") return filtered.sort((a, b) => a.company.name.localeCompare(b.company.name));
    if (category === "renewal") return filtered.sort((a, b) =>
      (b.history[0]?.year ?? 0) - (a.history[0]?.year ?? 0) ||
      (b.history[0]?.amountUsd ?? 0) - (a.history[0]?.amountUsd ?? 0) ||
      a.company.name.localeCompare(b.company.name));
    const value = (row: Row) =>
      sort.key === "name" ? row.company.name.toLowerCase() : sort.key === "overall" ? row.result.overall ?? 0 : row.result.factors[sort.key].score;
    return filtered.filter((row) => tier === "all" || row.result.tier === tier).sort((a, b) => {
      const av = value(a), bv = value(b);
      if (av < bv) return -1 * sort.dir;
      if (av > bv) return 1 * sort.dir;
      return a.company.name.localeCompare(b.company.name);
    });
  }, [matchingRows, category, tier, sort]);

  const industries = [...new Set(rows.map((row) => row.company.industry))];

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const name = query.trim();
    if (!name) return;
    const exact = rows.find((row) => sameCompany(row.company.name, name) || row.company.aliases?.some((alias) => sameCompany(alias, name)));
    router.push(exact ? exact.href : `/lookup?q=${encodeURIComponent(name)}`);
  }

  function sortBy(key: SortKey) {
    setSort((current) => (current.key === key ? { key, dir: current.dir === 1 ? -1 : 1 } : { key, dir: key === "name" ? 1 : -1 }));
  }

  const aria = (key: SortKey) => (sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : "none");

  return (
    <>
      <div className="band">
        {intro}
        <form className="search" onSubmit={submit} role="search">
          <label htmlFor="company-search">Company name</label>
          <div className="search-row">
            <input id="company-search" className="input input-large" placeholder="Type any company, for example Costco"
              autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
            <button type="submit" className="button button-primary button-large">Look up</button>
          </div>
          <p className="footnote">Type to filter all three lists. Press Enter to open a company or research a new one.</p>
        </form>
        {stats}
      </div>

      <section aria-labelledby="on-file" className="on-file">
        <div className="section-head">
          <h2 id="on-file">On file</h2>
          <p className="tier-summary">
            {rows.length} companies.{" "}
            {TIERS.map((t) => <span key={t} className="tier-count"><TierMark tier={t} /> {counts[t]}</span>)}
          </p>
        </div>

        <div className="tabs category-tabs" role="tablist" aria-label="Company lists">
          {SCORE_CATEGORIES.map((key) => <button key={key} type="button" role="tab" aria-selected={category === key}
            onClick={() => { setCategory(key); setTier("all"); }}>
            {SCORE_CATEGORY_LABELS[key]} <span className="category-count">{categoryCounts[key]}</span>
          </button>)}
        </div>

        {category === "renewal" && <p className="category-description">Past sponsors and existing partners, ordered by most recent documented gala gift. Check the relationship owner before contacting them.</p>}
        {category === "unscored" && <p className="category-description">Companies with no recorded mission, peer, capacity, or accessibility evidence. Add research to move them into the ranked list.</p>}

        <div className="table-tools">
          {category === "ranked" ? <div className="tabs" role="tablist" aria-label="Filter by tier">
            <button type="button" role="tab" aria-selected={tier === "all"} onClick={() => setTier("all")}>All tiers</button>
            {TIERS.map((t) => <button key={t} type="button" role="tab" aria-selected={tier === t} onClick={() => setTier(t)}>Tier {t}</button>)}
          </div> : <span />}
          <select className="input input-small" aria-label="Filter by industry" value={industry}
            onChange={(e) => setIndustry(e.target.value as Industry | "all")}>
            <option value="all">All industries</option>
            {industries.map((i) => <option key={i} value={i}>{INDUSTRY_LABELS[i]}</option>)}
          </select>
        </div>

        {visible.length === 0 ? <p className="empty">
          {query.trim() ? "No matching companies in this list. Check the other list tabs or press Enter to look up a company." : "No companies match these filters."}
        </p> : <div className="table-wrap">
          {category === "renewal" ? <RenewalTable rows={visible} outreach={outreach} />
            : category === "unscored" ? <table className="data">
              <thead><tr><th>Company</th><th>Research status</th><th>Confidence</th><th>Values check</th></tr></thead>
              <tbody>{visible.map((row) => <tr key={row.company.slug}>
                <CompanyCell row={row} />
                <td><span className="sub">Not yet scored</span></td>
                <td><ConfidenceText label={row.result.confidenceLabel} score={row.result.factors.confidence.score} /></td>
                <td><ValuesStatus row={row} /></td>
              </tr>)}</tbody>
            </table> : <table className="data companies">
              <thead>
                <tr>
                  <th aria-sort={aria("name")}><button type="button" onClick={() => sortBy("name")}>Company</button></th>
                  <th>Tier</th>
                  <th className="optional">LA presence</th>
                  {COLUMNS.map((column) => (
                    <th key={column.key} className={`num${column.key === "overall" || column.key === "confidence" ? "" : " optional"}`}
                      aria-sort={aria(column.key)} title={column.title}>
                      <button type="button" onClick={() => sortBy(column.key)}>
                        {column.label}
                        {column.key === sort.key ? (sort.dir === 1 ? " ↑" : " ↓") : ""}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => row.result.category === "ranked" && (
                  <tr key={row.company.slug}>
                    <CompanyCell row={row} />
                    <td><TierMark tier={row.result.tier} /></td>
                    <td className="optional"><span className="sub">{LA_LABELS[row.company.research.laPresence ?? "unknown"]}</span></td>
                    <td className="score-cell">
                      <span className="score-cell-inner">
                        <Bar value={row.result.overall} tone={row.result.provisional ? "muted" : (row.result.tier.toLowerCase() as BarTone)} />
                        <span className="score-cell-value">{row.result.overall}
                          {row.result.provisional && <span className="provisional" title="Provisional: limited research on file">*</span>}
                        </span>
                      </span>
                    </td>
                    <td className="num optional">{row.result.factors.mission_alignment.score}</td>
                    <td className="num optional">{row.result.factors.peer_signal.score}</td>
                    <td className="num optional">{row.result.factors.capacity_fit.score}</td>
                    <td className="num optional">{row.result.factors.accessibility.score}</td>
                    <td className="num"><ConfidenceText label={row.result.confidenceLabel} score={row.result.factors.confidence.score} /></td>
                  </tr>
                ))}
              </tbody>
            </table>}
        </div>}
        {category === "ranked" && provisional > 0 && <p className="footnote">* Provisional. {provisional} ranked prospect{provisional === 1 ? " has" : "s have"} Low confidence and need additional research.</p>}
      </section>
    </>
  );
}
