# ADR-0011 — Leave room for a GPU processing step; build none in v1

**Status:** Accepted · 2026-12-01

## Context

The homelab node has an RTX 2070 Super (8 GB). GPU work on photos is plausible later
— embeddings for search, tagging, upscaling — and the choice of Node should not
foreclose it. Nothing in v1 needs it: `sharp` is CPU-only and resizing is not the
bottleneck a GPU fixes.

## Decision

Build nothing GPU-related in v1. Keep two properties that make it an addition and not
a redesign:

1. **Processing is named steps** (ADR-0006). A GPU step is one more name, backfilled
   over the library by inserting pending rows.
2. **Originals are plain files at a stable path** (ADR-0005), readable by anything
   mounted on the volume.

When a step is wanted, try `onnxruntime-node` with the CUDA provider in-process
first. If that does not hold up, run a separate worker — likely Python — that claims
steps and reports results through the server's API.

## Consequences

- The web framework was never the constraint; this ADR exists so nobody concludes
  later that Node has to go.
- **Unverified:** that `onnxruntime-node` supports CUDA on `linux/amd64` in the
  version current at the time, and that k3s on the node has the NVIDIA runtime and
  device plugin installed. Both are checked when the work starts, not assumed from
  this file.
- An out-of-process worker cannot open the SQLite file (ADR-0004), so the server
  needs claim and complete endpoints for steps that it does not have today.
- A GPU image is several gigabytes, and one pod holding the GPU blocks any other
  workload from it.
- Step outputs so far are files. Embeddings or tags need somewhere to live in the
  schema, and vector search in SQLite means an extension `node:sqlite` may not load.
