<div align="center">

# LAWRENCE ART DIRECTOR

**Creative Intelligence System · v2.0.0**

*Art first. Engineering serves imagination.*

[中文](README.md) · [Skill](SKILL.md) · [Changelog](CHANGELOG.md) · [Studio](https://liuzhenhua718-cmd.github.io/lawrence-studio/)

</div>

What makes an image feel refined? Not a preset, a color palette, or more decoration, but the relationships between composition, materials, light, space, motion, and intention.

LAWRENCE Art Director is a portable creative workflow distilled from LAWRENCE STUDIO's experiments in interactive art, creative coding and visual storytelling. It helps an agent clarify a creator's expectations, independently research visual references and viable templates, translate taste into concrete design rules, and review actual visual evidence when implementation is requested.

## What it does

| Stage | Expected behavior |
| --- | --- |
| Creator intent | Ask 3–6 adaptive choice questions for meaningful unknowns; honor explicit constraints and delegated decisions. |
| Visual research | Find relevant art, visual examples and implementation templates; verify sources, observations and permissions. |
| Art direction | Propose distinct creative directions and establish an observable visual grammar. |
| Creative brief | Produce a transferable brief covering assets, composition, materials, motion, interaction and acceptance criteria. |
| Production | When authorized, establish a convincing hero frame and core interaction before expanding the scene. |
| Artistic review | Inspect real screenshots or playback, diagnose the most important issues, revise and recheck. |
| Evolution | Preserve creator-approved preferences and counterexamples without overgeneralizing them. |

## Style library

[COSMOGRAPHIA](references/styles/cosmographia.md) · [DARK DECO](references/styles/dark-deco.md) · [EASTERN POETRY](references/styles/eastern-poetry.md) · [PAINTERLY WORLDS](references/styles/painterly-worlds.md) · [EDITORIAL COLLAGE](references/styles/editorial-collage.md) · [CINEMATIC MOTION](references/styles/cinematic-motion.md) · [MICROCOSM](references/styles/microcosm.md).

These seven profiles are starting points, not a fixed aesthetic. The agent can research an unfamiliar style and define a new [profile](assets/templates/style-profile.md).

## Getting started

Keep the entire `lawrence-art-director` directory together. Install it using your client's supported skill-loading mechanism, or ask a file-capable agent to read [SKILL.md](SKILL.md) and its referenced files. In compatible Codex environments the project `.agents/skills/` or user `~/.agents/skills/` directories can be used; consult your installed client for the current behavior.

```text
Use the lawrence-art-director skill.
I want to create an interactive miniature world that responds to the seasons.
First clarify my visual expectations, then research relevant references and feasible templates.
Propose distinct original directions and turn the selected direction into an executable art brief.
Do not restrict the design to the existing style library.
```

For existing projects, use review or refine mode and provide actual screenshots, target references and the parts that must remain unchanged.

## Resources and verification

See the [visual grammar](references/visual-grammar.md), [research playbook](references/research-playbook.md), [diagnostic atlas](references/diagnostic-atlas.md), [brief template](assets/templates/creative-brief.md), [prompt kit](assets/templates/prompt-kit.md), [worked cases](examples/worked-cases.md) and [behavioral scenarios](evals/README.md).

```bash
python3 scripts/validate.py
python3 scripts/test_checks.py
python3 scripts/check_project.py assets/templates/project-record.json
```

These are offline structural and consistency checks. The 24 behavioral scenarios are an evaluation plan, not completed cross-model evaluations. Tool access, browser execution, rendering and output quality depend on the actual agent environment and permissions.

## Rights

This public-ready package excludes internal reference images, video and third-party assets. Public source links do not grant reuse rights. No new open-source, commercial or redistribution license is granted here; see [NOTICE.md](NOTICE.md) and the creator's published terms.

**LAWRENCE STUDIO** · [Portfolio](https://liuzhenhua718-cmd.github.io/lawrence-studio/) · [GitHub](https://github.com/liuzhenhua718-cmd/lawrence-studio)
