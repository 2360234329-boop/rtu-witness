# Quiet interval between frames

**Evidence:** The stated end-to-start gap is shorter than this review profile. Through 19200 bit/s, use 3.5 characters at 11 bits per character. Above 19200 bit/s this lab adopts the recommended fixed 1750 microseconds.

**Limit:** A host callback is not a wire timestamp. A short reported gap alone cannot identify a nonconforming device. No timing decision is possible from bytes alone.

**Next:** Check that the interval begins after the final stop bit and ends at the next start bit. Keep the separate in-frame gap test out of this comparison. The lab does not measure inter-character gaps.

**Reference:** Serial §2.5.1 and §2.5.1.1.
