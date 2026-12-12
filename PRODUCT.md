# The first useful conversation

**Product bet.** A Macedonian speaker who can repeat a small set of personal sounds can use them to communicate a new request to someone who has never met them. Success means the listener understands the request and the speaker stays in control of it.

## What to prove first

Work with five willing speaker and helper pairs through a local speech therapist. Ask each speaker to choose one daily exchange they want to handle independently. Start at home. The speaker chooses the vocabulary and approves every phrase. A helper can assist with setup. Keep their usual communication method available throughout. This follows the emphasis on multiple communication modes and partner involvement in [ASHA’s AAC guidance](https://www.asha.org/practice-portal/professional-issues/augmentative-and-alternative-communication/).

Start with six recordings for two words. Add a second object and a negation. Let the speaker build a new combination in front of an unfamiliar listener. Ask the listener to repeat what they understood. Give the speaker an easy way to disagree. Repeat on a different day with a different listener.

[Voiceitt already offers personal voice shortcuts](https://help.voiceitt.com/shortcut-phrases). Test whether quick Macedonian setup, reusable words and immediate offline playback of common requests offer a meaningful advantage. An individual shortcut remains useful for urgent messages.

## Experiment and decision

Compare the speaker’s usual method, a tap-only board and learned-word speech on similar requests. Vary the order. Record outcomes only with permission. There is no need to collect identifiable recordings centrally.

- Count messages correctly understood without the helper interpreting. Measure time from starting the request until the listener understands it.
- Count unwanted spoken messages, corrections, abandonment and switches to touch. Track lost negation and quantity separately. Stop a trial and investigate any unconfirmed consequential output.
- Ask which method the speaker chose unprompted a week later. Ask helpers which setup work they repeated.
- If tapping wins, make the board the default and offer speech for harder-to-reach words. If people repeatedly build the same sentence, offer to save that exact confirmed sentence as a shortcut. If the new combinations are the value, expand the grammar around actual failures.

## Technical priorities

1. Keep a stable identity per meaning. Reuse one set of recordings across contexts. Distinguish names and objects during enrollment where morphology needs it. Keep a literal editable version visible.
2. Separate the acoustic match, sentence realization and voice output. Benchmark Moonshine embeddings against a simple acoustic baseline on new-day speech. Include unseen words and background noise. Recalibrate per speaker. Leave automatic yes/no off in early field trials.
3. Pre-render approved frequent requests. Warm the voice worker separately from recognition. Evaluate on-device encoding before adding a larger hosted model. The 2 GB team stack described in the infrastructure slides is too small for the local full-model setup.
4. Keep gateway requests optional. Validate key access, output pronunciation, data handling and commercial rights before deployment. A helper-approved library of Macedonian expressions and a repeatable evaluation protocol are useful contributions to VEZILKA. Keep personal speech private.
