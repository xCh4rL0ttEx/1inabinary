<div align="center">

# One in a Binary

**A daily coding trivia game where the rarest answer wins.**

[Play it at xcharlottex.info/1inabinary](https://xcharlottex.info/1inabinary) · [xCh4rL0ttEx's website](https://xcharlottex.info)

</div>

---

### How it works

Every day there are 7 new coding prompts, the same for everyone. You get 25 seconds for each one.

Name a programming language. Everyone says Python. Say Befunge instead. Any valid answer scores, but the more obscure it is, the more points it's worth. Each prompt also hides one answer, picked fresh every day, worth the full 100. That one is the **One in a Binary**.

| Tier | Points |
|---|---|
| Hello World | 10 |
| Works on My Machine | 30 |
| Undocumented | 60 |
| Legacy Code | 85 |
| **One in a Binary** | **100** |

There's also an unlimited mode for practice, a stats page with streaks, and a result you can copy straight into Discord.

### What's inside

| Language | Job |
|---|---|
| HTML | The page (`index.html`) |
| CSS | The look, same theme as the main site (`css/style.css`) |
| TypeScript | The game itself (`ts/game.ts`) |
| JavaScript | Settings (`js/settings.js`) and the compiled game (`js/game.js`) |
| Rust | Checks every prompt and answer for mistakes (`tools/checker`) |
| Ruby | Shows any day's prompts and hidden answers (`tools/today.rb`) |

The prompts and answers live in `data/prompts.txt`, one answer per line, most common first.

### Editing

- **Prompts:** edit `data/prompts.txt`. The Rust checker runs on every push and flags clashes or mistakes.
- **Game text and tiers:** edit `js/settings.js`.
- **Game code:** edit `ts/game.ts`, then run `tsc` to rebuild `js/game.js`.
- After changing a CSS, JS or prompts file, bump its `?v=` number so browsers load the new one.

```
cargo run --manifest-path tools/checker/Cargo.toml   # check the prompts
ruby tools/today.rb                                  # today's dive
ruby tools/today.rb --week                           # the next 7 days
```

### Licence

All Rights Reserved. See [LICENSE](LICENSE).

<div align="center">

Made by **[xCh4rL0ttEx](https://xcharlottex.info)**

</div>
