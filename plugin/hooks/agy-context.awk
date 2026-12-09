# Prints the Antigravity SessionStart output: one JSON object whose injectSteps
# systemMessage is the poteto-mode mandate for Antigravity, followed by any
# checked role lines from ~/.gemini/config/pstack-models.md and the names of
# any known roles whose line the hook ignored.
#
# Run after json.awk and setup-pstack's sheet.awk, with the decoded sheet as
# input, -v found=<1 when the sheet exists>, -v off=<1 when the session hook is
# off>, and PSTACK_HOOKS=<this directory> in the environment.
#
# Validation policy: known role names only + safe model identifier charset
# (sheet_safe_model in sheet.awk), rebuilt from trimmed/checked tokens so
# arbitrary prose or metacharacters in the sheet never enter systemMessage.
{ sheet_add($0) }

END {
  body = off ? "" : hook_text("session-start-agy.md")
  if (found) {
    n = sheet_roles(roles, panel)
    for (i = 1; i <= SHEET_N; i++) {
      k = sheet_key(SHEET[i])
      if (k != "") raw[k] = sheet_value(SHEET[i])
    }
    role_lines = ""
    ignored = ""
    for (i = 1; i <= n; i++) {
      label = roles[i]
      if (!(label in raw)) continue
      m = split(raw[label], E, ",")
      ok = m > 0
      rebuilt = ""
      for (j = 1; j <= m; j++) {
        e = sheet_model(sheet_trim(E[j]))
        if (!sheet_safe_model(e)) { ok = 0; break }
        rebuilt = rebuilt (j > 1 ? ", " : "") e
      }
      if (ok) role_lines = role_lines (role_lines == "" ? "" : "\n") label ": " rebuilt
      else ignored = ignored "\n" label
    }
    if (role_lines != "") body = paragraph(body, hook_text("session-start-agy-sheet.md") "\n" role_lines)
    if (ignored != "") body = paragraph(body, hook_text("session-start-agy-ignored.md") ignored)
  }
  if (body == "") {
    print "{}"
    exit
  }
  print "{\"injectSteps\":[{\"systemMessage\":{\"systemMessage\":\"" json_lines(body) "\"}}]}"
}

function paragraph(body, s) {
  return body == "" ? s : body "\n\n" s
}
