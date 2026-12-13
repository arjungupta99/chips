# 0305. A voice note is its sender's bubble, with its spectrum

Date: 11 December 2026
Status: Accepted, 11 December 2026, on Arjun's "go with A, build it and ship". The mock
(<https://claude.ai/artifact/4koyw5EcTm29iDqizYGwNP>, source in
`chips-notes/mocks/voice-note-bubble/`) offered A, one bubble with the sound first; B, the sound
and the words as two joined bubbles; and C, the words first with a small strip of sound under
them, beside the card as it was. Amends [0054](0054-a-voice-note-is-written-down-when-it-arrives-by-whisper-on-the-server.md)
(how a voice note is drawn) and goes with [0304](0304-hold-the-field-to-record-a-voice-note-and-let-go-to-send-it.md).

## Context

With voice notes one hold away (ADR 0304), Arjun sent a few on his phone and said: "the voice note
bubble looks old and plain, can we make it look better? and make it not say voice note. Fix the
text font and show the spectrum." A voice note was a bordered card under its message: a play
button, the words *Voice note*, its length, and what was said in 13-point grey. Every other thing a
person says in a room is a bubble on their side in their colour.

No voice note carried its loudness, so a spectrum had nothing to be drawn from. The server already
decodes every voice note to sixteen-kilohertz samples to hear what was said (ADR 0054), even where
whisper is not installed.

## Decision

1. **A voice note is a bubble of its sender's** on the phone, the iPad, the web and the Mac: yours
   in your teal (on the phone the scrolling field your messages sample, on the web the same field),
   anyone else's in theirs, at one width whatever was said (276 points on the phone, 300 pixels on
   the web). It says nothing of being a voice note. A round button plays it and pauses it; beside
   it, its spectrum and how long it runs, or how far it has got while it plays; under them, what
   was said, in the size a message's words are (17 points on the phone, 13.5 pixels on the web) and
   the bubble's own ink. Sound that is not a voice note (any name but the one Chips gives a note)
   shows its name small over the row. On the web a small arrow at the end of the row downloads it.

2. **The spectrum is the note's own loudness, measured by the server when it arrives.** From the
   samples it decodes for whisper, the server cuts the note into 64 runs and gives each its
   loudness in decibels under the loudest run's, over the forty a voice moves through, as 0 to 100
   (`waveformOf`, `server/src/domain/sound.ts`); a note shorter than 64 milliseconds has fewer, and
   silence is every level at 0. It is kept on the upload (`uploads.waveform`, migration 0069) and
   carried on the attachment as `waveform`, the way the transcript is. A client fits it to the
   bars its bubble has room for, each bar the loudest of the levels it covers (`barsOf`,
   `packages/core/src/attachments.ts`): about 34 on a phone, 40 on the web. As it plays, the same
   bars are drawn bright over the dim ones as far as it has played, easing on between the player's
   reads.

3. **A note with no measured spectrum draws a plain line,** dim, lit as it plays: a note from a
   server before this, or sound that could not be decoded. Never a pattern made to look like one.
   Notes sent before the update keep their line: a message keeps the facts of its attachments from
   when it was sent, and filling old ones in would need a way to ask for a note's spectrum apart
   from its message, which is not built.

4. **Under something of the same message, a note joins it.** A message's typed words are its
   bubble, its photos hang under it as tiles, and its voice notes are the next bubbles down; a
   note under any of those, or under another note, has its top corner on its side tucked in, as a
   run of one person's bubbles does, so the message reads as one.

## What is not the mock

- The mock's bars rose in as a note landed. In a room that draws rows as they scroll into view
  they would rise on every scroll, so they stand still.
- The mock had no Download on the web. The card had one, and the bubble keeps it as a small arrow
  rather than a row of its own.

## Where it is

- Server: `waveformOf` and its tests in `server/src/domain/sound.ts`; the samples measured in
  `server/src/infrastructure/media/whisper-sounds.ts`; kept by `uploads-registry.ts`; carried by
  `attachmentOf` in `server/src/application/use-cases/uploads.ts`; migration
  `0069-voice-note-waveforms`.
- Protocol: `waveform` on `attachment`, with `WAVEFORM_BARS` and `WAVEFORM_TOP`
  (`packages/protocol/src/primitives.ts`).
- Core: `Attachment.waveform`, read only when it is a list of levels, and `barsOf`.
- Phone and iPad: `VoiceNote` in `apps/mobile/src/spaces/Attachments.tsx`; the disc and the
  spectrum in `VoiceBits.tsx`; the lit box in `VoiceMotion.tsx`; the player in `VoicePlayer.tsx`,
  reading its place every tenth of a second.
- Web and Mac: `VoiceCard` in `apps/web/src/app/Attachments.tsx`, `.voice-bub` in `styles.css`.

## Consequences

- The spectrum needs the computer side updated: a phone on the new app talking to an older server
  draws every note with a plain line, and is otherwise the same.
- A harness sees `waveform` on a voice note's attachment. It is optional, so one written before it
  is unaffected.
- A voice note is now one width, so a room of them reads as a column of bubbles rather than cards
  of different widths.
