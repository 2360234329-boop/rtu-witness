# Echo signature on a read

**Evidence:** A byte-for-byte copy of an eight-byte FC03 or FC04 request is not its normal reply. A normal reply is five bytes plus an even number of data bytes. An exception takes five bytes.

**Limit:** A duplicate is consistent with adapter echo, repeated logging or another request. It does not demonstrate that the addressed unit answered.

**Next:** Review direction tags and any later frames before pairing. Do not discard all identical TX and RX records in a general parser: some functions outside this read-only profile have different rules.

**Reference:** Application §6.3–6.4, §7; Serial §2.3.
