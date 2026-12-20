/* Game settings, edit text here */
window.SITE = {
  name: "One in a Binary",
  tagline: ["7 coding prompts", "25 seconds each", "Rarest answer wins"],
  lead: "Name a programming language. Everyone says Python. Say Befunge instead. Every valid answer scores, but the more obscure it is, the more points you get. Find the hidden One in a Binary answer for the full 100.",

  by: "xCh4rL0ttEx",
  byUrl: "https://xcharlottex.info",

  /* day #1 */
  launch: "2026-12-20",
  rounds: 7,
  seconds: 25,

  /* lowest to highest */
  tiers: [
    { name: "Hello World",         pts: 10,  sq: "⬜" },
    { name: "Works on My Machine", pts: 30,  sq: "🟦" },
    { name: "Undocumented",        pts: 60,  sq: "🟪" },
    { name: "Legacy Code",         pts: 85,  sq: "🟥" },
    { name: "One in a Binary",     pts: 100, sq: "🟨" }
  ],
  missSq: "⬛",

  /* same protection as the main site, add any new domain to allowedHosts */
  protect: {
    blockShortcuts: true,
    copyCredit: true,
    frameBust: true,
    allowedHosts: ["xcharlottex.info", "xch4rl0ttex.github.io"]
  },

  labels: {
    blocked: "Sorry, that’s turned off on this site",
    wrong: "Not in the codebase. Try another.",
    copied: "Result copied",
    copyFail: "Couldn’t copy, try again"
  }
};
