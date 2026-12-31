# Host notes

## Ask only for the rule

A lab or support agent may need a defensible follow-up question without putting
a field trace in its search log. Keep two layers separate:

| Layer | May contain | What travels in the shared pack |
| --- | --- | --- |
| Local observation | request, reply, optional timing and comparison | nothing |
| Rule retrieval | one fixed quoted phrase, authorized card and pin | original card and redacted rule receipt |

The CLI and the browser use the same [pure decoder](../src/trace.mjs). The fast
path reads a local Markdown card. The **explain** path does a real MCP search
and read, then invokes export, verify and cite before returning JSON. It never
sends a pasted frame as a search term. Standard output of **explain** includes
the observation, so keep the whole result private. If sharing, use only the
reviewed bundle in `proof/` or its cite output. Caller redaction does not hide a
query. No script scans the host's own skills, chat history or memory.

For a host that can launch Node, run from this repository after `npm ci --ignore-scripts`:

```sh
node tools/pack.mjs explain span
node tools/pack.mjs explain - < examples/read.json
node lab.mjs json < examples/read.json
```

For PowerShell, use `Get-Content -Raw examples/read.json | node tools/pack.mjs explain -`.
The `lab.mjs json` variant needs no install and only points to a saved receipt.

**Suggested answer contract:** state the observed fact, explain the limit of the
rule, ask for one discriminating observation, and attach the citation to the
rule only. If verification fails, do not say that retrieval was checked.
The classifier prioritizes one blocking observation instead of guessing all
possible faults. A stale or missing map is not an instruction to probe a system.

Example: “The response reports exception 02 for a read spanning offsets 99–100.
That alone cannot distinguish an invalid first address from crossing the end of
the table. Which offsets are present in the FC03 map for this model and revision?”
[Rule](../cards/exception.md) · [saved verify and cite](../proof/verification.json).

## Scope

* JSON accepts `tx` and `rx` as complete hex byte strings including CRC in wire
  order. Adjacent complete bytes and whitespace are accepted, not labels or
  half bytes. The intentional absence of a response is `"rx": null` plus a
  positive integer `windowMs`. Omission and malformed data are errors, not silence.
* Optional `baud` and `gapUs` must be supplied together for a pair. The gap is
  the integer number of microseconds from the end of the request's last stop bit
  to the response's first start bit. The lab uses an 11-bit character up to and
  including 19200 bit/s. Above this it adopts the recommended fixed 1750 µs
  inter-frame minimum. It cannot test in-frame gaps or the timestamp source.
* An optional `previous` object contains one prior pair. Both must have the same
  normal read request and compatible replies for comparison. Repeated bytes
  do not imply fresh samples. The HTML entry form accepts a single pair; the
  comparison example and JSON path handle two.
* Only unicast units 1–247, FC03 (holding) and FC04 (input), 1–125 words in
  zero-based PDU space 0–65535. No TCP, ASCII, writes, stream splitting, serial
  hardware or device-specific interpretation. No physical testing is implied.
* After syntax checks the first blocking rule wins: request shape and CRC,
  request fields, absent reply, minimum reply size and CRC, exact echo,
  supplied inter-frame gap, address/function pairing, exception or size.
  Compatible responses return big-endian unsigned words. The on-wire CRC field
  is low byte first. Compare counterexamples in [tests](../test/trace.test.mjs).

## Reuse in a different host

`npm run verify` replays the checked-in receipts. To check just one from this
directory's parent without network calls or global binaries:

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify proof/exception.bundle.json --pack proof/rtu.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite proof/exception.bundle.json --pack proof/rtu.v5
```

For your own stdio host, follow Knolo's
[pack-share guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md)
and [receipt guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md).
Use the image and policy paths shown here, a new local config and a private audit
directory. Example from the repository root, with a fresh `.tmp` directory:

```sh
node -e "require('node:fs').mkdirSync('.tmp/audit',{recursive:true})"
node node_modules/@knolo/cli/bin/knolo.mjs mount add sha256:0c706dd8643e17c317f2bafb6c7e750d94480b41ad4f8048bea5cf0d085b8131 --path proof/rtu.v5 --policy proof/policy.json --config .tmp/reader.json --id rtu --agent reader --audit-dir .tmp/audit
node node_modules/@knolo/mcp/bin/knolo-mcp.mjs --config .tmp/reader.json
```

The last command waits on stdio for an MCP client. Use the absolute config path
if the host has a different working directory. A reader can call `knolo_search`
with `{"query":"\"exception response\"","imageIds":["rtu"]}`. Take the
`objectId`, `imageId` and `stateRoot` from the one expected hit for `knolo_get`.
The [replay runner](../tools/pack.mjs) automates the complete flow in a temporary
directory and removes it after the run.

To author a new version, edit the original cards and keep their headings unique.
`npm run build:pack` replaces the local review artifacts; `npm run preview` rebuilds
the standalone HTML. Update the documented pin, size and any example IDs and rerun
`npm run check`. These commands do not publish anything.

## Sources and license

The cards are original summaries and examples, not excerpts. Protocol references:

- [Application: Modbus Application Protocol V1.1b3](https://www.modbus.org/file/secure/modbusprotocolspecification.pdf),
  sections 4.2, 4.4, 6.3, 6.4 and 7: addressing, functions, sizes and exception codes.
- [Serial: Modbus over Serial Line V1.02](https://www.modbus.org/file/secure/modbusoverserial.pdf),
  sections 2.1–2.5 and Appendix B: address classes, RTU frame spacing and CRC.
- [Modbus Organization specifications index](https://www.modbus.org/modbus-specifications).

All scenarios and maps here are illustrative. The standards and package
dependencies retain their respective licenses. No vendor register table, plant
data, private capture, transcripts or credentials are part of the example.
