# Security
- No keys, seeds, or viewing keys are requested, stored, or transmitted.
  Never enter a seed phrase into this app or any page claiming to be it.
- Viewing keys (UIVK/UFVK) reveal shielded activity: solver deployments
  must scope them read-only, rotate, and store in a secrets manager.
- Policy defaults are conservative (0.5 ZEC/intent, 1.0/day, shielded-only).
  Raise caps deliberately; keep the kill switch reachable.
- Report issues privately to the maintainer before public disclosure.
