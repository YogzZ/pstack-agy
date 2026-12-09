# Reads and validates a pstack model sheet for Antigravity.
# Shared by hooks/agy-context.awk and tests. POSIX awk, run under LC_ALL=C.

# Fills roles[1..n] with the canonical roles every sheet names, in sheet order,
# panel[role] for multi-model panel roles, and SHEET_EFFORT[level] for legacy
# effort suffixes (stripped cleanly if present). Returns n.
function sheet_roles(roles, panel,    n) {
  split("", roles)
  split("", panel)
  n = 0
  roles[++n] = "feature, refactoring"
  roles[++n] = "bug-fix"
  roles[++n] = "perf-issue"
  roles[++n] = "hillclimb"
  roles[++n] = "judgment and prose"
  roles[++n] = "strongest judgment"
  roles[++n] = "arena runners"
  roles[++n] = "arena cross-judge pool"
  roles[++n] = "fanout workers"
  roles[++n] = "interrogate reviewers"
  roles[++n] = "thermos reviewers"
  roles[++n] = "no-comments reviewer"
  roles[++n] = "cli bridge"
  panel["arena runners"] = 1
  panel["arena cross-judge pool"] = 1
  panel["interrogate reviewers"] = 1
  SHEET_EFFORT["low"] = 1
  SHEET_EFFORT["medium"] = 1
  SHEET_EFFORT["high"] = 1
  SHEET_EFFORT["xhigh"] = 1
  SHEET_EFFORT["max"] = 1
  return n
}

# Adds one line decoded by read-sheet.sh to SHEET[1..SHEET_N].
function sheet_add(line) {
  SHEET[++SHEET_N] = line
}

# Quote one literal shell argument, including paths containing apostrophes.
function sheet_quote(s) {
  gsub(/'/, "'\"'\"'", s)
  return "'" s "'"
}

# Every consumer uses the same decoder. A failed read publishes no policy.
function sheet_read(file,    line, r, cmd, status) {
  SHEET_N = 0
  cmd = "sh " sheet_quote(ENVIRON["PSTACK_SHEET_READER"]) " " sheet_quote(file)
  while ((r = (cmd | getline line)) > 0) sheet_add(line)
  status = close(cmd)
  return r == 0 && status == 0
}

function sheet_trim(s) {
  sub(/^[ \t]+/, "", s)
  sub(/[ \t]+$/, "", s)
  return s
}

# Drops an optional legacy reasoning effort suffix, as in `model @xhigh`.
# Call sheet_roles first.
function sheet_model(e,    level) {
  if (match(e, /[ \t]+@[a-z]+$/)) {
    level = substr(e, RSTART)
    sub(/^[ \t]+@/, "", level)
    if (level in SHEET_EFFORT) e = substr(e, 1, RSTART - 1)
  }
  return e
}

function sheet_alias(id) {
  return id == "inherit" || id == "inherit-parent" || id == "auto"
}

# Validates a single model token against a safe identifier/display-name charset:
# - non-empty, length <= 80
# - starts with ASCII alphanumeric, ends with ASCII alphanumeric or ')'
# - only ASCII letters, digits, spaces, and . _ : / + ( ) -
# - no consecutive spaces, no '..' traversal, no '://' URLs
# - balanced parentheses (depth never negative, ends at 0, max depth 1)
function sheet_safe_model(id,    len, i, c, depth) {
  if (sheet_alias(id)) return 1
  len = length(id)
  if (len == 0 || len > 80) return 0
  if (id !~ /^[A-Za-z0-9]([A-Za-z0-9._:\/+() -]*[A-Za-z0-9)])?$/) return 0
  if (index(id, "  ") > 0 || index(id, "..") > 0 || index(id, "://") > 0) return 0
  depth = 0
  for (i = 1; i <= len; i++) {
    c = substr(id, i, 1)
    if (c == "(") {
      depth++
      if (depth > 1) return 0
    } else if (c == ")") {
      depth--
      if (depth < 0) return 0
    }
  }
  return depth == 0
}

# The label before the colon of a `label: value` line, or "" for any other line.
function sheet_key(line) {
  return line ~ /^[^ \t]/ && index(line, ":") ? sheet_trim(substr(line, 1, index(line, ":") - 1)) : ""
}

function sheet_value(line) {
  return sheet_trim(substr(line, index(line, ":") + 1))
}

# Parses SHEET for known roles and safe model tokens.
# Returns "; "-separated problems, or "" when every present known role is valid.
function sheet_problems(    roles, panel, n, want, i, label, out, E, m, j, e, bad) {
  n = sheet_roles(roles, panel)
  split("", want)
  for (i = 1; i <= n; i++) want[roles[i]] = 1
  split("", VALUE)
  split("", SHEET_OK)
  split("", SHEET_MODELS)
  MODEL_LIST = ""
  MODEL_ALIASES = 0
  for (i = 1; i <= SHEET_N; i++) {
    label = sheet_key(SHEET[i])
    if (label in want) VALUE[label] = sheet_value(SHEET[i])
  }
  out = ""
  for (i = 1; i <= n; i++) {
    label = roles[i]
    if (!(label in VALUE)) continue
    m = split(VALUE[label], E, ",")
    if (m == 0) out = out "; no model in `" label "`"
    bad = m == 0
    for (j = 1; j <= m; j++) {
      e = sheet_model(sheet_trim(E[j]))
      if (e == "") { out = out "; an empty entry in `" label "`"; bad = 1; continue }
      if (sheet_alias(e)) { MODEL_ALIASES = 1; SHEET_MODELS[e] = 1; continue }
      if (!sheet_safe_model(e)) { out = out "; `" label "` has an entry outside the safe model charset"; bad = 1; continue }
      if (!(e in SHEET_MODELS)) MODEL_LIST = MODEL_LIST (MODEL_LIST == "" ? "" : ", ") "`" e "`"
      SHEET_MODELS[e] = 1
    }
    SHEET_OK[label] = !bad
  }
  return substr(out, 3)
}
