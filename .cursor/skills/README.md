# Design skills kept for this app

MIT texts are in each folder. Upstream skill bodies are the SKILL files; do not run their website generators, search scripts, or stop-hooks on inPlace.

| Folder | Upstream | Use here |
| --- | --- | --- |
| `ui-ux-pro-max` | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | Mobile checklist: 44–48px targets, contrast, press feedback, selected state not by color alone, focus ring. |
| `hallmark` | [Nutlope/hallmark](https://github.com/Nutlope/hallmark) | Floor only: one red primary button, no emoji icons, no `transition: all`, focus visible, reduced motion. Not the website deal/scaffold flow. |
| `interface-craft` | [jakubkrehel/skills](https://github.com/jakubkrehel/skills) `better-ui` | Sheet radius, image edge, press without layout shift. |
| `taste-skill` | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | Check the real screen in a browser. The skill itself is for marketing sites; its SKILL.md is vendored so the license travels with it, and its gate hook is not installed. |

Locked look: theme tokens in `src/domain/themes.ts`, Lagoon Teal on ivory by default, Korean UI, three-level fog map. Out pins stay gray and black.

[Lumina SFX](https://github.com/LuminaBench/lumina-sfx) allows rendered sounds inside an app. The cues in `assets/sfx` are original synthesis, not that catalog, so the catalog is not vendored. [unprompted](https://github.com/mocasus/unprompted) is a web direction checklist; the Tailwind exporters are unused. Its applicable checks are recorded against `DESIGN.md`.
