# Master Set Mega

App web (PWA) para completar os master sets do bloco **Mega Evolução** do Pokémon TCG.
Funciona no computador e no celular, pode ser instalado na tela inicial e funciona offline.

## Como usar

- **Início**: progresso geral e de cada coleção (ME01 Mega Evolution até ME06 Delta Reign, Ascended Heroes, promos MEP, energias e 30th Celebration).
- **Coleção**: cada carta mostra fichas de variante logo abaixo. Toque numa ficha para marcar ou desmarcar.
  - `N` Normal · `F` Foil/Holo · `R` Reverse Foil
  - `PB` `EN` `DB` `FB` `LB` `QB` `TR`: reverses com padrão (Poké Ball, Energia, Dusk/Friend/Love/Quick Ball, Equipe Rocket)
  - `UR` Full Art · `IR` · `SIR` (SAR) · `MHR` Gold · `MAR`
- **Entrada rápida**: digite o número e aperte Enter para marcar a próxima variante que falta.
  Sufixos escolhem a variante: `45r`, `45pb`, `45f`, `45n`. No computador basta começar a digitar números, sem clicar na busca.
- **Filtros**: Todas / Faltam / Tenho e por tipo (Normal, Foil, Reverse, Full Art, IR, SIR…). Grade ou lista compacta.
- **Detalhe**: toque na imagem. Teclas 1–9 marcam, ← → navegam (no celular, deslize).
- **Menu ⋮**: copiar lista de faltantes, marcar/desmarcar tudo que está visível.
- **Idioma (PT/EN)**: o botão no topo troca nomes, imagens e nomes das coleções entre português e inglês. Se não houver versão em português, mostra a inglesa. O progresso é o mesmo nos dois idiomas.
- **Ajustes**: incluir variantes extras (carimbadas, Cosmos, jumbo), tema, coleções exibidas, backup.

## Sincronizar celular e computador

Em **Ajustes › Sincronização**, crie um token do GitHub só com a permissão `gist` e cole no app.
O progresso fica num Gist secreto (`masterset-mega.json`) na sua conta. Faça o mesmo em cada aparelho:
o app encontra o mesmo Gist pela conta e junta as marcações (vale a mudança mais recente de cada variante).
Sincroniza ao abrir o app, ao voltar para ele, a cada minuto e logo depois de cada marcação. Offline, as
marcações ficam guardadas e sobem quando a internet volta.

Sem sincronização, o progresso fica só no navegador do aparelho. **Ajustes › Backup** exporta/importa
arquivo ou texto (a importação soma, não apaga).

## Rodar localmente

```powershell
python -m http.server 8080
```

Abra http://localhost:8080. (Abrir o `index.html` direto também funciona, mas sem modo offline.)

## Atualizar os dados (novas coleções)

```powershell
node scripts/update-data.mjs
```

Baixa da [TCGdex](https://tcgdex.dev) todas as coleções da série `me` (em inglês e português) e regenera `data/cards.js`.
Depois, aumente `VERSION` em `sw.js` para os aparelhos pegarem a versão nova.

## Estrutura

| Arquivo | O quê |
|---|---|
| `index.html` | Página única |
| `css/app.css` | Estilos (tema claro/escuro) |
| `js/app.js` | Lógica do app, sem dependências |
| `data/cards.js` | Cartas, raridades e variantes (gerado) |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA / offline / instalação |
| `scripts/update-data.mjs` | Gera `data/cards.js` a partir da TCGdex |

App não oficial. Pokémon e suas marcas pertencem à Nintendo, Creatures e GAME FREAK.
