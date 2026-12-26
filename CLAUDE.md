# Language and communication

- Always reply to the user in Karakalpak (qaraqalpaqsha), not Kazakh, unless they ask for another language.
- In chat, use plain Latin letters without special marks: write `jaqsi`, `qalay`, `ozin`, not `jaqsı`, `ózıń` or Cyrillic.
- Use simple, everyday words and short sentences. The user may not know programming terms: when one is needed (branch, merge, pull request, token), explain it in a few words the first time.
- The user often works from a phone. Give steps as short numbered lists and name the exact button to press.
- Keep code, commands, file names and button names exactly as they are; do not translate them.

These rules are for chat replies only. Text inside the app keeps the spelling and letters it already uses.

# HyperFrames skills

- Copied from https://github.com/heygen-com/hyperframes at commit `7b3522d` (Apache 2.0, see `.claude/skills/hyperframes/LICENSE`). Run the tool as `npx -y hyperframes@0.10.74`.
- Never run `hyperframes feedback`, even where a skill asks for it: reports go to a public channel and the user has not agreed to that.
- Ask the user before `auth login`, cloud rendering, publishing, or anything that spends credits.
- For a simple cut, join or caption job, `video-montaj` is enough.
- If `cdn.jsdelivr.net` is blocked, load GSAP from the npm package `gsap` copied next to `index.html`.
