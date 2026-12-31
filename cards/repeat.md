# Repeated sample or repeated reply?

**Evidence:** The two supplied requests are identical and the corresponding normal responses have identical octets. There is no sample time in the basic register read format.

**Limit:** Neither a frozen sensor nor a constant physical value follows. Independent samples may quantize alike. A gateway may return a cached value.

**Next:** Look for an independent timestamp or sample counter in existing records. Confirm when that counter advances and how rollover works. Without one, report unchanged bytes only.

**Reference:** Application §6.3–6.4. Freshness is an application-level question.
