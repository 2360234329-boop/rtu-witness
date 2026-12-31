# Payload length does not fit

**Evidence:** A normal read needs two data octets per requested word. The declared count must equal both that number and the actual data size. An exception frame instead has just one code byte between function and CRC.

**Limit:** A plausible prefix is not a partial measurement. A short trace, a reply to another request or a nonconforming frame may look alike. Never invent the missing bytes.

**Next:** Compare the full captured size, declared count and requested quantity. An exception occupies five RTU bytes; a normal response occupies five plus twice the requested quantity.

**Reference:** Application §6.3–6.4, §7; Serial §2.3, §2.5.1.
