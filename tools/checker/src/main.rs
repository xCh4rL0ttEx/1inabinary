// Checks data/prompts.txt before it goes live.
// Run from the repo root: cargo run --manifest-path tools/checker/Cargo.toml

use std::collections::{HashMap, HashSet};
use std::{env, fs, process};

const MIN_ANSWERS: usize = 20;
const STRIP: &str = ".-_'’!/():,<>";

struct Prompt {
    id: String,
    line: usize,
    prefix: Vec<String>,
    suffix: Vec<String>,
    answers: Vec<(usize, String, Vec<String>)>,
}

// same rules as the game
fn norm(s: &str, p: Option<&Prompt>) -> String {
    let mut s = s.trim().to_lowercase();
    if let Some(rest) = s.strip_prefix("the ") {
        s = rest.to_string();
    }
    let mut s: String = s.chars().filter(|c| !c.is_whitespace() && !STRIP.contains(*c)).collect();
    if let Some(p) = p {
        for x in &p.prefix {
            if s.starts_with(x.as_str()) && s.len() > x.len() {
                s = s[x.len()..].to_string();
                break;
            }
        }
        for x in &p.suffix {
            if s.ends_with(x.as_str()) && s.len() > x.len() {
                s = s[..s.len() - x.len()].to_string();
                break;
            }
        }
    }
    s
}

fn main() {
    let path = env::args().nth(1).unwrap_or_else(|| "data/prompts.txt".into());
    let text = fs::read_to_string(&path).unwrap_or_else(|e| {
        eprintln!("Can't read {}: {}", path, e);
        process::exit(2);
    });

    let mut prompts: Vec<Prompt> = Vec::new();
    let mut errors: Vec<String> = Vec::new();
    let mut warnings: Vec<String> = Vec::new();

    for (i, raw) in text.lines().enumerate() {
        let n = i + 1;
        let line = raw.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        if let Some(head) = line.strip_prefix("==") {
            let f: Vec<&str> = head.split('|').map(|x| x.trim()).collect();
            if f.len() < 3 || f[..3].iter().any(|x| x.is_empty()) {
                errors.push(format!("line {}: a prompt needs id | category | question", n));
            }
            let mut p = Prompt { id: f[0].to_string(), line: n, prefix: vec![], suffix: vec![], answers: vec![] };
            if let Some(rule) = f.get(3) {
                let (kind, list) = rule.split_once(' ').unwrap_or((rule, ""));
                let items: Vec<String> = list.split(',').map(|x| norm(x, None)).filter(|x| !x.is_empty()).collect();
                match kind {
                    "prefix" => p.prefix = items,
                    "suffix" => p.suffix = items,
                    _ => errors.push(format!("line {}: unknown rule \"{}\", use prefix or suffix", n, rule)),
                }
            }
            prompts.push(p);
            continue;
        }
        let Some(p) = prompts.last_mut() else {
            errors.push(format!("line {}: answer before any == prompt line", n));
            continue;
        };
        let (name, aliases) = line.split_once('|').unwrap_or((line, ""));
        let aliases: Vec<String> = aliases.split(',').map(|x| x.trim().to_string()).filter(|x| !x.is_empty()).collect();
        p.answers.push((n, name.trim().to_string(), aliases));
    }

    let mut ids = HashSet::new();
    for p in &prompts {
        if !ids.insert(p.id.clone()) {
            errors.push(format!("line {}: prompt id \"{}\" is used twice", p.line, p.id));
        }
        if p.answers.len() < MIN_ANSWERS {
            warnings.push(format!("{}: only {} answers, aim for {}+", p.id, p.answers.len(), MIN_ANSWERS));
        }
        // every spelling must point to one answer
        let mut seen: HashMap<String, (usize, String)> = HashMap::new();
        for (n, name, aliases) in &p.answers {
            for key in std::iter::once(name).chain(aliases.iter()) {
                let k = norm(key, Some(p));
                if k.is_empty() {
                    errors.push(format!("line {}: \"{}\" is empty once cleaned up", n, key));
                    continue;
                }
                match seen.get(&k) {
                    Some((ln, other)) if other != name => errors.push(format!(
                        "{} line {}: \"{}\" clashes with \"{}\" on line {}", p.id, n, key, other, ln
                    )),
                    Some(_) if key != name => warnings.push(format!("{} line {}: alias \"{}\" isn't needed", p.id, n, key)),
                    Some(_) => {}
                    None => {
                        seen.insert(k, (*n, name.clone()));
                    }
                }
            }
        }
    }

    let total: usize = prompts.iter().map(|p| p.answers.len()).sum();
    println!("{} prompts, {} answers", prompts.len(), total);
    for p in &prompts {
        println!("  {:<9} {:>4}", p.id, p.answers.len());
    }
    for w in &warnings {
        println!("warning: {}", w);
    }
    for e in &errors {
        println!("error: {}", e);
    }
    if prompts.len() < 7 {
        println!("error: need at least 7 prompts for a daily dive");
        process::exit(1);
    }
    if !errors.is_empty() {
        process::exit(1);
    }
    println!("All good");
}
