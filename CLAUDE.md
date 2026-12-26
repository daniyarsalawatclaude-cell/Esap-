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

# Remotion skills

- The `remotion-*` skills (except `remotion-to-hyperframes`) are copied from https://github.com/remotion-dev/claude-code-plugin at commit `64def5e` (MIT per its plugin manifest).
- Scaffold with `npx -y create-video@4.0.551 --yes --blank --no-tailwind <folder>`, outside this repository. The skills are written for 4.0.560, so check that a feature exists before relying on it.
- In a cloud session, render with `--browser-executable=/opt/pw-browsers/chromium`.
- Remotion is free for individuals and for companies of up to 3 people. If a larger company will use it, tell the user a paid license is needed. Never start a checkout or accept terms without the user's clear yes.

# Which video tool to use

- Cutting, joining, simple captions: `video-montaj`.
- New animated video or graphics over footage: HyperFrames by default.
- Remotion when the user asks for it, or for many videos from one template.

# ghost-editor skill

- Copied from https://github.com/kurbaitaev/ghost-editor at commit `daff16f` (MIT), without the demo media and the Zernio posting skill. Its folder here is `.claude/skills/ghost-editor`; read `~/.claude/skills/ghost-editor` in its guides as that path.
- Built for a Mac. In a cloud session, `prep.sh`, `build.mjs` and rendering work. These do not, or need something extra:
  - The build loads GSAP from `cdn.jsdelivr.net`. If blocked, copy `gsap.min.js` from the npm package `gsap@3.14.2` into the project and point `index.html` at it.
  - Face tracking works with `opencv-python-headless` from PyPI. Its model is included in the skill (checksum matches the official OpenCV file).
  - Transcription needs Whisper and its model. Otherwise build `words.whisper.json` from text and timings you have.
  - The B-roll checks need a Gemini key and send frames to Google. Ask the user first.
- Work on projects in the scratchpad, never inside the skill folder. Do not post or publish videos from this skill.
- Do not start helper agents for it unless the user asks: they use many tokens.
- Use it for raw talking-head footage or when the user names one of its styles.

# Finding and adding skills

- `find-skills` is copied from https://github.com/vercel-labs/skills at commit `cf40f6e`.
- If `skills.sh` is blocked, search GitHub instead: `gh api -X GET search/repositories -f q='<topic> claude skill' -f sort=stars`.
- Before adding any skill: read its `SKILL.md` and scripts, check the license, and tell the user in simple words what it does and any risk. Add it only after the user says yes, by copying it into `.claude/skills/`.
- Check first whether a skill already here does the job. Each extra skill uses more tokens in every session.
