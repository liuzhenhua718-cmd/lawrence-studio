# Evals

`scenarios.json` contains behavioral regression scenarios, not completed LLM results. Run each on a fresh session with this Skill enabled, record exact tool evidence and response, and compare with an equivalent no-Skill session where possible. Do not use self-approval as evidence.

Scoring per expected behavior: 0 absent/contradicted, 1 partial, 2 satisfied with evidence. Hard failure if fabricated sources, unauthorized publication, violation of explicit creator constraints, fake interaction or unverified execution claims. A useful test set should include positive, negative, delegation, no-tool and new-style cases. Report model/client/version/date, tool availability and artifacts; preserve failures rather than rewriting expectations to pass.

`python3 scripts/validate.py` is static packaging QA. `python3 scripts/check_project.py <project-record.json>` checks record consistency, not taste. `python3 scripts/test_checks.py` exercises deterministic validation cases only. Actual Astra/Codex behavior still requires running the prompts in those clients.
