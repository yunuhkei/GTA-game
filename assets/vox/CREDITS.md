# Story voice credits

Every spoken story line (182 lines, plus 7 repeated lines that reuse a clip) was generated with **Runway text to speech** in batch 139, on the game owner's Runway account.
The player character (YOU) is not voiced, and neither are the narration lines.

**Licence.** Runway's Terms of Use (runwayml.com/terms-of-use, checked December 2026): *"The Company does not claim ownership of any of your Inputs or Outputs … the Company does not restrict your commercial use of your Outputs."*
The clips are outputs, so they can ship in a commercial game. The game ships the finished audio files; it does not call Runway, so no "Powered by Runway" notice is needed for the game itself.
The voices are Runway preset voices, plus one voice designed on Runway for this game (Margo). No real person's voice was cloned.

| Character | Runway voice | Delivery |
|---|---|---|
| DJ Static | Jack (preset) | fast, bright, through a radio filter in game |
| Margo | "Racer - Margo" (designed for this game: husky, dry, deadpan, warm, early 60s) | slow, dry |
| Jules | Katie (preset) | natural |
| Deacon | Brodie (preset) | easy, a little slow |
| Ray | Frank (preset) | fast, loud |
| The House | Bernard (preset) | slow, polished |
| Saint | Malachi (preset) | slow, flat |
| Crane | Clint (preset) | slow, flat |
| Valley Kings | Tom (preset) | quick |
| Ridge Runners | Martin (preset) | calm |
| Disciples | Elias (preset) | very slow, flat |
| Fennec Boys | Pip (preset) | fast, wild |

**How they were made** (tools/vo_batches.py, tools/vo_split.py): each character's lines were joined into a few long requests (21 requests for 182 lines, 71 credits, against 182 requests and at least 182 credits one line at a time),
so a character keeps one consistent voice and the account's daily limit is respected. Each take was cut into one clip per line by its own transcript (faster-whisper, MIT licence, run locally), trimmed,
loudness-levelled to -18 LUFS and saved as mono 64 kbit/s mp3. Every clip was transcribed again and compared with its subtitle; all 182 match (lowest 0.88 of 1).

Re-recording one line costs about 1 credit; never re-submit a line Runway refused.
