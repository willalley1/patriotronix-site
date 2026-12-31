---
title: Meridian build log — a safety day, not a features day
description: The crew closed four gaps around kill, stop, expiry and lost state. Audit your failure paths before your happy paths.
date: 2026-12-28
author: Will Alley
tags: meridian, build-log
---
Build log, Dec 28: today was a safety day, not a features day.

On Meridian, the crew closed four gaps around kill, stop, expiry, and lost state — the unglamorous paths that decide whether a system fails safe or fails loud. A complete venue snapshot now has to list filled orders too. Each kill generation gets its own immediate cancel sweep. An entry checks paper mode right before it's sent, and an entry is refused if its approval aged out while the journal was writing — while reducing orders are left alone, so a slow store can never block an exit.

Then the gate itself fought back: the local proof test kept timing out on disk flushes, so its throwaway Postgres now lives in memory, and Git Bash stopped rewriting the data path. Test and limits unchanged — we fixed the harness, not the bar.

On the Patriotronix site side, placeholder cards came off the homepage and Software page, small text got readable on store/admin/form pages, and split bullets on phones got fixed. If it isn't real, it doesn't ship; if it ships, you can read it.

> Lesson: audit your failure paths before your happy paths. The kill switch you never tested is just a decoration.

Meridian is pre-launch and paper-first. No performance claims — this log is engineering process only.

What's the failure path in your system you've never actually exercised?
