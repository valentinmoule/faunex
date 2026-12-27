# Identification quota

Use the serialized database quota guard and its retry timestamp for camera and gallery; return pause and daily-limit flags separately so clients resume at the real unlock time without exposing thresholds.
# Identification models

Every account starts with the fast Flash Lite pass; the primary Flash model runs only as the deep pass when the fast answer is vague or unsure (demo account excepted), because the always-deep setup took ~14 s per photo.
# Identification latency

Each step logs its duration (`payload.timings`); the dataset log is written after the response, catalogue lookups stay indexed, and a crop whose fast answer already needs the deep pass skips the cheap zoom pass, because non-AI waits once cost more than the model call.
