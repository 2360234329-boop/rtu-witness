# Raw registers are not measurements

**Evidence:** Both frames fit this unicast FC03 or FC04 read. Each data pair gives a 16-bit word, high byte first. The PDU offset starts at zero. FC03 selects holding registers and FC04 selects input registers.

**Limit:** A passing CRC cannot establish device identity, calibration, freshness or physical units. A normal read reply has no starting offset. Even a byte-perfect pair needs external transaction context.

**Next:** Use the matching map revision. Confirm table, offset convention, signedness, scaling and multi-word order before converting. For example, FF F6 can represent 65526 unsigned or −10 in two’s complement.

**Reference:** Application §4.2, §4.4, §6.3–6.4; Serial §2.5.1.
