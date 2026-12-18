# Borges Movement Club · Centro de controle (HALL)

App de página única do treinador: turmas, alunos, Cérebro e a **consultoria digital** (microciclo semanal, Central de revisão, retorno da semana, progressão sugerida e entrega do treino em PNG).

O app roda publicado como Artifact no claude.ai. Este repositório guarda o código, os testes e o registro de versões.

## Estrutura

| Caminho | O que é |
|---|---|
| `hall/index.html` | O app inteiro (HTML, CSS e JS num arquivo só) |
| `hall/test/` | Suítes Playwright com data fixa e dados 100% sintéticos |
| `hall/registro_testes/rodar.sh` | Roda todas as suítes e conta `ok` e falhas |
| `hall/registro_testes/publicar.sh` | `preparar` monta `hall/pub/index.html` e roda o portão; `registrar` grava a versão |
| `hall/registro_testes/versoes.jsonl` e `REGISTRO_VERSOES.md` | Versões publicadas, com sha e resultado do portão |
| `docs/modulo_restricoes_anamnese.md` | Módulo metodológico das 7 regras de restrição, aprovado pelo treinador |

## IDs das planilhas

O repositório é público, então os IDs das planilhas do Google **não** estão no código: aparecem como `__ID_PLANILHA_FORMULARIO__` e `__ID_PLANILHA_BIBLIOTECA__`. Para publicar, crie `hall/ids.local` (já está no `.gitignore`) com:

```
FORMULARIO=<id da planilha de respostas do formulário>
BIBLIOTECA=<id da planilha da Biblioteca>
```

O `publicar.sh preparar` troca os marcadores em `hall/pub/index.html` e para com erro se o arquivo faltar. Os testes não dependem desses IDs.

## Rodar os testes

Requer Node e Playwright com Chromium.

```bash
bash hall/registro_testes/rodar.sh
```

## Publicar

```bash
bash hall/registro_testes/publicar.sh preparar
```

Publique `hall/pub/index.html` no mesmo Artifact só se o portão passar. Depois registre a versão:

```bash
bash hall/registro_testes/publicar.sh registrar <versão> publicada "<nota>"
```

## Regras que o código respeita

- Dado real ou "sem dado". Nada é inventado.
- O treinador decide: nada sai sem microciclo aprovado, e progressão é só sugestão.
- Nome, CPF, telefone e e-mail do atleta não vão para IA nem serviço externo. O PNG é gerado no navegador, e o WhatsApp leva só o primeiro nome.
- Carga sempre com unidade (kg, %, RIR ou tempo). A escala de 1 a 5 é recusada.
- Menor de 18 anos: sem carga máxima, com supervisão; sem responsável, a entrega fica bloqueada.
