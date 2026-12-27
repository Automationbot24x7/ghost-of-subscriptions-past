# Four-document verification · 27 Dec 2026

## Scheduled Sprite with live Box files

Use `node combined-proof.mjs` to verify the [saved inputs, agent events and Fly times](evidence/combined.json). The [comparison code](combined.mjs) is shared with **Fly + Box → Recompute**. The [negative tests](test/scheduled.test.mjs) check tampered timing, hashes, revisions, totals, affected charges, regenerated drafts and denial records. Timestamps below are IST. Epoch timestamps in the JSON use milliseconds.

| Time | Evidence |
|---|---|
| 10:30:38 | A $49.78 unsent inquiry on T-72 after four pinned downloads |
| 10:31:06 | Fly reported suspension |
| 10:31:34 | Box timestamp for version 2 of credits.json, uploaded via Chrome from a different machine than the agent |
| 10:31:47 | Fly still reported suspension |
| 10:33:00 | Fly scheduled and triggered a single check |
| 10:33:01–10:33:04 | Same previous ledger digest. 12 successful GETs. Only the credit version changed. Draft withdrawn, exit 0 |
| 10:33:26 | Sprite suspended again. Temporary schedule deleted, zero timers remaining |
| 10:34:07 and 10:34:34 | Incorrect F-72 reference held, then corrected |
| 10:34:56 | R-72 one cent above T-72. Exit 1, identical saved state, no draft |
| 10:35:25 | Corrected receipt and a distinct T-74 generated an inquiry for T-74 alone |
| 10:36:34 | Access removed. Discovery declined the read. Zero HTTP, exit 1, unchanged history and no inquiry |

One folder listing bound four file identities. Six versioned reads then issued 72 successful GET requests through the Sprites connector. The count excludes the separate browser’s file changes. No publisher module was copied to the scheduled reader directory. Fly’s reported completion time has second precision. The document hashes can be checked against the supplied sources. The saved state digests include private file metadata, so they permit continuity comparisons only. The current decision code hash matched the Sprite on each check. We redacted the agent, Fly CLI and Box metadata before signing the release. The services have not attested to it.

The [Box connector](https://docs.fly.io/sprites/sprites-2/connectors) requires a broader grant than the reader uses. Only the isolated Developer test drive and the labeled private Sprite were used in this trial. The account was confirmed to have a 10,000-call monthly allowance. The reader rejects unknown candidates and additional usable connections. Restricted accounts and provider setup suggestions have no gateway and are ignored. No Sprite retains access.

### What a signature means

The [release signature and public key](release.mjs) cover the exact UTF-8 bytes of [combined.json](evidence/combined.json) including all four files for each version, the event history, engine hashes and timings. The project used a one-time Ed25519 key after redaction. Only its public key and signature are kept. SHA-256 of the original file is `14baaa152d2701e4690aabf9c9499c4bc827f26855ef7d9a40535b106994ab10`. The command line checks file bytes including line endings. The browser checks the corresponding two-space JSON export with a final LF. Keep an independent copy of the verifier for comparison. Replacing both the verifier and the record would defeat this check.

`node combined-proof.mjs` rejects a one-millisecond change to the recorded completion time or matching edits on both sides of a state transition. The [tests](test/scheduled.test.mjs) separately exercise the semantic checks so the signature cannot mask a faulty decision. This is an integrity check on a release, with no independent authentication of the observations or their origin.

### Compare your own refund with a separate Sprite

Choose **Fly + Box → Try your own refunds**. Set any two positive amounts up to a combined $49.78. The browser computes from check 1, including the original $10.01 credit. Move the first refund to November to compare two readings of the same changed file. Verify the arithmetic with $14.82 and $26.03. The $8.93 remaining balance would become $23.75 if the earlier link were forgotten. With the prior evidence Ghost holds the inquiry.

For an independent challenge on an authorized test account, use the scheduled Box procedure below with these changes.

1. Use `node challenge.mjs 5979 3923` to make the first set of four files. Only use folder 1. Keep the other folders away from the reader. Run the first check in a new private directory. Record the $49.78 draft and let the Sprite sleep.
2. Choose both credits independently after the first check. Before moving F-72, use **Save credits.json**. Replace just the contents of the existing Box credit file using its new-version action. Preserve its name and bytes. Wait for the scheduled check. Inspect Fly’s run history independently and remove the timer. Both the credits file hash and the draft decision must match. If desired, move F-72 to November, save the new version and replace the Box credit file again. Run a third check and confirm a hold with no draft.
3. On the private Sprite, redirect `node scheduled.mjs trace` to a private file. Transfer only this synthetic JSON array to your own machine. In the dialog, leave both amounts unchanged and choose **Compare a separate Sprite run**. Select the file locally. The [comparison](trial.mjs) requires two or three ordered reads, checks all four content hashes at each step, the changed revision, prior ledger continuity, code hash, exact balance and draft status. Changing one amount must fail. Remove access to the isolated Sprite after the trial, including on failure.

### Second scheduled trial with credits from the browser

The **11:05 run** uses a different private folder and fresh reader directory on the same Sprite. Check 1 found $49.78 open for T-72 at 11:02:11 IST. Fly reported suspension at 11:02:42. Box timestamped the browser’s downloaded credits file at 11:02:56. Fly still reported suspension at 11:03:09. Its temporary schedule fired at 11:05:00 and finished at 11:05:05 with exit 0. Ghost recovered its ledger and updated the inquiry to $8.93 for T-72 alone. The timer was removed and Fly reported suspension again at 11:05:37.

The browser’s next file moved F-72 to November. The third check held the draft. For the fourth check we changed exactly one byte of that file, the last digit of the bill linked to F-73. The Sprite flagged both F-72 and F-73. No draft remained. Each of the four reads made twelve successful GETs. A separate initial folder listing bound the file identities. Only check 2 ran on the timer. Sprite access was removed after the test.

[First three checks](evidence/split.json) · [Scheduler times and fourth check](evidence/split-timing.json) · [Offline results](evidence/split.txt)

Run `node split-proof.mjs` to reproduce both matches, the one-cent failure and the one-byte change. Desktop and mobile accepted the live two- and three-check traces and rejected the same traces with $26.04. In **Try your own refunds** choose **11:05 run** to repeat the comparison. **Save trace** exports the three events for the file picker. The [second project release key](split-release.mjs) verifies the exported trace and the timing file separately in Node. Like the first project signature, these were applied locally after redaction. They establish no provider identity. The browser cannot confirm provider identity, validate private metadata or establish how the reader was triggered. It uses no network.

## Earlier trial with a manual resume

The [Sprite trace](evidence/folder.txt) and [synthetic checkpoints](evidence/folder-states.json) cover a second private trial. A separate test publisher chose $54.63 at runtime, uploaded services, charges, receipts and credits, then wrote three further versions of the credit document. Seven POST requests returned 201. Four rounds of four GET requests returned 200. The publisher is a separate function in the same harness as the watcher. After the first round, the publisher put the next credit in Box. Fly reported the Sprite suspended before the next command. Fly reported suspension at 9:41:12 AM IST. An operator issued the resume command. The next recorded read completed at 9:41:19 AM. The trial measures neither exact sleep duration nor automatic wakeup. A single bounded watch then processed settlement, a conflicting reference and the correction. Access was removed after the run. The next read stopped at discovery, preserved state and left no exportable draft. No live service remains. The organization connection and synthetic files remain in the dedicated test account.

**Replay offline** with `node build.mjs`, open **Fly + Box → Earlier trials**, and inspect each document. [archive.mjs](archive.mjs) accepts only four recomputed synthetic checkpoints and compares their decisions with the trace. The final local build also relabels an inquiry as updated when its total stays constant but the open charge changes. That additional case was tested locally. The recorded decisions reproduce exactly.

## Recompute and challenge the export

`node verify.mjs` and **Fly + Box → Earlier trials → Recompute** share [replay.mjs](replay.mjs). Both start empty and apply [reconcile](documents.mjs) in sequence. A failed check never takes the archived state as input to the next one. Try the one-byte change to the third refund file or the one-cent receipt error. Each edits a local copy. Compare your own downloaded copy with `node verify.mjs PATH`. See [automated tests](test/replay.test.mjs) and [output](evidence/recompute.txt).

The [SHA-256 manifest](evidence/folder-manifest.json) was computed locally from the exported JSON, using two-space indentation and a final LF as in the publisher. The code digest covers the current inline ledger plus the document module with the import removed, using LF line endings. It does not attest to the historical Sprite executable, HTTP bytes or a provider signature. The recorded timestamps, suspension and discovery refusal are application evidence. A pre-HTTP denial establishes that discovery blocked a download. It says nothing about how Box would have answered.

## Scheduled wake · separate trial with local files

The [scheduled result](evidence/wake.json) combines the suspended status, selected CLI automation fields converted to IST, and a Sprite-generated record. The earlier Box trial used an explicit resume. This one used a real [Fly automation](https://docs.fly.io/sprites/sprites-2/automations) on the same private Sprite with **no connector calls**. A new amount was chosen at runtime. The next set of documents was already on disk before sleep. We observed suspension at 10:07:17 AM IST and again after Fly’s 10:08:00 AM trigger and 10:08:01 AM completion. No manual command on the Sprite occurred between suspension and that completion. The operator then removed the test schedule, confirmed zero remaining timers and retrieved the result. The browser recomputes both ledger hashes. This redacted record has no provider signature.

For local reproduction, in a fresh extraction run `node wake.mjs seed`, `node wake.mjs check`, then `node wake.mjs show`. The exclusive start file makes a second check fail. `node --test test/replay.test.mjs` verifies both the saved result and an independent local run.

For a private scheduler test with permission and available compute, copy only wake.mjs, casebook.mjs, desk.mjs, documents.mjs, ledger.mjs, box.mjs and fixtures.mjs to a fresh private directory. Run `node /path/wake.mjs seed` on the Sprite and record the initial state digest. Use a new unique name, set a minute and date far enough ahead to observe suspension, and check the next scheduled run. The five-field cron schedule recurs annually until removed.

```sh
fly sprites automations create -o ORG -s NAME TEST_NAME --cron "MIN HOUR DAY MONTH *" --timezone Asia/Kolkata --exec --after sleep_if_woken --timeout 30s -- node /path/wake.mjs check
fly sprites list -o ORG
fly sprites automations get -o ORG -s NAME TEST_NAME --json
```

Wait for completion before using Sprite exec. Require an exit code of zero and record the scheduled, triggered and finished times. Remove only this temporary schedule with `fly sprites automations delete -o ORG -s NAME TEST_NAME` and verify removal even if the test fails. Run `node /path/wake.mjs show` on the Sprite to check that the recovered digest matches the seed and the balance is zero.

## Reproduce the scheduled Box trial

[The publisher](challenge.mjs) runs on a separate workstation. [The scheduled reader](scheduled.mjs) has only GET requests. [Rehearsal tests](test/scheduled.test.mjs) use simulated gateway responses. No live result is implied by a passing rehearsal. Use a dedicated test identity with verified Box API entitlement. Never use a personal drive or allow every Sprite to connect.

1. Run `node challenge.mjs` locally, or supply debit and first split in cents. For example, `node challenge.mjs 4844 842` leaves $38.43 after the initial $10.01 credit. Upload the four files under version 1 into their own empty Box folder. Keep subsequent versions off the Sprite.
2. In a new private Sprite directory place scheduled.mjs, wake.mjs, desk.mjs, documents.mjs, ledger.mjs, box.mjs, casebook.mjs and fixtures.mjs. Run `node scheduled.mjs prepare FOLDER_ID` once. It binds the four file identities with one folder listing. Run `node scheduled.mjs check` and require twelve HTTP 200 responses and a single inquiry for T-72.
3. Use the temporary Fly automation procedure above with `node /path/scheduled.mjs check` and a 120-second timeout. After suspension, upload version 2 of credits.json in the Box UI using the existing file’s new-version action. Do not touch the Sprite until Fly reports completion. Require a new credits version, unchanged other versions, a Box update time between suspension and trigger, matching state digests across the wake and no remaining draft.
4. Apply versions 3 through 6 in order, replacing the existing documents with the matching names. Run one check after each complete update. Require a hold for F-72, a correction, a failed receipt check with unchanged history, then a reopened inquiry for T-74 alone. Remove Sprite access and recheck. Require a failed exit, zero HTTP requests, unchanged history and a retired draft. Delete the temporary automation and verify no timer remains. Keep the account connection restricted.
5. Inspect `node scheduled.mjs trace` privately. Compare the HTTP counts, version transitions, checksums, timestamps, state hashes, Fly scheduler result and actual packet. The reader stores raw IDs only in private records. Hashes are evidence of consistency. Independent authentication requires inspecting the services.

## Versioned reads and limits

Use `node desk.mjs --box-verified PRIVATE_IDS_JSON FRESH_OUTPUT_DIR 1` on a future isolated trial with the dedicated connector authorized. In this mode [box.mjs](box.mjs) reads [Box file metadata](https://developer.box.com/reference/get-files-id), requests [content for that version](https://developer.box.com/reference/get-files-id-content), compares the [Box file checksum](https://developer.box.com/reference/files-resources) and rereads metadata for every file. Each successful check costs twelve GETs. Raw file IDs and version IDs stay in the private output. The sanitized export includes checksums and whether each version changed. Never publish the working directory. SHA-1 is used only for comparison with the provider’s content field.

The reader refuses a concurrent change, mismatched bytes, missing metadata, a changed file identity or a switch back to unverified reads. Stable reads reduce the risk of mixing revisions. They cannot establish a transaction across four independently edited documents. The scheduled trial at the top of this page used these version checks. The earlier manual trial below used four ordinary content GETs per check.

For a fresh private verification, first confirm the gateway supports these query parameters without redirects. Use a clean output directory. Compare the four versions and hashes to the test publisher’s private values. Confirm the first inquiry is present. Publish a synthetic receipt with a one-cent mismatch, rerun and require a nonzero exit, no inquiry and byte-identical saved history. Restore the receipt and verify recovery. Finally remove the grant and confirm the next check fails at discovery with the history intact. Keep all raw provider metadata private.

## Reproduce the earlier manual run

Before connecting Box, verify that the test plan or a written agreement explicitly includes an API allocation. [Box’s fair-use policy](https://www.box.com/legal/fairusepolicy) excludes certain plans, including Individual, from third-party API calls. A successful login or HTTP response does not establish an allocation.

Use the isolated setup and connector safeguards below. Check provider metering first. Never grant general Sprite access. In an empty directory on the test Sprite, use these commands from the local project tree, substituting ORG and NAME.

```sh
fly sprites exec -o ORG -s NAME --no-port-forward -- mkdir -p /home/sprite/ghost-folder/test
fly sprites file push -o ORG -s NAME casebook.mjs desk.mjs documents.mjs ledger.mjs box.mjs fixtures.mjs case.json /home/sprite/ghost-folder/
fly sprites file push -o ORG -s NAME test/folder-live.mjs /home/sprite/ghost-folder/test/folder-live.mjs
fly sprites exec -o ORG -s NAME --no-port-forward --dir /home/sprite/ghost-folder -- node test/folder-live.mjs start
```

After the waiting message, check `fly sprites list -o ORG` for suspension and record the IST time. Replace `start` in the last command with `resume`. The publisher changes only its synthetic credit document after each check. The watcher reads the four separate files at each step and checks against the expected input only after calculating the decision. The checks are four seconds apart plus processing time. After the correction, remove all access to that connector from Sprites. Run the command ending in `denied`. Verify that discovery failed without any content request. Inspect `.runs/report.json` privately. The identifiers in `.runs/test-only.json` and `.runs/input-ids.json` must stay private.

This is an ordered test. Four independent reads are not an atomic Box snapshot. If a publisher can edit multiple sources during one read, use a stable version manifest or retry against unchanged versions before acting. The trial changes a single source between complete reads. Local input supports arbitrary synthetic combinations within the documented schema.

## Earlier single-file Sprite and Box verification


On 26 Dec 2026 a private Fly Sprite processed four versions of a single synthetic JSON file through the Box connector. The [application trace](evidence/box.txt) uses IST. The dates inside the statements simulate successive billing dates. The run used flyctl v0.5.42 and Node v26.10.0 on Sprites 2. The [earlier disk test](evidence/sprite.txt) is separate.

| Time in IST | Live observation | Decision |
|---|---|---|
| 3:12:29 PM | Create version 1, 14 rows | Draft about $18.00 on A-12 |
| 3:13:09 PM | Read the same version again | Saved state byte-for-byte unchanged |
| 3:13:10 PM | Version 2, 15 rows | A $6.00 refund reduces the question to $12.00 |
| 3:13:51 PM | Fly reports suspended | The next command resumes the same Sprite |
| 3:14:31 PM | Version 3, 16 rows | Final $12.00 arrives and the draft is withdrawn |
| 3:14:33 PM | Version 4, 16 rows | AR-01 now refers to A-10. Keep the verified $0.00 and withhold the draft |
| 3:16:47 PM | Remove Sprite access, then retry | Discovery refuses access, saved state unchanged, no draft on the current page |

A separate [test publisher](test/box-live.mjs) received HTTP 201 four times. It checked the file identity and a distinct version on each update. The [agent client](box.mjs) only reads. It received five direct HTTP 200 responses. The denied check stopped before another download. The process was invoked once per check, with no scheduled Box monitor or public endpoint. Removing Sprite access leaves the organization’s Box connection in place. The test file remains in the isolated account.

## Check the evidence offline

Run `node build.mjs` and `node --test test/*.test.mjs` from the project directory with Node 22 or newer. Neither command starts the live publisher. [The export verifier](recording.mjs) recomputes the [four saved states](evidence/box-states.json) and checks timestamps, row counts, amounts, actions, repeated read, suspension and refusal against the ordered trace. This is a consistency check on a redacted application log. Independent provider verification requires a fresh run below.

## Reproduce in an isolated environment

Check provider plans, metering and permissions first. The test writes a file and three revisions and uses cloud resources. Use an empty Box test identity with documented third-party API access. [Fly’s Box connector](https://fly.io/sprites/ecosystem/) requests account-wide read/write access. An isolated folder inside an ordinary account would still expose the rest of that account to the connector.

Use an authorized Fly organization with Sprites 2 and a unique Sprite name and label. Replace ORG and NAME in the commands. Keep the disk persistent and the Sprite private. Only push the listed files. The examples use the [create](https://docs.fly.io/flyctl/cmd/fly_sprites_create), [exec](https://docs.fly.io/flyctl/cmd/fly_sprites_exec) and [file push](https://docs.fly.io/flyctl/cmd/fly_sprites_file_push) commands.

```sh
fly sprites create -o ORG NAME --label purpose:ghost26 --idle-timeout 20s --max-cpus 1 --max-ram-gb 1 --skip-console
fly sprites exec -o ORG -s NAME --no-port-forward -- node --version
fly sprites exec -o ORG -s NAME --no-port-forward -- mkdir -p /home/sprite/ghost
fly sprites file push -o ORG -s NAME case.json ledger.mjs fixtures.mjs agent.mjs box.mjs build.mjs view.html app.js style.css winter.svg recording.mjs documents.mjs casebook.mjs stage.js stage.css /home/sprite/ghost/
fly sprites file push -p -o ORG -s NAME test/box-live.mjs /home/sprite/ghost/test/box-live.mjs
```

Connect the isolated Box identity under Sprites → Connectors. Leave **Allow all sprites** off. Restrict the connection to the intended name prefix and label. Verify exactly one authorized Sprite. Inside it, check `sprite-env connectors find box` privately using [Fly’s discovery procedure](https://docs.fly.io/sprites/sprites-2/connectors). Require one connected match. Keep gateway identifiers, account details, headers, URLs containing credentials and the raw discovery output private.

The [gateway](https://docs.fly.io/sprites/concepts/connectors) base is `http://sprite.internal/v1/gateway/box/CONNECTION_ID`. The publisher uses `POST /upload/files/content` and `POST /upload/files/FILE_ID/content`. The agent uses `GET /2.0/files/FILE_ID/content` without an Authorization header. It refuses redirects, missing policy, ambiguous matches, payloads over 64 KiB and unrecognized statements. There is no direct Box or local file fallback for a gateway failure.

Run the following command with the final argument set to `1`, then `repeat`, then `2`, checking each result against the table.

```sh
fly sprites exec -o ORG -s NAME --no-port-forward --dir /home/sprite/ghost -- node test/box-live.mjs 1
```

1. Check `fly sprites list -o ORG` until the Sprite reports suspended. Save the observed time privately. Run the same command ending in `3`, then `4`. No reset is needed.
2. Remove the prefix and label from the connector policy, leave **Allow all sprites** off and verify no Sprite has access. Run the command ending in `denied`. Verify the final PASS line. Do not remove the connection before this check.
3. The publisher keeps its identifiers in `.runs/publisher.json`. Keep this file private. The agent stores `.runs/box/state.json` and `.runs/box/current.html`. Reload any open snapshot to see changes. The four saved checkpoints are `.runs/box/run-1.json` through `run-4.json`. Only synthetic checkpoints and sanitized trace lines belong in an export. Keep the original run intact when comparing trials.

For a read-only check with an existing authorized synthetic statement, run `node build.mjs --box-file FILE_ID` inside the Sprite with its numeric file ID. Use a separate fresh working tree for each independent history. The agent needs the preceding good version to detect a rewritten reference. Bounded polling with `--poll 4` was tested against a local inbox. The live Box test used individual commands.
