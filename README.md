# MLS chapter 2, part 1: pages 19 and 20

![A mug before and after a move, joined by one screw line](media/stills/hero.webp)

**[Open the course](https://stardustmodulator.github.io/mls-chapter-2/part-01/)**

An interactive 3D course on just two pages, 19 and 20, where chapter 2 of *A Mathematical Introduction to Robotic Manipulation* (MLS) begins. It is written so that a high school student can master them, and it is built around one question: how do you say exactly how something moved?

- **17 lessons** on rigid motion, trajectories, screws, twists, wrenches and why the book works this way.
- **An optional warm-up** on the school maths the lessons use.
- **In every lesson:** guess first, move the thing yourself, see why it works, then answer from memory.
- **Also inside:** two short films made in Blender, spoken narration, both pages retold in plain words, a table of every symbol, and spaced review.

Your progress is saved only in your own browser.

## Run it on your computer

Download this branch and open `docs/index.html`. It works offline.

To rebuild it from source:

```bash
npm install
npm run build
```

| Folder | What it holds |
| --- | --- |
| `docs/` | the finished part |
| `src/` | lessons and the engine that runs them |
| `media/` | films, narration and pictures |
| `film/` | Blender scripts for the films |
| `tools/` | scripts for testing and narration |

## About the book

This is an unofficial study companion to *A Mathematical Introduction to Robotic Manipulation* by Richard M. Murray, Zexiang Li and S. Shankar Sastry. It is not made or endorsed by the authors or publisher, and it does not contain the book. The explanations are written in new words, so read it alongside the original.

The course was built with Claude Code. The narration is a synthetic voice. Licences for the libraries and font are in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
