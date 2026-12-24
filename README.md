# Unshell

**Practise the room before the real one.** A VR confidence trainer for shy speakers.

![Unshell](docs/cover.webp)

[Try it in your browser](https://unshell-vr.vercel.app/prototype/) · [Website](https://unshell-vr.vercel.app) · [Case study](https://www.tanisqpandey.studio/case-study/unshell/) · [Film](https://www.tanisqpandey.studio/case-study/unshell/#film)

## What it does
- Puts you in a boardroom, classroom, meeting room or stage
- Fills it with people who listen, react and raise their hands
- Asks follow-up questions, spoken from that person's seat
- Offers four levels, from calm to hot seat
- Gives you a short report at the end

## Run it
```bash
python3 -m http.server 5190 --bind 127.0.0.1 --directory website
```
Open http://127.0.0.1:5190 for the website, or http://127.0.0.1:5190/prototype/ for the trainer. three.js loads from a CDN, so you need the internet.

## What's inside
| Folder | What it holds |
|---|---|
| `website/` | The website |
| `website/prototype/` | The trainer, in three.js and WebXR |
| `blender/` | Python scripts that model the rooms and bake the light |
| `voices/` | Scripts that record the audience's lines |
| `film/` | The product film's edit and sound |

## Good to know
This is a prototype. Follow-up questions are scripted, not AI. VR was tested with an emulator, not yet on a real headset. Some features on the website, like the coach dashboard, are plans and aren't built.

## Credits
The people are from the [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox) (MIT). Website photos are from Unsplash. Voices use Kokoro (Apache 2.0). Meta Quest, Apple Vision Pro, Pico and SteamVR are trademarks of their owners, and Unshell isn't affiliated with them.
