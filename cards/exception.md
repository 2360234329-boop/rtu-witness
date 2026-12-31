# Exception response: keep the code

**Evidence:** A matching exception-shaped frame carries the requested function with bit 7 set and one code byte, not register data. 01 concerns the function, 02 the address span, 03 the encoded request value and 04 a server failure.

**Limit:** Code 02 does not isolate the first offset. A valid starting offset and an excessive quantity can cross a table boundary. Preserve unfamiliar codes without inventing a meaning.

**Next:** Record function, start, inclusive last offset, quantity and code. Compare the entire span with the correct device model and map revision. No word should be extracted from an exception.

**Reference:** Application §6.3–6.4, §7.
