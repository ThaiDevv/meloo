#!/usr/bin/env bash
# Build the Meloo final report with XeLaTeX.
# Auxiliary files go to a temporary directory so nothing but the PDF is produced in the repo.
# Usage: docs/report/build.sh [output.pdf]
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
out_pdf="${1:-$here/../submissions/MELOO-Bao-cao-cuoi-ky.pdf}"
build_dir="$(mktemp -d "${TMPDIR:-/tmp}/meloo-report.XXXXXX")"
trap 'rm -rf "$build_dir"' EXIT

command -v xelatex >/dev/null || { echo "xelatex not found" >&2; exit 1; }

cd "$here"
for pass in 1 2 3; do
  if ! xelatex -interaction=nonstopmode -halt-on-error -output-directory="$build_dir" main.tex >"$build_dir/pass$pass.out" 2>&1; then
    echo "XeLaTeX failed on pass $pass; last lines of the log:" >&2
    tail -n 40 "$build_dir/main.log" >&2
    exit 1
  fi
done

if grep -qE 'There were undefined references|Reference .* undefined|Citation .* undefined' "$build_dir/main.log"; then
  echo "Unresolved references remain:" >&2
  grep -E 'undefined' "$build_dir/main.log" >&2
  exit 1
fi

overfull="$(grep -c '^Overfull \\hbox' "$build_dir/main.log" || true)"
echo "Overfull hbox warnings: $overfull"

mkdir -p "$(dirname "$out_pdf")"
cp "$build_dir/main.pdf" "$out_pdf"
echo "Wrote $out_pdf"
