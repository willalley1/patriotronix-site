---
title: Engineering in 60 Seconds — APIs in plain English
description: How two programs talk to each other without ever seeing each other's insides. Think waiter, menu, kitchen.
date: 2026-12-29
author: Will Alley
tags: engineering-in-60-seconds, lessons
---
How do two programs talk to each other without ever seeing each other's insides?

Through an API — think of it like a waiter with a menu. Your app places a clear request: "give me this machine's status," or "save this reading." The API checks the request follows the rules, carries it to the other system, and brings back the answer. You never walk into their kitchen, and they never walk into yours. You just agree on the menu ahead of time.

On the floor, that is how a dashboard can pull counts from a PLC, or a work-order app can check parts inventory, without either system being rebuilt for the other. When the menu changes without warning, that is when integrations break.

## The three parts

- **Ask** — send a clear request
- **Rules** — follow the menu
- **Answer** — get data back

This is one entry from Engineering in 60 Seconds, the daily lesson series rotating electrical, mechanical and software topics.

What is a system at your plant you wish could talk to another system, but does not?
