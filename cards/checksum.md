# Checksum mismatch at the selected boundary

**Evidence:** The CRC calculated over the frame excluding its last two bytes disagrees with those two bytes in low-byte-first order. Preserve both the observed and expected octets.

**Limit:** There is no usable register value here. A disagreement cannot locate the damaged byte or distinguish line noise from a clipped capture, bad framing or a transcription error.

**Next:** Inspect an independent recording of the complete frame. Check the byte boundary and selected serial format before comparing. Do not replace the recorded CRC and call the original data valid.

**Reference:** Serial §2.5.1.2 and Appendix B.
