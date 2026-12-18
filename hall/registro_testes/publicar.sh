#!/bin/bash
# preparar: monta pub/index.html (com os IDs reais das planilhas, lidos de hall/ids.local), roda o gate e guarda o sha.
# registrar <versão> "<status>" "<nota>": confere o sha e registra a versão.
D="$(cd "$(dirname "$0")/.." && pwd)"; R="$D/registro_testes"
case "$1" in
  preparar)
    mkdir -p "$D/pub"; cp "$D/index.html" "$D/pub/index.html" || exit 1
    if grep -q "__ID_PLANILHA_" "$D/pub/index.html"; then
      [ -f "$D/ids.local" ] || { echo "Faltam os IDs reais das planilhas: crie hall/ids.local (veja o README). Nada foi publicado."; exit 1; }
      . "$D/ids.local"
      [ -n "$FORMULARIO" ] && [ -n "$BIBLIOTECA" ] || { echo "hall/ids.local precisa de FORMULARIO= e BIBLIOTECA="; exit 1; }
      sed -i -e "s/__ID_PLANILHA_FORMULARIO__/$FORMULARIO/g" -e "s/__ID_PLANILHA_BIBLIOTECA__/$BIBLIOTECA/g" "$D/pub/index.html"
    fi
    bash "$R/rodar.sh" | tee "$R/ultimo_gate.txt"; [ "${PIPESTATUS[0]}" -eq 0 ] || { echo "GATE REPROVADO: não publique"; exit 1; }
    sha256sum "$D/pub/index.html" | cut -c1-12 > "$R/sha_pronto"; echo "GATE OK · sha $(cat "$R/sha_pronto")";;
  registrar)
    sha=$(sha256sum "$D/pub/index.html" | cut -c1-12); [ "$sha" = "$(cat "$R/sha_pronto" 2>/dev/null)" ] || { echo "sha mudou desde o gate"; exit 1; }
    resumo=$(tail -1 "$R/ultimo_gate.txt")
    printf '{"versao":"%s","sha":"%s","em":"%s","status":"%s","gate":"%s","nota":"%s"}\n' "$2" "$sha" "$(date -u +%FT%TZ)" "$3" "$resumo" "$4" >> "$R/versoes.jsonl"
    printf '| %s | %s | %s | %s | %s |\n' "$2" "$sha" "$(date -u +%F)" "$3" "$4" >> "$R/REGISTRO_VERSOES.md"; echo "registrada $2";;
  *) echo "uso: publicar.sh preparar | registrar <v> <status> <nota>";;
esac
