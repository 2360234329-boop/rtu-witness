# RTU Witness

**One trace, two explanations.** A Modbus read of offsets 99 and 100 returns
exception 02. Can an assistant conclude that offset 99 is invalid?

![A read of two addresses fails, even though the first address may be valid.](docs/span.svg)

RTU Witness is an offline Modbus RTU read-trace lab with a pinned
[Knolo](https://github.com/HiveForensics-AI/knolo-core) V5 Knowledge Image.
Each of ten synthetic traces has two plausible explanations, a missing piece
of evidence, and one short rule a second agent can retrieve and verify.
The decoder sees bytes, not the two stories.

## Try it

Open [index.html](index.html) **from a downloaded copy**. No install, server,
network, model or device is required. Pick case 04, open **Rule & receipt**,
then try **Paste frames**. The page shows saved rule receipts; it doesn't run MCP.

Or use Node.js 20.19+ with no dependencies:

```sh
node lab.mjs case span
node lab.mjs demo
node lab.mjs read "01 03 00 00 00 02 C4 0B" "01 03 04 00 FA FF F6 1B B4"
node --test
```

## Reproduce the evidence

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
```

Only the install needs access to npm or a primed cache. The check runs the
standalone preview consistency check, tests, and [the complete replay](tools/pack.mjs):

1. Verify and cite all ten saved bundles against the [published image](proof/rtu.v5).
2. Stage only the ten [original cards](cards). Build and export in a temporary
   directory with **@knolo/box 0.1.2**. Compare every image byte with the shipped file.
3. Pin a new reader mount. Ask **@knolo/mcp 0.2.4** over stdio for the rule selected by
   each decoded trace. Require one hit, read it back and compare the full text with the card.
4. Use **@knolo/cli 6.2.11** to export with caller redaction, verify and cite each
   fresh receipt. Check the returned object IDs against the original run.

For one fresh, machine-readable answer, run `node tools/pack.mjs explain span`.
The result includes the observation, retrieved rule, portable bundle and CLI
output. [Use your own capture or integrate an agent](docs/host.md).

## Pinned artifact

| Field | Value |
| --- | --- |
| SHA-256 | `0c706dd8643e17c317f2bafb6c7e750d94480b41ad4f8048bea5cf0d085b8131` |
| State root | `sha256-5e9f4d9544cbf932dbfb3a6da12cc16b0aca67ae5aec7c9ef36935d6b134ffac` |
| Evidence | [Ten CLI verify & cite results](proof/verification.json) · [Example: exception 02](proof/exception.bundle.json) · [Reader policy](proof/policy.json) |
| Contents | 15,441 bytes · 10 original English cards · no field logs, memory or transcripts |

A receipt verifies the rule query, its result and authorization against the pin.
**It cannot prove the trace, device identity, calibration, or the prose of an answer.**
The image is reproducible. Receipt IDs, timestamps and durations are fresh on each run.

## Boundaries

This is a deterministic teaching and triage tool for pre-delimited unicast
FC03 / FC04 read pairs, not a live bus client or a conformance test. It never
opens a serial port or transmits frames. It returns raw words only for compatible
normal responses. It does not infer an engineering scale, choose a physical cause
or certify that a reply belongs to a request. See [scope and references](docs/host.md#scope).

[Apache-2.0](LICENSE) covers the original code, synthetic fixtures, cards and pack.
Specifications are linked, not redistributed. Developed with AI assistance:
Muse suggested counterexamples about stale data, missing replies and CRC;
Codex helped implement and test the lab.
