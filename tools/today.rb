# Shows a day's prompts and its hidden One in a Binary answers.
# Usage: ruby tools/today.rb            (today)
#        ruby tools/today.rb 2026-12-25 (any date)
#        ruby tools/today.rb --week     (today and the next 6 days)

require "date"

ROOT = File.expand_path("..", __dir__)
M32 = 0xFFFFFFFF

# day #1, keep in step with launch in js/settings.js
LAUNCH = File.read(File.join(ROOT, "js/settings.js"), encoding: "UTF-8")[/launch:\s*"(\d{4}-\d{2}-\d{2})"/, 1]
ROUNDS = 7

Prompt = Struct.new(:id, :cat, :q, :answers)

def load_prompts
  prompts = []
  File.foreach(File.join(ROOT, "data/prompts.txt"), encoding: "UTF-8") do |raw|
    line = raw.strip
    next if line.empty? || line.start_with?("#")
    if line.start_with?("==")
      f = line[2..].split("|").map(&:strip)
      prompts << Prompt.new(f[0], f[1], f[2], [])
    elsif prompts.any?
      prompts.last.answers << line.split("|").first.strip
    end
  end
  prompts
end

# same seeded random as the game
def rng(seed)
  s = seed & M32
  lambda do
    s = (s + 0x6D2B79F5) & M32
    t = ((s ^ (s >> 15)) * (1 | s)) & M32
    t = ((t + (((t ^ (t >> 7)) * (61 | t)) & M32)) & M32) ^ t
    ((t ^ (t >> 14)) & M32) / 4294967296.0
  end
end

def shuffled(arr, r)
  a = arr.dup
  (a.length - 1).downto(1) do |i|
    j = (r.call * (i + 1)).floor
    a[i], a[j] = a[j], a[i]
  end
  a
end

def pick_gem(p, r)
  n = p.answers.length
  from = [8, (n * 0.5).floor].max
  from = [3, n - 4].max if from >= n
  from + (r.call * (n - from)).floor
end

def day_num(date)
  (date - Date.parse(LAUNCH)).to_i + 1
end

def show(prompts, date)
  n = day_num(date)
  r = rng(n * 7919 + 13)
  round = shuffled(prompts, r).first(ROUNDS).map { |p| [p, pick_gem(p, r)] }
  puts "One in a Binary ##{n}  (#{date.strftime('%a %-d %b %Y')})"
  round.each_with_index do |(p, gem), i|
    puts format("  %d. %-52s %s", i + 1, p.q, p.answers[gem])
  end
  puts
end

prompts = load_prompts
abort "No prompts found" if prompts.length < ROUNDS

arg = ARGV.first
if arg == "--week"
  7.times { |i| show(prompts, Date.today + i) }
else
  show(prompts, arg ? Date.parse(arg) : Date.today)
end
