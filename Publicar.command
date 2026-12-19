#!/bin/zsh
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export GH_HOST=github.com
cd "${0:A:h}"
files=(index.html style.css app.js motor.js grafikoak.js preguntas.json sw.js app.webmanifest ikurra.svg azterketa.svg icon-192.png icon-512.png apple-touch-icon.png)
for item in "${files[@]}"; do
  [[ -f "$item" && ! -L "$item" ]] || { print "Falta el archivo local $item"; exit 1; }
done
command -v gh >/dev/null || { print "Instala GitHub CLI desde https://cli.github.com/ y vuelve a abrir este archivo."; exit 1; }
if command -v node >/dev/null; then
  node -e 'console.log(require("./motor.js").bank(require("./preguntas.json")).length,"preguntas utilizables")'
fi
if ! gh auth status --hostname github.com >/dev/null 2>&1; then
  gh auth login --hostname github.com --web --git-protocol https
fi
owner=$(gh api user --jq '.login')
account_id=$(gh api user --jq '.id')
repo="$owner/aztergela"
print "Se creará un nuevo repositorio público https://github.com/$repo con la aplicación y preguntas.json."
print "Tus resultados y copias de seguridad quedan fuera de la publicación."
print "Si ya existe un repositorio con este nombre, el asistente se detendrá sin modificarlo."
read -r 'answer?¿Publicar en GitHub Pages? [s/N] '
[[ "$answer" == s || "$answer" == S ]] || exit 0
work=$(mktemp -d)
cp "${files[@]}" "$work/"
cd "$work"
touch .nojekyll
git init -q -b main
git add -- .nojekyll "${files[@]}"
git -c user.name="$owner" -c user.email="$account_id+$owner@users.noreply.github.com" commit -qm 'Aztergela'
gh repo create "$repo" --public --description 'Aztergela · Euskarazko testak'
git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push "https://github.com/$repo.git" main
print "Si la activación falla, elige main y / (root) en https://github.com/$repo/settings/pages"
url=$(print -r -- '{"source":{"branch":"main","path":"/"}}' | gh api --method POST "repos/$repo/pages" --input - --jq '.html_url')
print "GitHub Pages se está preparando. Abre $url en el iPhone cuando termine la publicación."

