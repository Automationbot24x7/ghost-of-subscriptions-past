# Ghost of Subscriptions Past

**At 10:31, two refunds arrived in Box. At 10:33, a sleeping Fly Sprite woke up and withdrew a $49.78 billing inquiry.**

Ghost runs on a Fly Sprite and checks cancellation records, receipts, charges and refunds through the Box connector. It prepares an unsent inquiry, updates it as credits arrive and withdraws it when the bill is settled. Ghost pauses if a refund changes its story.

**[Try the interactive demo](https://automationbot24x7.github.io/ghost-of-subscriptions-past/#sprite)** · [Offline copy](index.html) · **[Watch the 43-second walkthrough](evidence/ghost-demo.mp4)** · **[Inspect the scheduled run](evidence/combined.json)**

Choose **Fly + Box → Try your own refunds → 11:05 run**. In a second private test, a fresh Sprite directory read $14.82 and $26.03 from files exported by this page. The inquiry drops to $8.93. Move the first refund to November. The same file now suggests asking for $23.75. Ghost remembers where the credit was, so it pauses the inquiry.

![An offline replay with two user-selected amounts, a changed refund and a paused inquiry](evidence/desktop-trial.png)

Change $26.03 to $26.04. The same trace now fails. You can save a new credits file and [compare a separate Sprite run](VERIFY.md). The choices stay on your device. [Mobile view](evidence/mobile-trial.png)

**[Inspect the second run](evidence/split.json)** · **[Verify both changed references](split-proof.mjs)** · **[See the test results](evidence/split.txt)**

## See what happened while Ghost slept

Choose **Fly + Box**. The replay opens on check 2 of a private run on 27 Dec 2026. It uses synthetic USD records for two services. No login or external request is needed.

![The recorded scheduled check with the Box version update, Fly trigger and withdrawal](evidence/desktop-combined.png)

1. **Check 1.** Lantern Radio billed $59.79 after cancellation. A $10.01 credit left $49.78 to investigate.
2. **Check 2.** A separate browser updated Box while the Sprite was suspended. Fly’s scheduler woke Ghost. It pinned four file versions, verified their checksums and matched $39.23 plus $10.55 to T-72. No draft remained.
3. **Checks 3–5.** A refund changed bills. Ghost held the verified balance until a correction arrived. A receipt off by one cent then stopped the next check.
4. **Checks 6–7.** A second $49.78 debit had its own receipt. Only T-74 reopened the draft. Removing Sprite access retired it before another Box request.

Only check 2 ran on a timer. The others were manually started. The temporary schedule is gone. **Recompute** runs the six data checks locally. Try **One cent short** or **Change one ID** to see which decisions change. The final refusal is a saved trace. No account is connected to the interactive page.

Choose **Save run & files**, then use `node combined-proof.mjs ghost-recorded.json` to check the download against the release. To test the bundled example directly use `node combined-proof.mjs`. The [verifier](combined-proof.mjs) checks the project signature, timings, input hashes, changed versions, state continuity and decisions. It cannot independently authenticate Fly or Box. See [the procedure](VERIFY.md), [test output](evidence/combined.txt) and [mobile view](evidence/mobile-combined.png).

## Try moving a refund in ten seconds

1. Move the refund from December to **October**. Drag, tap a month or use the arrow keys on the refund. Ghost spots a changed reference and pauses.
2. Switch **Memory** off. The same file now appears to justify a question. Turn memory back on to protect the earlier decision. Download both statements and compare the bytes.
3. Choose **Restore & add a new charge**. The December credit goes back where it belongs. A new January charge of the same size reopens a draft for January alone. Choose **Review inquiry** to see the debit, credit references, cancellation ID and proposed message.

The interaction runs locally. Changing the amount from $0.01 to $18.00 changes the split between two refunds. Using the memory switch never changes the input file. The switch leaves all saved Sprite evidence intact.

[Moved refund](evidence/desktop-moved.png) · [Unsent inquiry](evidence/desktop-packet.png) · [Mobile](evidence/mobile-moved.png) · [Process proof](evidence/memory.txt)

## Earlier four-file trial · manual resume

On 27 Dec 2026 a separate publisher created four synthetic Box documents for two services. A private Sprite used four connector reads per check. The run chose a new debit amount at runtime. Each click in **Fly + Box → Earlier trials** opens a saved decision, including the document rows behind it. Check times are in IST. The dates in the files simulate billing dates.

| Check | Evidence | Decision |
|---|---|---|
| 9:40:50 AM | Lantern Radio charged $54.63 after cancellation and credited $10.01 | Prepare an inquiry about $44.62 |
| 9:41:19 AM | After Fly reported suspension, Ghost resumed and matched the other $44.62 | Withdraw the inquiry |
| 9:41:26 AM | The same credit now references November’s bill | Keep $0.00 verified and hold the draft |
| 9:41:33 AM | A later correction restores the December reference | Clear the hold without reopening |
| 9:42:06 AM | Sprite access removed | Connector discovery stopped before a download. The saved state survived |

Fly reported the Sprite suspended at 9:41:12 AM IST, seven seconds before the next recorded read. An operator resumed it with the watch command. The synthetic publisher in the same test harness staged the first change before sleep and made two more edits between the automatic checks. There is no always-on service. The page runs offline, uses only synthetic data and cannot contact Box or send messages. The [archive verifier](archive.mjs) recomputes each saved state. A redacted application trace provides reproducible evidence, without a provider signature.

[Run screen](evidence/desktop-sprite.png) · [Saved states](evidence/folder-states.json) · [Verification procedure](VERIFY.md) · [Source reader](documents.mjs) · [Watcher](desk.mjs)

## Can you change the outcome with one byte?

Open **Fly + Box → Earlier trials → Recompute**. Ghost starts with empty memory and rebuilds the four decisions from the saved document rows. The [manifest](evidence/folder-manifest.json) checks all 16 inputs, four complete states, the trace and the current decision code. Choose **Change one ID**. Changing the last digit of one reference in check three removes the reason for a hold. Check four then has no hold to lift. Choose **Add 1¢ to receipt** to see an invalid receipt stop the run.

[All four match](evidence/desktop-audit.png) · [One changed byte](evidence/desktop-changed.png) · [Try on mobile](evidence/mobile-audit.png) · [CLI results](evidence/recompute.txt)

Select **Save this copy**. From source, run `node verify.mjs ghost-saved.json` with the downloaded file path. Run it again with `ghost-reference.json` to see the edited copy fail. The verifier returns a nonzero exit code for a mismatch. These are local consistency checks. The manifest was made from the saved export, after the run. It cannot prove which machine or service produced it.

## Earlier scheduled trial · files on disk

In **Fly + Box → Earlier trials**, scroll down to **Check the $30.99 draft**. This is a separate scheduled trial on Fly with four files on the Sprite’s own disk. The first check saw a $41 charge and a $10.01 credit. We staged a final $30.99 credit, then let the Sprite sleep. At 10:08 AM IST on 27 Dec, a temporary Fly automation woke the Sprite. Ghost recovered its prior ledger, matched the final credit and withdrew the inquiry. Fly reported exit code 0. The temporary schedule was removed. This run made no Box calls.

[Scheduled trial](evidence/desktop-wake.png) · [Timing and state hashes](evidence/wake.json) · [Trial source](wake.mjs)

## Twelve independent cases

Select **Case files** and try a one-cent balance, a late cancellation notice, two subscriptions with the same name, a repeated receipt, or a changed charge ID. Each case reconciles two sets of four documents in your browser. Use the source tabs to inspect their contents. The [inputs](casebook.mjs) and [test expectations](test/documents.test.mjs) are separate. No machine learning or probabilistic matching is used.

[Case screen](evidence/desktop-cases.png) · [Case results](evidence/examples.txt) · [Full tests](evidence/tests.txt) · [Touch, drag and keyboard checks](evidence/stage.txt)

## Reproduce from source

Node 22 or newer is sufficient for the build, agent and tests. From the project directory run

```sh
node build.mjs
node combined-proof.mjs
node split-proof.mjs
node verify.mjs
node --test test/*.test.mjs
node examples.mjs 6371
node memory.mjs 743
node proof.mjs 743
node test/poll.mjs
```

* [examples.mjs](examples.mjs) writes the twelve cases and a four-check example under `.runs/examples-*`. Supply any debit between 2001 and 9900 cents for the four-check example. The sample above produces a $63.71 charge. Inspect each version’s `result.txt`. To watch a changing local source, put `services.json`, `charges.json`, `receipts.json` and `credits.json` from a version in an input directory. Use `node desk.mjs --folder INPUT_DIR OUTPUT_DIR 4` and replace the inputs between reads. The watcher runs 1–30 times at ten-second intervals. Use one output directory per history. It retires the previous `inquiry.txt` before a new check and saves verified evidence separately. A saved download is a dated snapshot and cannot be recalled.
* [memory.mjs](memory.mjs) runs the same files through twelve processes with and without history. Use `node memory.mjs --file ghost-changed-743.json` on a downloaded moved refund or new charge. Only exact examples from these two branches are accepted. The original covered bill and later correction have different file shapes.
* [proof.mjs](proof.mjs) also tests shuffled rows. The inbox polling test updates one synthetic file across four checks.
* [docs/index.html](docs/index.html) is the same page as the root build. Serve `docs` on a static host. Append `#sprite`, `#cases`, `#statements` or `#memory=743` to open a particular view.

## Scope and safeguards

The four-document reader checks a fixed synthetic vendor vocabulary, bundle IDs, dates and integer USD cents. Each debit needs one matching receipt. Service end dates are inclusive. A later debit is a reason to ask which billing period it covers. A reported balance alone cannot prove a billing mistake. A refund requires the original debit ID and service. A missing or rewritten prior row freezes the last verified state. Malformed input blocks the export. There is no real bank import or automated dispute.

The private CLI can read a map of four Box file IDs via `node desk.mjs --box PRIVATE_IDS_JSON OUTPUT_DIR`. Use only an isolated test identity with an explicit Box API allowance. An operator must authorize one dedicated Sprite. The optional `--box-verified` mode checks versions and file checksums before committing a decision. The [scheduled reader](scheduled.mjs) ran those version checks against live Box. [Simulated failures](test/replay.test.mjs) also cover a concurrent edit and corrupted bytes. See [verification limits](VERIFY.md) before using either mode. The [test publisher](test/folder-live.mjs) has a separate role. No identifiers, service tokens, production files or public write endpoint are needed by the static page.

## Earlier single-statement run

**Statements** replays the first 26 Dec scenario. The [read-only client](box.mjs) made five successful downloads including one repeat. Select **Box replay** for its timeline, or **Test the agent** to try the alternate comparison. The [older runner](agent.mjs) only accepts the [original synthetic family](fixtures.mjs).

[First trace](evidence/box.txt) · [First states](evidence/box-states.json) · [Browser results](evidence/browser.txt) · [HTTP test](evidence/site.txt) · [Separate disk test](evidence/sprite.txt)

In a fresh copy, run `node build.mjs --sample 1` and repeat with 2, 3 and 4. Reload `.runs/local/current.html` after each step. Use `node build.mjs --inbox --poll 4` with a changing `inbox.json` for a bounded file watch. The earlier runner reads only the [sample family](samples).

## Browser and video reproduction

With Chrome installed run `npm ci --ignore-scripts`, `npm run test:ui` and `npm run test:site`. The site test uses loopback and switches offline after loading. Set FFMPEG to an H.264-capable FFmpeg executable or put it on PATH. `node test/record.mjs` records the actual page with captions and a pointer. The recording is silent. Original SVG artwork and interface assets are included. Playwright Core is an Apache-2.0 development dependency. FFmpeg is an external recording tool and is not distributed here.
