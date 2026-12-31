# Request envelope before diagnosis

**Evidence:** This lab accepts only an eight-byte RTU unicast request for 1–125 consecutive holding or input registers. The unit must be 1–247. The last zero-based PDU offset cannot exceed 65535.

**Limit:** Out of profile does not mean broken hardware. Other functions and transports can be valid elsewhere. A broadcast is not an ordinary read that should elicit a reply.

**Next:** Check the transport, function, unit, address base and count. Keep the device’s printed reference numbers separate from on-wire offsets. Do not wrap an out-of-range request.

**Reference:** Serial §2.1–2.3; Application §4.4, §6.3–6.4.
