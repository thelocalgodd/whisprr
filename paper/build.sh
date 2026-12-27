#!/bin/sh
# Builds the PDF and the web page from whisprr.tex.
# Needs tectonic, pandoc 3 and pdftocairo (poppler).
set -eu
cd "$(dirname "$0")"

for name in architecture missed; do
  (cd figures && tectonic "$name.tex" && pdftocairo -svg "$name.pdf" "$name.svg")
done
tectonic whisprr.tex

mkdir -p web/figures
cp figures/*.svg web/figures/
cp whisprr.pdf web/whisprr.pdf
pandoc whisprr.tex --from=latex --to=html5 --template=web/template.html \
  --citeproc --bibliography=references.bib --metadata=link-citations:true \
  --metadata=reference-section-title:References \
  --number-sections --shift-heading-level-by=1 --toc --toc-depth=2 --default-image-extension=svg \
  --lua-filter=web/filter.lua --output=web/index.html
