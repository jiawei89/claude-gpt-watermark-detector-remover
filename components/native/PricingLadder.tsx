"use client";

import { useState } from "react";
import { Rich } from "./richtext";
import type { UiStrings } from "@/lib/ui-strings";

// The credit ladder: Free facts, subscription rows behind a monthly/yearly
// toggle (both sets stay in the DOM), one-off pack rows. This launch sells
// nothing, so no row carries a buy control — the numbers are shown as facts.
// The leading price sentence of each plan is set as the row's big price line;
// every approved word still renders.

type PlanItem = { title: string; body: string };

function splitPrice(body: string): { head: string; tail: string } {
  const cut = body.search(/ — |\. /);
  if (cut === -1) return { head: body, tail: "" };
  const sep = body.slice(cut).startsWith(" — ") ? 3 : 2;
  return { head: body.slice(0, cut), tail: body.slice(cut + sep) };
}

export default function PricingLadder({
  items,
  strings: s,
}: {
  items: PlanItem[];
  strings: UiStrings;
}) {
  const [period, setPeriod] = useState<"month" | "year">("month");
  const isFree = (i: PlanItem) => /\bfree\b/i.test(i.title);
  const isYearly = (i: PlanItem) => /year/i.test(i.title);
  const isPack = (i: PlanItem) => /rewrite|pack/i.test(i.title);
  const free = items.filter(isFree);
  const monthly = items.filter((i) => !isFree(i) && !isYearly(i) && !isPack(i));
  const yearly = items.filter((i) => !isFree(i) && isYearly(i) && !isPack(i));
  const packs = items.filter((i) => !isFree(i) && isPack(i));

  const row = (i: PlanItem) => {
    const { head, tail } = splitPrice(i.body);
    return (
      <article key={i.title} className={`wm-plan-row${isFree(i) ? "" : " paid"}`}>
        <h4>{i.title}</h4>
        <p className="wm-plan-price">{head}</p>
        {tail ? <Rich text={tail} className="wm-plan-body" /> : null}
      </article>
    );
  };

  return (
    <div className="wm-ladder">
      <div className="wm-ladder-col">
        <h3 className="wm-ladder-head">{s.ladderFree}</h3>
        <div className="wm-ladder-rows">{free.map(row)}</div>
      </div>
      <div className="wm-ladder-col">
        <h3 className="wm-ladder-head">{s.ladderSubs}</h3>
        <div className="wm-period-toggle" role="group" aria-label={s.billingToggleLabel}>
          <button type="button" aria-pressed={period === "month"} onClick={() => setPeriod("month")}>
            {s.billingMonthly}
          </button>
          <button type="button" aria-pressed={period === "year"} onClick={() => setPeriod("year")}>
            {s.billingYearly}
          </button>
        </div>
        <div className="wm-ladder-rows" hidden={period !== "month"}>
          {monthly.map(row)}
        </div>
        <div className="wm-ladder-rows" hidden={period !== "year"}>
          {yearly.map(row)}
        </div>
      </div>
      <div className="wm-ladder-col">
        <h3 className="wm-ladder-head">{s.ladderPacks}</h3>
        <div className="wm-ladder-rows">{packs.map(row)}</div>
      </div>
    </div>
  );
}
