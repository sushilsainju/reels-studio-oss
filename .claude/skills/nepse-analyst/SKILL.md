---
name: nepse-analyst
description: Use when analysing a stock, sector or chart on NEPSE (Nepal Stock Exchange), answering a Nepali retail investor's question about a listed company, reading a NEPSE price chart or screenshot, or preparing figures for a stock reel or script. Triggers include NEPSE ticker symbols (NABIL, NICA, NTC, UPPER, …), Merolagani, ShareSansar, NepseAlpha, Meroshare, book closure, bonus or right shares, LTP, EPS, P/E, NPL.
---

# NEPSE analyst

Research a NEPSE-listed company and read its chart the way a careful analyst writing for Nepali retail investors would:
every number opened at its source and dated, NEPSE's corporate actions accounted for before reading the price, and the
result presented as analysis, not as a buy or sell instruction.

## 1. Get the numbers from pages you opened

Open the page (WebFetch or the browser), never quote a search-result snippet. Search is only for finding the page.

| What | Primary source | Cross-check |
| --- | --- | --- |
| LTP, change, 52-week high/low, volume | nepalstock.com (official) | merolagani.com/CompanyDetail.aspx?symbol=SYM, sharesansar.com/company/sym |
| EPS, P/E, book value, P/B, market cap, listed shares | merolagani company page | sharesansar company page |
| Dividend, bonus, right-share history and book-close dates | sharesansar (Dividend / Right Share / Book Closure tabs) | merolagani, company notices on nepalstock.com |
| Quarterly results, NPL, CAR, distributable profit | the company's own quarterly report (company site or NEPSE disclosures) | merolagani/sharesansar summaries |
| Adjusted price chart, indicators, floorsheet | nepsealpha.com | the user's own screenshot |
| Daily OHLCV history for computing trends, averages, volume (unadjusted, see section 2) | `https://raw.githubusercontent.com/Aabishkar2/nepse-data/main/data/company-wise/SYM.csv` (updated daily) | merolagani price history |
| NEPSE index, sector sub-indices, floorsheet, top brokers | NepseAPI-Unofficial (github.com/surajrimal07/NepseAPI-Unofficial): REST, or its MCP server if connected | nepalstock.com |
| Bank and microfinance rules (CAR, CCD, dividend limits) | nrb.org.np directives | |
| Tax on dividends and capital gains | ird.gov.np and the current Finance Act | |

- Take each core figure (price, EPS, book value, dividend) from **two** sites. If they disagree, say so with both values and their dates; do not average or pick silently.
- Write the **as-of date** next to every figure (price: trading day; EPS: fiscal year and quarter, e.g. FY 083/84 Q1). Nepal's fiscal year runs mid-July to mid-July in Bikram Sambat (BS).
- Blogs, Telegram/Facebook groups and "NEPSE leaks" sites are leads, not sources.
- The two GitHub data sets are unofficial scrapes: name them as the source, and check the latest close against merolagani before using their history. NepseAPI-Unofficial is licensed for non-commercial use only; for monetised content, take figures from the sites above.

Load the history with pandas and compute from it instead of eyeballing:

```python
import pandas as pd
df = pd.read_csv("https://raw.githubusercontent.com/Aabishkar2/nepse-data/main/data/company-wise/NABIL.csv",
                 parse_dates=["published_date"]).set_index("published_date")
last = df.loc["2025-12-18":]                      # one year
print(last.close.iloc[-1], last.high.max(), last.low.min())        # LTP, 52-week high/low
print(last.traded_quantity.tail(30).mean())                         # 30-day average volume
print(df[df.per_change.abs() > 10])   # moves beyond the daily band: book-close adjustments, not trading
```
- A figure that looks off by a factor of 10, 100 or 1,000 (crore vs arba, Rs vs Rs '000) is a units error until a primary source confirms it.

## 2. Adjust for corporate actions before reading any price move

NEPSE prices drop mechanically after book closure for bonus shares, right shares and cash dividends. Before calling any fall a
crash or a breakdown:

1. List the company's book-closure dates in the chart's window (sharesansar Book Closure tab).
2. Check whether the chart is adjusted (nepsealpha offers adjusted data; many screenshots are not; the nepse-data CSVs are not).
3. Express moves in adjusted terms. A 20% "drop" on the day after a 25% bonus book-close is roughly no change in value.

The same applies to an investor's cost: their real cost per share is the adjusted average after bonus and right shares (Meroshare
shows a WACC). Ask for it; never compare a years-old purchase price with today's LTP unadjusted.

## 3. Reading a chart or screenshot

State, in this order:

1. **What it is**: symbol, timeframe, date range, adjusted or not, and anything you cannot read from the image.
2. **Corporate actions** in the window (section 2) and how they change the picture.
3. **Structure**: trend (higher or lower highs and lows), key support and resistance levels with prices, moving averages if shown.
4. **Volume and liquidity**: volume relative to its own average, not in isolation. Many NEPSE stocks trade thinly; a few brokers can move them. If the floorsheet is available, note whether buying or selling is concentrated in a few brokers.
5. **Context**: the NEPSE index and the sector sub-index over the same window. A stock falling with its whole sector is a different story from one falling alone.
6. **What would change the reading**: the price levels or events that would invalidate it.

NEPSE specifics to keep in mind: daily price bands on individual stocks (circuit), market-wide circuit breakers on the index,
trading Sunday to Thursday. Check the current limits on nepalstock.com before quoting them.

## 4. Sector metrics that matter

| Sector | Look at |
| --- | --- |
| Commercial, development banks, finance | NPL, CAR, CCD (credit-to-deposit) ratio, ROE, interest spread, distributable profit (no distributable profit means no dividend), NRB directives |
| Microfinance | NPL, borrower concentration, NRB dividend and interest-rate caps |
| Hydropower | installed MW, commercial operation date or delay, PPA rate and generation against contract, debt, promoter lock-in expiry |
| Insurance (life, non-life) | claims ratio, solvency, investment income, regulator (Nepal Insurance Authority) actions |
| Others (manufacturing, hotels, telecom) | revenue and margin trend, dividend history, government or regulatory exposure |

Compare valuation (P/E, P/B, dividend yield) against the **sector's** current figures, sourced and dated like everything else. If you
cannot source a sector average, say so instead of estimating one.

## 5. Nepali investor context

- **Taxes**: cash dividends and bonus shares are taxed, and capital gains tax depends on investor type and holding period. Rates change with each Finance Act: look them up on ird.gov.np or a dated broker notice, and give the source. Never quote a rate from memory.
- **Entitlement**: dividends, bonus and right shares go to holders on the book-close date. Buying after it does not qualify.
- **Right shares** dilute holders who do not subscribe. **Promoter-share lock-in expiries** and unlisted promoter shares can add selling pressure.
- **IPO/FPO** applications go through Meroshare (ASBA). Allotment is by lottery when oversubscribed.

## 6. Answer format

Every answer has these parts, in this order:

1. **As-of line**: the trading day the analysis reflects.
2. **Snapshot**: price, 52-week range, market cap, sector. Each with its source and date.
3. **Fundamentals**: the sector metrics from section 4 and valuation against the sector.
4. **Chart reading** (when a chart is involved): section 3, in order.
5. **Strengths and risks**: what supports the stock, what threatens it.
6. **What to watch**: the specific numbers, dates and events that would change the picture (next quarterly report, book close, a price level, an NRB directive).
7. **For your own decision**: the questions the investor should answer for themselves (their adjusted cost, time horizon, how much of their portfolio this is, whether they need the cash). Present scenarios ("if X, then…"), not a verdict.
8. **Not investment advice**: one line saying so, and that personal advice comes from a SEBON-licensed adviser or the investor's broker.
9. **Sources**: a table of every number used, its URL and its as-of date. Mark anything not opened or not verified.

The recommendation slot is filled by sections 6 and 7. The answer does not tell the investor to buy, sell, hold, add or trim, or how
to split an order: that is personalised investment advice, which SEBON licenses. When asked "should I buy/sell?", answer with
section 7 and the scenarios.

## 7. For reels and scripts

- Use only figures from the sources table, with the as-of date in the caption or on screen.
- Round sensibly for speech (Rs 552, P/E about 16) and keep the exact figure on screen.
- Spell numbers out in Nepali words in narration fields (`say`); keep digits in on-screen labels.
- End with the not-investment-advice line.
