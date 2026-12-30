#!/bin/sh
# Detect whether a doc path is current or stale relative to a code path using git ancestry.
# Usage: check-doc-drift.sh [--repo <dir>] <code-path> <doc-path>
#
# Exit codes:
#   0  current
#   1  stale (code changed after the doc)
#   2  invalid arguments
#   3  can't tell (not a git repo, missing history, shallow boundary, or unordered commits)
set -eu

repo="."
while [ "$#" -gt 0 ]; do
	case "$1" in
		--repo)
			if [ "$#" -lt 2 ]; then
				printf 'usage: check-doc-drift.sh [--repo <dir>] <code-path> <doc-path>\n' >&2
				exit 2
			fi
			repo="$2"
			shift 2
			;;
		--)
			shift
			break
			;;
		-*)
			printf 'usage: check-doc-drift.sh [--repo <dir>] <code-path> <doc-path>\n' >&2
			exit 2
			;;
		*)
			break
			;;
	esac
done

if [ "$#" -ne 2 ]; then
	printf 'usage: check-doc-drift.sh [--repo <dir>] <code-path> <doc-path>\n' >&2
	exit 2
fi

code_path="$1"
doc_path="$2"

if ! git -C "$repo" rev-parse --git-dir >/dev/null 2>&1; then
	printf "can't tell: not a git repository\n"
	exit 3
fi

code=$(git -C "$repo" log -1 --format=%H -- "$code_path")
doc=$(git -C "$repo" log -1 --format=%H -- "$doc_path")
shallow=$(git -C "$repo" rev-parse --git-path shallow)
case "$shallow" in
	/*) ;;
	*) shallow="$repo/$shallow" ;;
esac

if [ -z "$code" ] || [ -z "$doc" ]; then
	printf "can't tell: no commit touches one of the paths\n"
	exit 3
fi

if [ -f "$shallow" ] && grep -qx -e "$code" -e "$doc" "$shallow"; then
	printf "can't tell: shallow boundary commit, older history was not fetched\n"
	exit 3
fi

if [ "$code" = "$doc" ]; then
	short_code=$(git -C "$repo" rev-parse --short "$code")
	printf 'current: changed together (%s)\n' "$short_code"
	exit 0
fi

short_code=$(git -C "$repo" rev-parse --short "$code")
short_doc=$(git -C "$repo" rev-parse --short "$doc")

if git -C "$repo" merge-base --is-ancestor "$doc" "$code"; then
	printf 'stale: code changed after the doc (doc=%s, code=%s)\n' "$short_doc" "$short_code"
	exit 1
fi

if git -C "$repo" merge-base --is-ancestor "$code" "$doc"; then
	printf 'current: doc changed after the code (code=%s, doc=%s)\n' "$short_code" "$short_doc"
	exit 0
fi

printf "can't tell: commit history is unordered\n"
exit 3
