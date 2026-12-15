# Practice and timer performance

## Reading Insights

Select a session or all sessions for the current event. The comparison ends on the local calendar day of the last attempt. It covers that day and the preceding 27 days. The second row covers the 28 days before that. Cadence hides the table if the earlier period has no attempts. Each row shows finishes out of attempts. Mean times include two-second penalties and exclude failed attempts.

Drill sessions show the last five attempts for each drill separately. With ten attempts, Cadence also shows the preceding five. Drill results stay out of event comparisons and lesson suggestions.

## When Cadence suggests a lesson

Cadence uses the following practice targets. A slow time alone cannot identify which step caused a delay.

* Three or more failures in the latest 12 attempts trigger a goal of ten finishes in the next 12. Blind events link to recall practice. A run of failed attempts still counts.
* Otherwise, Cadence checks finished times in those 12 attempts for timed events other than blind events and Fewest Moves. If three or more exceed 120% of the median, the goal is ten attempts at or below that time in the next 12. Each event links to one exercise, such as first-layer planning for 2x2 or cube shape for Square-1.
* Fewest Moves uses the latest five scored finishes. If at least two exceed the median by three moves or more, try the cancellation lesson. Aim to finish four of the next five within two moves of that median or better.

The link opens the exercise directly. For example, `#/learn?event=333&lesson=pair` opens "Follow a pair". The existing 3x3 coach compares method splits separately.

Blind accuracy includes every attempt. Memo and execution means use only finishes with two cumulative splits. The first must fall inside the raw solve time and the second must equal it. Penalties do not change either split.

Fewest Moves counts face and wide turns in a recorded solution. Rotations cost zero. Cadence skips missing or malformed solutions and failed attempts when it calculates mean and best scores. The time charts still show elapsed time. The scoring code reads the saved notation and assumes the recorder checked the solution against its scramble.

## Running the local checks

Run `npm run build` and then `npm run benchmark -- --large`. Set `CHROMIUM` if Chromium lives outside `/usr/bin/chromium`. The script starts a local Vite preview and uses fresh Chromium contexts. It blocks service workers and external HTTP requests for local runs. It exits with an error if a check fails.

The large run writes 100,000 synthetic 3x3 solves to IndexedDB, reloads the app and saves five more solves with the keyboard. It checks all ten keydowns, the solve count, navigation, switching to all 3x3 solves and the lesson link for three slow finishes. The clock checks run in separate empty profiles. Omit `--large` to run only the clock checks. Add `--compare` to time a solve on the public csTimer site in another context. The local budgets do not apply to csTimer.

| Large history check | Maximum |
| --- | ---: |
| Latest result after reload | 1,500 ms |
| Full history after reload | 18,000 ms |
| Median keydown to clock change | 25 ms |
| Worst keydown to clock change | 100 ms |
| Longest main thread task during five solves | 150 ms |
| Solves table or timer | 800 ms |
| Insights chart | 2,000 ms |
| All 3x3 chart | 2,500 ms |

| Clock mode | Text changes per second | Task budget in ms per second | Script budget in ms per second |
| --- | ---: | ---: | ---: |
| Live | 30 to 120 | 300 | 50 |
| Performance | 8 to 11 | 100 | 50 |
| Hidden | 0 | 30 | 10 |

Each clock metric uses the median of three 2.5-second samples. The script also checks that the scramble preview leaves the document during timing. Keydown timings end at the clock's class change. They exclude hardware and display latency. Compare runs at the same refresh rate and machine load.

## What waits during a solve

The timer removes its scramble preview during inspection and timing. Offscreen players pause. The smart cube still records physical turns. When the live view returns, it applies the queued turns together. Visible live tracking continues during a solve.

Automatic sync, backup, diagnostic uploads, notices and web update checks wait for the timer to stop. A running sync waits between batches and before it applies a response. An existing network request or database read can finish. With one session, the event view reuses the loaded history. The three-day practice notice uses at most three date index lookups.

## Local run on December 15, 2026

With 100,000 synthetic solves in Chromium on Linux, the latest result appeared after 176 ms. Loading the entire history took 6.03 seconds. Across five solves the median time from keydown to the clock DOM update was 7.6 ms and the slowest was 15.1 ms. The browser reported no long tasks. This measurement excludes keyboard and display latency.

Solves opened in 28 ms, Insights in 328 ms and the all-session 3×3 chart in 82 ms. Returning to the timer took 12 ms.

| Mode | Changes per second | Task ms per second | Script ms per second |
| --- | ---: | ---: | ---: |
| Live | 60 | 91 | 7 |
| Performance | 10 | 15 | 2 |
| Hidden | 0 | 0 | 0 |
| Live with 32 packs | 60 | 97 | 7 |
| csTimer | 10 | 43 | 9 |

All local budgets passed. These numbers describe one run on one machine. Compare modes at the same refresh rate when judging CPU use.
