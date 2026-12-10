# Implementation decisions

- The MVP starts with an in-repo starter implementation and will be promoted in phases.
- Minor units are signed integers and per-currency posting sums must be zero.
- Cloudflare/D1/Better Auth dependencies remain behind adapters; domain logic is runtime-independent.
- Unspecified defaults use the simplest secure implementation consistent with the specification.
