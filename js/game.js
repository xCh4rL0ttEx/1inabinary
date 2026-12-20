"use strict";
// One in a Binary game logic, compiled to js/game.js with tsc
(function () {
    const S = SITE, T = S.tiers, L = S.labels;
    const $ = (id) => document.getElementById(id);
    function el(tag, cls, txt) {
        const e = document.createElement(tag);
        if (cls)
            e.className = cls;
        if (txt != null)
            e.textContent = String(txt);
        return e;
    }
    function load() { try {
        return JSON.parse(localStorage.getItem("oiab:v1") || "{}") || {};
    }
    catch (e) {
        return {};
    } }
    function save(d) { try {
        localStorage.setItem("oiab:v1", JSON.stringify(d));
    }
    catch (e) { } }
    // Toast
    let toastT = 0;
    function toast(m) {
        const t = $("toast");
        t.textContent = m;
        t.classList.add("show");
        clearTimeout(toastT);
        toastT = window.setTimeout(() => t.classList.remove("show"), 2400);
    }
    // Seeded random, same as tools/today.rb
    function rng(seed) {
        return function () {
            seed |= 0;
            seed = seed + 0x6D2B79F5 | 0;
            let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }
    function shuffled(arr, r) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(r() * (i + 1));
            const t = a[i];
            a[i] = a[j];
            a[j] = t;
        }
        return a;
    }
    // Stars
    (function () {
        const svg = document.getElementById("sky"), ns = "http://www.w3.org/2000/svg", r = rng(4242);
        if (!svg)
            return;
        for (let i = 0; i < 56; i++) {
            const c = document.createElementNS(ns, "circle");
            c.setAttribute("class", "star");
            c.setAttribute("cx", String(Math.round(r() * 1600)));
            c.setAttribute("cy", String(Math.round(r() * 900)));
            c.setAttribute("r", String([1.4, 1.8, 2.2, 2.6][Math.floor(r() * 4)]));
            c.style.animationDelay = (r() * 3.6).toFixed(1) + "s";
            svg.appendChild(c);
        }
    })();
    // Answer matching, same rules as the Rust checker
    function norm(s, p) {
        s = s.toLowerCase().trim().replace(/^the\s+/, "").replace(/[\s.\-_'’!\/():,<>]/g, "");
        if (p) {
            for (const x of p.prefix)
                if (s.startsWith(x) && s.length > x.length) {
                    s = s.slice(x.length);
                    break;
                }
            for (const x of p.suffix)
                if (s.endsWith(x) && s.length > x.length) {
                    s = s.slice(0, -x.length);
                    break;
                }
        }
        return s;
    }
    function parseFile(txt) {
        const out = [];
        let cur = null;
        for (const raw of txt.split(/\r?\n/)) {
            const line = raw.trim();
            if (!line || line.startsWith("#"))
                continue;
            if (line.startsWith("==")) {
                const f = line.slice(2).split("|").map(x => x.trim());
                cur = { id: f[0], cat: f[1], q: f[2], prefix: [], suffix: [], list: [], map: {} };
                const rule = f[3] || "";
                const m = rule.match(/^(prefix|suffix)\s+(.+)$/);
                if (m)
                    cur[m[1]] = m[2].split(",").map(x => norm(x));
                out.push(cur);
                continue;
            }
            if (!cur)
                continue;
            const parts = line.split("|"), name = parts[0].trim(), idx = cur.list.length;
            const keys = [name].concat(parts[1] ? parts[1].split(",") : []);
            for (const k of keys) {
                const n = norm(k, cur);
                if (n && !(n in cur.map))
                    cur.map[n] = idx;
            }
            cur.list.push(name);
        }
        return out;
    }
    // edit distance, swapped letters count as one
    function lev(a, b) {
        if (Math.abs(a.length - b.length) > 2)
            return 9;
        let pp = null, prev = [];
        for (let j = 0; j <= b.length; j++)
            prev[j] = j;
        for (let i = 1; i <= a.length; i++) {
            const cur = [i];
            for (let j = 1; j <= b.length; j++) {
                cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
                if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
                    cur[j] = Math.min(cur[j], pp[j - 2] + 1);
            }
            pp = prev;
            prev = cur;
        }
        return prev[b.length];
    }
    function match(p, input) {
        const n = norm(input, p);
        if (!n)
            return -1;
        if (n in p.map)
            return p.map[n];
        if (n.length < 5)
            return -1;
        const lim = n.length >= 9 ? 2 : 1;
        let best = -1, bd = 9, tie = false;
        for (const k of Object.keys(p.map)) {
            if (k.length < 4)
                continue;
            const d = lev(n, k);
            if (d > lim)
                continue;
            if (d < bd) {
                bd = d;
                best = p.map[k];
                tie = false;
            }
            else if (d === bd && p.map[k] !== best)
                tie = true;
        }
        return tie ? -1 : best;
    }
    // tiers scale with how many answers a prompt has
    function tierOf(idx, gem, n) {
        if (idx === gem)
            return 4;
        const hw = Math.max(3, Math.round(n * .06)), jr = Math.max(hw + 2, Math.round(n * .16)), sr = Math.max(jr + 3, Math.round(n * .4));
        if (idx < hw)
            return 0;
        if (idx < jr)
            return 1;
        if (idx < sr)
            return 2;
        return 3;
    }
    function pickGem(p, r) {
        const n = p.list.length;
        let from = Math.max(8, Math.floor(n * 0.5));
        if (from >= n)
            from = Math.max(3, n - 4);
        return from + Math.floor(r() * (n - from));
    }
    // Days
    const lp = S.launch.split("-").map(Number);
    function dayNum(d) {
        d = d || new Date();
        const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()), b = Date.UTC(lp[0], lp[1] - 1, lp[2]);
        return Math.floor((a - b) / 864e5) + 1;
    }
    let PROMPTS = [];
    function buildRound(seed) {
        const r = rng(seed);
        return shuffled(PROMPTS, r).slice(0, S.rounds).map(p => ({ p, gem: pickGem(p, r) }));
    }
    const daySeed = (n) => n * 7919 + 13;
    // Pages
    const pages = Array.from(document.querySelectorAll("main > .page"));
    const navEl = $("nav"), ind = $("navInd");
    let current = "", game = null, raf = 0, flashT = 0;
    function moveInd() {
        const a = navEl.querySelector("a[aria-current]");
        if (!a) {
            ind.classList.remove("on");
            return;
        }
        ind.style.width = a.offsetWidth + "px";
        ind.style.transform = "translateX(" + a.offsetLeft + "px)";
        ind.classList.add("on");
    }
    function show(id) {
        if (game && game.active && id !== "play")
            stopGame();
        current = id;
        pages.forEach(pg => pg.classList.toggle("on", pg.id === id));
        navEl.querySelectorAll("a").forEach(a => {
            if (a.getAttribute("href") === "#" + id)
                a.setAttribute("aria-current", "true");
            else
                a.removeAttribute("aria-current");
        });
        moveInd();
        const names = { play: "Play", results: "Results", stats: "Stats", how: "How to play" };
        document.title = names[id] ? names[id] + " · " + S.name : S.name;
        if (id === "stats")
            renderStats();
        if (id === "home")
            renderHome();
        window.scrollTo(0, 0);
    }
    function route() {
        const h = location.hash.slice(1);
        if ((h === "play" || h === "results") && (!game || (!game.active && !game.done))) {
            location.replace("#home");
            return;
        }
        const pg = h && document.getElementById(h);
        show(pg && pg.classList.contains("page") ? h : "home");
    }
    function go(id) { if (location.hash === "#" + id)
        show(id);
    else
        location.hash = "#" + id; }
    // Game
    function startDaily() {
        if (!PROMPTS.length)
            return;
        const d = load(), n = dayNum();
        if (d.days && d.days[n]) {
            openSaved(n);
            return;
        }
        startGame("daily", n, daySeed(n));
    }
    function startUnlimited() { if (PROMPTS.length)
        startGame("unlimited", 0, Math.floor(Math.random() * 1e9)); }
    function startGame(mode, day, seed) {
        game = { mode, day, round: buildRound(seed), i: 0, picks: [], score: 0, active: true, done: false, locked: false, t0: 0 };
        go("play");
        nextPrompt();
    }
    function stopGame() { if (game)
        game.active = false; cancelAnimationFrame(raf); clearTimeout(flashT); }
    function dotsUI(g) {
        const box = $("dots");
        box.textContent = "";
        for (let i = 0; i < S.rounds; i++)
            box.appendChild(el("span", "dot" + (i < g.i ? " done" : i === g.i ? " now" : "")));
        $("scoreNow").textContent = String(g.score);
    }
    function nextPrompt() {
        const g = game;
        if (g.i >= S.rounds) {
            finish();
            return;
        }
        const cur = g.round[g.i];
        $("pCat").textContent = cur.p.cat;
        $("pQ").textContent = cur.p.q;
        $("pNum").textContent = "Prompt " + (g.i + 1) + " of " + S.rounds;
        const fb = $("feedback");
        fb.textContent = "";
        fb.className = "feedback";
        $("flash").className = "flash";
        const inp = $("ansIn");
        inp.value = "";
        inp.disabled = false;
        dotsUI(g);
        g.locked = false;
        g.t0 = performance.now();
        setTimeout(() => inp.focus(), 60);
        tick();
    }
    function tick() {
        cancelAnimationFrame(raf);
        const g = game;
        if (!g || !g.active || g.locked)
            return;
        const left = Math.max(0, S.seconds - (performance.now() - g.t0) / 1000);
        $("timerBar").style.transform = "scaleX(" + (left / S.seconds) + ")";
        $("timeLeft").textContent = left.toFixed(1) + "s";
        $("timer").classList.toggle("low", left < 6);
        if (left <= 0) {
            resolve(-1, "");
            return;
        }
        raf = requestAnimationFrame(tick);
    }
    function resolve(idx, typed) {
        const g = game;
        if (g.locked)
            return;
        g.locked = true;
        cancelAnimationFrame(raf);
        const cur = g.round[g.i], t = idx < 0 ? -1 : tierOf(idx, cur.gem, cur.p.list.length), pts = t < 0 ? 0 : T[t].pts;
        g.picks.push({ id: cur.p.id, ans: idx, gem: cur.gem, tier: t, pts });
        g.score += pts;
        $("ansIn").disabled = true;
        const tc = t < 0 ? "tx" : "t" + t;
        $("fTier").textContent = t < 0 ? (typed === "pass" ? "Passed" : "Time's up") : T[t].name;
        $("fTier").className = "flash-tier " + tc;
        $("fPts").textContent = "+" + pts;
        $("fPts").className = "flash-pts " + tc;
        $("fAns").textContent = idx < 0 ? "" : cur.p.list[idx];
        $("flash").className = "flash show" + (t === 4 ? " gem" : "");
        $("scoreNow").textContent = String(g.score);
        flashT = window.setTimeout(() => { g.i++; nextPrompt(); }, t === 4 ? 1900 : 1300);
    }
    $("ansForm").addEventListener("submit", e => {
        e.preventDefault();
        const g = game;
        if (!g || g.locked)
            return;
        const inp = $("ansIn"), v = inp.value;
        if (!v.trim())
            return;
        const idx = match(g.round[g.i].p, v);
        if (idx < 0) {
            inp.classList.remove("shake");
            void inp.offsetWidth;
            inp.classList.add("shake");
            const fb = $("feedback");
            fb.textContent = L.wrong;
            fb.className = "feedback bad";
            inp.select();
            return;
        }
        resolve(idx, v);
    });
    $("btnPass").addEventListener("click", () => { if (game && !game.locked)
        resolve(-1, "pass"); });
    function finish() {
        const g = game;
        g.active = false;
        g.done = true;
        if (g.mode === "daily") {
            const d = load();
            d.days = d.days || {};
            d.days[g.day] = { score: g.score, picks: g.picks };
            save(d);
        }
        renderResults(g);
        go("results");
    }
    function openSaved(n) {
        const rec = load().days[n];
        game = { mode: "daily", day: n, round: buildRound(daySeed(n)), i: S.rounds, picks: rec.picks, score: rec.score, active: false, done: true, locked: true, t0: 0 };
        renderResults(game);
        go("results");
    }
    const findPrompt = (id) => PROMPTS.filter(p => p.id === id)[0];
    const gridOf = (picks) => picks.map(x => x.tier < 0 ? S.missSq : T[x.tier].sq).join("");
    // 1 for a rare answer, 0 for common or missed
    const bitsOf = (picks) => picks.map(x => x.tier >= 2 ? "1" : "0").join("");
    function renderResults(g) {
        $("resLabel").textContent = g.mode === "daily" ? S.name + " #" + g.day : "Unlimited dive";
        const sc = $("resScore");
        sc.textContent = String(g.score);
        sc.appendChild(el("small", null, " / " + S.rounds * 100));
        $("resGrid").textContent = gridOf(g.picks);
        $("resBits").textContent = bitsOf(g.picks);
        $("btnAgain").textContent = g.mode === "daily" ? "Play unlimited" : "Play again";
        const list = $("resList");
        list.textContent = "";
        for (const x of g.picks) {
            const p = findPrompt(x.id);
            if (!p)
                continue;
            const names = p.list, t = x.tier;
            const card = el("div", "card res-item" + (t >= 0 ? " tb" + t : ""));
            card.appendChild(el("div", "res-q", p.q));
            card.appendChild(el("div", "res-pts " + (t < 0 ? "tx" : "t" + t), "+" + x.pts));
            const you = el("div", "res-you");
            if (x.ans < 0)
                you.textContent = "No answer";
            else {
                you.appendChild(document.createTextNode("You said "));
                you.appendChild(el("b", null, names[x.ans]));
                you.appendChild(document.createTextNode(" · "));
                you.appendChild(el("span", "t" + t, T[t].name));
            }
            card.appendChild(you);
            card.appendChild(el("div"));
            const more = el("div", "res-more");
            const a = el("div");
            a.appendChild(el("span", "label-caps", "Most common"));
            a.appendChild(el("b", null, names.slice(0, 3).join(", ")));
            more.appendChild(a);
            const b = el("div", "gem");
            b.appendChild(el("span", "label-caps", T[4].name));
            b.appendChild(el("b", null, names[x.gem]));
            more.appendChild(b);
            more.appendChild(el("div", null, names.length + " valid answers"));
            card.appendChild(more);
            list.appendChild(card);
        }
    }
    $("btnShare").addEventListener("click", () => {
        const g = game;
        if (!g)
            return;
        const txt = (g.mode === "daily" ? S.name + " #" + g.day : S.name + " Unlimited") + "  " + g.score + "/" + S.rounds * 100 + "\n" + gridOf(g.picks) + "\n" + bitsOf(g.picks);
        const ok = () => toast(L.copied), fail = () => toast(L.copyFail);
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(ok, fail);
            return;
        }
        try {
            const t = el("textarea");
            t.value = txt;
            t.style.position = "fixed";
            t.style.opacity = "0";
            document.body.appendChild(t);
            t.select();
            document.execCommand("copy") ? ok() : fail();
            document.body.removeChild(t);
        }
        catch (e) {
            fail();
        }
    });
    $("btnAgain").addEventListener("click", startUnlimited);
    $("btnDaily").addEventListener("click", startDaily);
    $("btnUnl").addEventListener("click", startUnlimited);
    $("navPlay").addEventListener("click", e => { e.preventDefault(); startDaily(); });
    // Stats
    function calc() {
        const days = load().days || {};
        const keys = Object.keys(days).map(Number).sort((a, b) => a - b);
        const s = { played: keys.length, best: 0, total: 0, avg: 0, streak: 0, maxStreak: 0, tiers: [0, 0, 0, 0, 0], miss: 0 };
        let run = 0, prev = null;
        for (const k of keys) {
            const r = days[k];
            s.total += r.score;
            if (r.score > s.best)
                s.best = r.score;
            for (const x of r.picks || []) {
                if (x.tier < 0)
                    s.miss++;
                else
                    s.tiers[x.tier]++;
            }
            run = prev !== null && k === prev + 1 ? run + 1 : 1;
            prev = k;
            if (run > s.maxStreak)
                s.maxStreak = run;
        }
        const today = dayNum();
        if (prev !== null && (prev === today || prev === today - 1))
            s.streak = run;
        s.avg = s.played ? Math.round(s.total / s.played) : 0;
        return s;
    }
    function renderStats() {
        const s = calc(), strip = $("statStrip");
        strip.textContent = "";
        [["Played", s.played], ["Average", s.avg], ["Best", s.best], ["Streak", s.streak], ["Best streak", s.maxStreak]].forEach(x => {
            const b = el("div", "stat");
            b.appendChild(el("small", null, x[0]));
            b.appendChild(el("b", null, x[1]));
            strip.appendChild(b);
        });
        const bars = $("bars");
        bars.textContent = "";
        if (!s.played) {
            bars.appendChild(el("p", "empty", "Play a daily dive to start your stats."));
            return;
        }
        const cols = ["var(--ink-dim)", "var(--accent-3)", "var(--accent)", "var(--accent-2)", "var(--gold)"];
        const rows = T.map((t, i) => [t.name, s.tiers[i], "t" + i, cols[i]]).reverse();
        rows.push(["Missed", s.miss, "tx", "#4a3866"]);
        const max = Math.max(1, ...rows.map(r => r[1]));
        for (const r of rows) {
            const row = el("div", "bar");
            row.appendChild(el("span", r[2], r[0]));
            const tr = el("div", "bar-track"), fill = el("i");
            fill.style.width = (r[1] / max * 100) + "%";
            fill.style.background = r[3];
            tr.appendChild(fill);
            row.appendChild(tr);
            row.appendChild(el("span", null, r[1]));
            bars.appendChild(row);
        }
    }
    // Home
    function renderHome() {
        const n = dayNum(), d = load(), rec = d.days && d.days[n], s = calc();
        $("mDay").textContent = "#" + n;
        $("mDaySub").textContent = rec ? "Scored " + rec.score + " / " + S.rounds * 100 : "Not played yet";
        $("btnDaily").textContent = rec ? "See today's results" : "Play today's dive";
        $("navPlay").textContent = rec ? "Today's results" : "Play today";
        $("mStreak").textContent = s.streak + (s.streak === 1 ? " day" : " days");
        $("mBest").textContent = s.best ? "Best score: " + s.best : "Best score: none yet";
    }
    function clock() {
        const now = new Date(), mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), ms = +mid - +now;
        const h = Math.floor(ms / 36e5), m = Math.floor(ms % 36e5 / 6e4), sec = Math.floor(ms % 6e4 / 1e3);
        $("mNext").textContent = ("0" + h).slice(-2) + ":" + ("0" + m).slice(-2) + ":" + ("0" + sec).slice(-2);
        if (ms < 1000 && current === "home")
            setTimeout(renderHome, 1200);
    }
    // Text from settings
    const tag = $("tag");
    S.tagline.forEach((t, i) => tag.appendChild(el("span", i === S.tagline.length - 1 ? "hl" : null, t)));
    $("lead").textContent = S.lead;
    const by = $("byLink");
    by.href = S.byUrl;
    by.textContent = "Made by ";
    by.appendChild(el("b", null, S.by));
    $("footTag").textContent = "© " + new Date().getFullYear() + " " + S.name;
    const tt = $("tierTable");
    T.forEach((t, i) => {
        const r = el("div", "tier-row");
        r.appendChild(el("b", "t" + i, t.sq + "  " + t.name));
        r.appendChild(el("span", "mono", t.pts + " pts"));
        tt.appendChild(r);
    });
    const mr = el("div", "tier-row");
    mr.appendChild(el("b", "tx", S.missSq + "  No answer"));
    mr.appendChild(el("span", "mono", "0 pts"));
    tt.appendChild(mr);
    // Rotating example on the badge
    let ex = [], ei = 0;
    function showEx() {
        if (!ex.length)
            return;
        const bl = $("badgeLine"), e = ex[ei++ % ex.length];
        bl.textContent = e[0] + ": ";
        bl.appendChild(el("b", null, e[1]));
    }
    // Load prompts
    fetch("data/prompts.txt?v=1").then(r => { if (!r.ok)
        throw new Error(String(r.status)); return r.text(); }).then(txt => {
        PROMPTS = parseFile(txt);
        ex = shuffled(PROMPTS.map(p => [p.q, p.list[p.list.length - 1]]), rng(Date.now() % 1e6));
        showEx();
        setInterval(showEx, 4000);
        document.querySelectorAll(".loading").forEach(x => x.classList.remove("loading"));
    }).catch(() => toast("Couldn’t load the prompts, refresh to try again"));
    window.addEventListener("hashchange", route);
    window.addEventListener("resize", moveInd);
    if (document.fonts && document.fonts.ready)
        document.fonts.ready.then(moveInd);
    clock();
    setInterval(clock, 1000);
    route();
    // Protection
    const PR = S.protect;
    const inField = (t) => !!(t && t.closest && t.closest("input,textarea,select,[contenteditable]"));
    if (PR.frameBust && window.top !== window.self) {
        try {
            window.top.location.href = window.location.href;
        }
        catch (e) { }
    }
    const hosts = PR.allowedHosts.map(x => x.toLowerCase().replace(/^www\./, ""));
    const host = location.hostname.toLowerCase().replace(/^www\./, "");
    if (hosts.length && location.protocol.indexOf("http") === 0 && host !== "localhost" && hosts.indexOf(host) < 0) {
        const lock = el("div", "copy-lock"), lw = el("div");
        lw.appendChild(el("h2", null, "Not the original"));
        lw.appendChild(el("p", null, "This is a copy of " + S.name + ". Please play the real one."));
        const la = el("a", "btn btn-primary", "Go to the real game");
        la.href = "https://" + hosts[0] + "/1inabinary/";
        lw.appendChild(la);
        lock.appendChild(lw);
        document.body.appendChild(lock);
    }
    if (PR.blockShortcuts) {
        document.addEventListener("contextmenu", e => { if (!inField(e.target))
            e.preventDefault(); });
        document.addEventListener("dragstart", e => { if (e.target.tagName === "IMG")
            e.preventDefault(); });
        document.addEventListener("keydown", e => {
            const k = (e.key || "").toLowerCase(), mod = e.ctrlKey || e.metaKey;
            const bad = k === "f12" || (mod && (k === "u" || k === "s" || k === "p")) || (mod && (e.shiftKey || e.altKey) && (k === "i" || k === "j" || k === "c"));
            if (bad) {
                e.preventDefault();
                toast(L.blocked);
            }
        });
    }
    if (PR.copyCredit) {
        document.addEventListener("copy", e => {
            if (inField(e.target))
                return;
            const t = String(window.getSelection() || "");
            if (t.length < 40 || !e.clipboardData)
                return;
            e.clipboardData.setData("text/plain", t + "\n\nCopied from " + S.name + " by " + S.by + (location.protocol.indexOf("http") === 0 ? " (" + location.href.split("#")[0] + ")" : ""));
            e.preventDefault();
        });
    }
})();
