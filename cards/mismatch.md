# Pair identity does not line up

**Evidence:** The reply unit differs, or its function with the exception bit removed is not the requested function. Matching checksums do not fix a pairing error.

**Limit:** Do not attach the returned data to the requested unit. Even an apparent match is not a unique transaction identifier: equal-length reads at different offsets may produce an identical reply.

**Next:** Review adjacent requests, timing and capture direction on one segment. Re-establish the request context before associating any register values.

**Reference:** Serial §2.2–2.4; Application §6.3–6.4, §7.
