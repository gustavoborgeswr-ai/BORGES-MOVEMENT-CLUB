#!/bin/bash
# Gate: roda as suítes e conta "ok" e "FALHA/ERRO". Sai com 1 se alguma suíte falhar.
cd "$(dirname "$0")/../test" || exit 1
SUITES="smoke.js regras_teste.js fase3_teste.js fase4_teste.js fase5_teste.js fase6_teste.js"
tot_ok=0; tot_f=0; ruins=0
for s in $SUITES; do
  out=$(timeout 300 node "$s" 2>&1); rc=$?
  ok=$(echo "$out" | grep -c "^ok"); f=$(echo "$out" | grep -cE "^(FALHA|ERRO)")
  [ $rc -ne 0 ] && f=$((f+1))
  printf "%-18s ok=%-3s falhas=%s\n" "$s" "$ok" "$f"
  [ "$f" -gt 0 ] && { ruins=$((ruins+1)); echo "$out" | grep -E "^(FALHA|ERRO)"; }
  tot_ok=$((tot_ok+ok)); tot_f=$((tot_f+f))
done
echo "TOTAL suites=$(echo $SUITES | wc -w) ok=$tot_ok falhas=$tot_f suites_com_falha=$ruins"
[ "$ruins" -eq 0 ]
