---
name: video-montaj
description: Edit the user's video files with ffmpeg - cut, join, vertical 9:16 for Reels/TikTok/Shorts, transitions, subtitles, music under speech, loudness, removing pauses, smaller files. Use when the user sends a video or asks for montaj, a Reels, a clip, captions or music on a video.
---

# Video montaj

Uses only `ffmpeg` and `ffprobe`. Reply in the language and style set by `CLAUDE.md`.

## Steps

1. Run `ffprobe` on every input: size, rotation, fps, length, and whether it has sound. Look at a few frames before deciding on cuts or a crop.
2. If the request leaves the result unclear, ask at most three things: where it will be posted, how long, and what text or music. Otherwise use the defaults below.
3. Never overwrite or commit the user's media. Work in the scratchpad.
4. For a long edit, make a small fast draft first (`scale=540:-2`, `-preset veryfast`), then the final.
5. Check the result (see Checks), then send the file with `SendUserFile`.

## Defaults

- 1080x1920, 30 fps, H.264 `-crf 20`, `yuv420p`, AAC 192k at 48 kHz, `-movflags +faststart`
- Loudness -14 LUFS, true peak -1.5 dB
- Keep faces and text away from the top 12% and bottom 20%, where the apps draw their buttons

## Recipes

Normalise every clip before joining. `$N` fills the frame by cropping the middle; move the crop if the subject is off centre.

```bash
N="scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30,format=yuv420p"
A="aresample=48000,aformat=channel_layouts=stereo"
```

Show the whole picture on a blurred background instead of cropping:

```
[0:v]split[a][b];[a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20[bg];[b]scale=1080:1920:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1,fps=30,format=yuv420p
```

Join two clips with a transition (`offset` = length of the first clip minus the transition):

```bash
ffmpeg -ss 1 -t 5 -i a.mp4 -i b.mp4 -filter_complex "[0:v]$N[v0];[1:v]$N[v1];[0:a]$A[a0];[1:a]$A[a1];[v0][v1]xfade=transition=fade:duration=0.5:offset=4.5[v];[a0][a1]acrossfade=d=0.5[a]" -map '[v]' -map '[a]' -c:v libx264 -crf 18 -c:a aac joined.mp4
```

Subtitles, music that gets quieter under speech, and loudness, in one encode:

```bash
ffmpeg -i joined.mp4 -stream_loop -1 -i music.mp3 -filter_complex "[0:v]subtitles=s.srt:force_style='FontName=DejaVu Sans,FontSize=14,Bold=1,Outline=2,Alignment=2,MarginV=60'[v];[0:a]asplit=2[s1][s2];[1:a]volume=0.35[m];[m][s2]sidechaincompress=threshold=0.03:ratio=8:release=400[d];[s1][d]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]" -map '[v]' -map '[a]' -c:v libx264 -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart out.mp4
```

- A clip without sound: add `-f lavfi -i anullsrc=r=48000:cl=stereo` and trim it to the clip's length.
- Pauses: find them with `-af silencedetect=noise=-35dB:d=0.6`, then keep about 0.15 s on each side of speech so words are not clipped.
- Use a font that has the Karakalpak letters `á ǵ ı ń ó ú`; DejaVu Sans does. Check them on a frame.

## Limits to tell the user about

- ffmpeg cannot hear words. For subtitles, ask for the text, or use a transcription connector if one is available. Say first that it uses the user's credits, and have the user check the Karakalpak text.
- Use only music the user supplies or has the right to use.
- Do not realistically change a real person's face, body or actions.

## Checks

- `ffprobe`: size, length, and both a video and an audio stream
- `ffmpeg -i out.mp4 -af ebur128 -f null -`: close to -14 LUFS
- Extract and look at the first frame, one frame in each scene, one on each transition, and one with subtitles
- Report honestly anything that was not checked, such as how the music feels
