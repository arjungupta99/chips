# 0304. Hold the field to record a voice note, and let go to send it

Date: 11 December 2026
Status: Accepted, 11 December 2026, on Arjun's "go with A, push and build it". The mock
(<https://claude.ai/artifact/KiECsLYXueiDdxPEiENoqt>, source in
`chips-notes/mocks/hold-to-record/`) offered A, let go and it sends; and B, let go and it waits as
a chip for Send. Amends [0054](0054-a-voice-note-is-written-down-when-it-arrives-by-whisper-on-the-server.md)
(voice notes) for the phone's field. The attach sheet's Voice note stays as it is.

## Context

A voice note on the phone takes five taps: +, Voice note, the microphone, stop, and then Send once
the upload is in. Every messenger people use lets them hold and talk instead. Arjun asked for it on
11 December: "I need another feature where I could send audio with long pressing the text field
bar in a space", with "some cool animation when voice recording activates and stops", the recording
pill yellow, and the pill starting as the field's own size and growing over the +.

The field already answers three touches: a tap puts the caret in, a drag up out of it raises the
column of faces (ADR 0229's addendum), and a drag up from the faces does the same. A hold has to
leave all three alone.

## Decision

1. **A finger held still on the field for 0.3 s starts a recording** (0.3 s until 11 December
   2026, when Arjun asked for half as long again; 0.45 s until the next morning, when he asked for
   a tenth less, then 0.405 s, 0.375 s and 0.35 s, and back to 0.3 s, each on his word), on the
   phone and the iPad,
   when the field is empty, the keys are down, nothing is staged, the room takes files and the build carries
   `expo-audio`'s native half. The hold is a pan that waits for the time with the finger still
   (`activateAfterLongPress`), so a finger that moves ten points first is a drag, and the drag up
   for the faces waits for the hold to fail (`Gesture.Exclusive`). A tap is over before the hold
   starts, and a hold that starts cancels the field's press. Once it records, dragging up does
   nothing. Mac and web are unchanged.

   Getting the recorder ready (the microphone check, the phone's audio set to record, the file
   made) takes most of a second on a phone. So it starts 120 ms after the finger lands, as soon as
   it is longer than a tap, and only the recording itself waits for the hold. The first word is
   kept, and a tap never touches the phone's audio. A finger that leaves or moves first unmounts
   the recorder, which puts the audio back; nobody is asked for the microphone until the hold
   begins.

2. **Let go and it sends** (since the second addendum, only on the pill; dragged off it, it is thrown away). The note is the attach sheet's: one channel of AAC at 96 kb/s, five
   minutes at most, uploaded and written down by the server as ADR 0054 says. It is staged as any
   file is, but held in the field (play mark, wave, length, "Sending…" and an ×) instead of as a
   chip, and sent by itself, to whoever the field is aimed at and as a reply if one is open, the
   moment its upload is in. If the upload fails, or words are typed meanwhile, or the field can't
   send, it becomes an ordinary chip for Send. The × takes it back.

3. **Slide left past 110 points and let go to throw it away** (replaced by the addendum: letting
   go short of the line throws it away). The pill turns red and a bin stands
   where the dot was; sliding back undoes it.

4. **A recording under 0.5 s is a held tap:** nothing goes, and nothing is said. The field said
   "Hold to record a voice note." for three seconds, then a second and a half, until Arjun asked
   for it gone the same day (12 December 2026). A sentence that needs reading, such as the
   microphone's, still stays three seconds.

5. **The first hold asks for the microphone and records nothing,** because the system's question
   takes the finger; the field then says "Hold the field again to record." A microphone refused
   for good says where to allow it, as the sheet does.

6. **The motion is the mock's.** The field turns yellow at exactly its own size, then grows left
   over the + as the + shrinks under its edge; the dot, the time, the level bars (from the
   recorder's meter) and "Slide to cancel" come in one after another, and a soft ring goes out.
   Letting go to send, it draws back in to the field's size as the + comes back and turns the
   field's colour holding the note; when the note is in the room it lifts away. Thrown away, the
   mic leaps into the bin, which gulps and wobbles, and the red drains. Too short, it shakes and
   drains. Every move is a curve that settles; with Reduce Motion on only the colours fade. Haptics:
   a lift as it starts, a tick across the line either way, a warning when thrown away, and the
   send's own tap.

## What is not the mock

The mock's bubble lands in the room the moment the finger lets go, with "writing down…" under it.
The app can't: a message carries its attachment, and the attachment exists once the upload, and
with it the transcription, is in. So the note waits in the field for that second or two, and the
room's line lands after. Sending the message first and its words later is ADR 0054's design to
change, not this one's.

## Where it is

- `apps/mobile/src/spaces/hold.ts`: the numbers and plain decisions (`endOf`, `canHold`, the
  slide's label and the meter's level), tested in `hold.vitest.ts`.
- `useHold.ts`: the pan. `FaceColumn.tsx`'s `FieldSlideOn` puts it on the field ahead of the drag
  up.
- `HoldRecorder.tsx`: the recording, loaded only where `hasAudio()` says, as `VoiceRecorder.tsx`
  is.
- `HoldMotion.tsx`: the pill and the + stepping aside, on Reanimated.
- `Composer.tsx`: `useHoldInField`, which stages the note, keeps it out of the chips and sends it.
- `Composer.test.tsx`: holding, sending by itself, throwing away, too short, a failed upload, the
  ×, the first hold's question, and when there is no hold.

## Consequences

- Holding the field is a second way to a voice note, and the quicker one; the sheet keeps the way
  that lets a person listen before sending.
- A recording starts only after the finger has been still for 0.3 s, so a press that rests a moment
  before typing (or before a paste menu) can start one. A recording under half a second is dropped
  without a word, so that costs nothing.
- No server, protocol or bridge change: an old server takes the note as it takes the sheet's.

## Addendum, 11 December 2026: slide up to send, and letting go anywhere else throws it away

*Replaced the same night by the second addendum below; kept for the record.*

Arjun, the same evening, after holding it on his phone: "we must only send a voice message, when
voice recording is on, plus finger swipe up outward after record. else delete the recording, no
swipe left to delete". A note went the moment a finger left the glass, so a hold that was only
resting, or a change of mind, sent a note to the room. Decisions 2, 3 and 6 change:

- **Slide up past 72 points, then let go, and it sends** (`SEND_AT`, `isArmed` in
  `apps/mobile/src/spaces/hold.ts`; the pan follows `translationY`, `useHold.ts`). Past the line
  the pill turns the teal of a note sent, the level bars with it, and *Slide up to send* (with an
  up arrow, rising a little with the finger) gives way to *Let go to send*; sliding back down
  undoes it. Letting go there is decision 2 as it was: held in the field, sent once it is in.
- **Let go anywhere short of the line and the note is thrown away**, with the bin's motion of
  decision 6 (the pill turns red, the mic leaps into the bin). Sliding left does nothing any more.
- A recording under half a second is still a held tap (decision 4), whichever way the finger went.
- A recording that reaches five minutes still sends as it is, though the finger is down: holding
  on that long means it.
- The hold waits 0.45 s, not 0.3 s (decision 1, on his word earlier the same evening).

The haptics are as they were: a tick across the line either way, a warning when thrown away.

## Second addendum, 12 December 2026: let go on the pill to send, drag off it to cancel

Arjun, after an hour with slide up on his phone: "drag out and release outside should actually
cancel the recording. release inside should send the message". The first addendum's rule goes:

- **Let go on the pill and it sends**, as decision 2 first had it. The pill's words say *Drag off
  to cancel*.
- **Drag off the pill, more than 36 points past the field's edges any way** (`OFF_AT`, `isOff` in
  `hold.ts`; the + on the left counts as the pill, which spreads over it), **and it turns red and
  says *Let go to cancel***; let go there and it is thrown away with decision 6's bin. Back onto the
  pill undoes it. The field's size comes from its own layout (`useHold`'s `onLayout`); before it is
  measured nowhere counts as off. The teal of the first addendum is gone.
- The haptics: a tick going off the pill and coming back, a warning when thrown away.

The same night his phone showed the pill still recording with the keys up and no finger on the
glass: the field had taken the hold's finger. Two changes keep the keys down under a hold:

- **The words take no taps while the pill is up** (`editable` is off then), so neither the system's
  own long press on the words nor its tap opens the keys, and the field's own press ignores the
  letting go of a finger that became a hold (`took` in `Composer.tsx`). The next tap is a tap.
- **If the keys come up while it records anyway, the note is thrown away** rather than recording on
  under a finger the hold can no longer hear (`keyboardWillShow` in `useHoldInField`; the third
  addendum puts the field's own focus in its place).

## Third addendum, 12 December 2026: the keys and a hold never share the field

The next morning his phone brought up the keys and the pill together, and letting go sent four
seconds of a still room, for which whisper wrote a count to ten. The keys had come up as the hold
started, before the listener for them was there, or were up already, and a hold could start under
them. The field's own focus now decides, at every step (`focused`, `blurred` in `useHoldInField`):

- **No hold starts while the field has the keys** (`typing` in `canHold`): a press on the words
  then is theirs, for the caret or a selection. Put the keys away, then hold.
- **A hold whose keys came up as the finger rested records nothing**, and **one recording when the
  field takes the keys is thrown away**, whichever came first. The `keyboardWillShow` listener is
  gone.
- **A hold the system takes from the finger is thrown away**, not sent (`success` in `useHold`'s
  `onFinalize`): only a finger let go on the pill sends.
- **The hold waits 0.405 s**, a tenth less than 0.45 s, on Arjun's word the same morning, and
  0.375 s, 0.35 s and back to 0.3 s later that morning, on his word again. Each keeps the start
  clear of the half second after which iOS gives the words a press of their own.

The server's ear for a voice goes from 45 dB under full scale to 40 (`SPEAKING` in
`server/src/domain/sound.ts`, ADR 0054): that note cleared 45 by one window of a quarter second's
thirteen, and cleared 40 in five; every note of his before it cleared 40 in seventy or more.

