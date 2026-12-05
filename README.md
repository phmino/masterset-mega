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
  Sufixos escolhem a variante: `45r`, `45pb`, `45f`, `45n`. `45+` / `45r+` somam uma repetida.
  `1-30` marca a primeira variante das cartas 1 a 30 (`1-30r` as reverses). No computador basta começar a digitar números.
- **Quantidade e repetidas**: na carta aberta, − / + em cada variante. Filtro **Repetidas** mostra o que sobra para troca.
- **Lista de desejos**: estrela na carta aberta; filtro **Desejos** na coleção.
- **Detalhes**: lápis em cada variante — estado (NM/LP…), graduação, preço pago, onde conseguiu, data e observação.
- **Planejador de fichário** (menu ⋮ da coleção): página e posição de cada carta em páginas de 4, 9, 12 ou 16 bolsos,
  no modo master set (cada variante) ou uma de cada; a carta aberta também mostra onde ela fica.
- **Estatísticas** (ícone de barras no topo): resumo, evolução por semana, progresso por tipo e coleção,
  **chances de tirar o que falta** (estimativa por raridade, com taxas ajustáveis) e **conquistas**.
- **Filtros**: Todas / Faltam / Tenho e por tipo (Normal, Foil, Reverse, Full Art, IR, SIR…). Grade ou lista compacta.
- **Detalhe**: toque na imagem. Teclas 1–9 marcam, ← → navegam (no celular, deslize).
- **Menu ⋮**: copiar lista de faltantes, marcar/desmarcar tudo que está visível.
- **Idioma (PT/EN)**: o botão no topo troca nomes, imagens e nomes das coleções entre português e inglês. Se não houver versão em português, mostra a inglesa. O progresso é o mesmo nos dois idiomas.
- **Ajustes**: incluir variantes extras (carimbadas, Cosmos, jumbo), tema, coleções exibidas, backup.

## Idiomas

Português e inglês são **dois master sets separados**, cada um com o próprio progresso, a própria lista de cartas
(ex.: só 87 das 119 promos MEP saíram em português; carimbos de GameStop/EB Games não existem no Brasil) e as
próprias taxas de booster. O seletor PT/EN no topo (verde = português, azul = inglês) e os dois cartões do início
trocam a coleção.

**Taxas de booster** (Estatísticas › Chances): inglês = 10 cartas, com taxas do TCGplayer (5 mil+ pacotes de Mega
Evolution: RR 1/5, Full Art 1/12, IR 1/9, SIR 1/101, Gold 1/1.260). Português (Copag) = 6 cartas; a Copag não divulga
a distribuição, então o app supõe a mesma rara e o mesmo espaço de IR/SIR do inglês, com menos comuns, incomuns e
reverses. Dá para ajustar as taxas de cada idioma.

## Sincronizar celular e computador (login com Google)

Em **Ajustes › Sincronização › Entrar com Google**. Entre com a mesma conta em cada aparelho: o progresso
(dos dois idiomas) fica no Firestore, em `users/{uid}`, e sincroniza em tempo real. Ao juntar aparelhos vale
a mudança mais recente de cada variante. Offline, as marcações ficam no aparelho e sobem quando a internet volta.

Sem login, o progresso fica só no navegador do aparelho. **Ajustes › Backup** exporta/importa arquivo ou
texto (a importação soma, não apaga).

### Configurar o Firebase (uma vez)

1. Em https://console.firebase.google.com crie um projeto (o Google Analytics pode ficar desligado).
2. **Authentication › Começar › Google** → Ativar → escolha o e-mail de suporte → Salvar.
3. **Authentication › Configurações › Domínios autorizados** → adicione `phmino.github.io`.
4. **Firestore Database › Criar banco de dados** → local `southamerica-east1 (São Paulo)` → modo de produção.
   Na aba **Regras**, cole o conteúdo de [`firestore.rules`](firestore.rules) e publique.
5. **Configurações do projeto (engrenagem) › Seus apps › Web (`</>`)** → registre o app (sem Hosting)
   e copie o objeto `firebaseConfig` para [`js/firebase-config.js`](js/firebase-config.js).

## Rodar localmente

```powershell
python -m http.server 8080
```

Abra http://localhost:8080. (Abrir o `index.html` direto também funciona, mas sem modo offline.)

## Atualizar os dados (novas coleções)

```powershell
node scripts/update-data.mjs
```

Baixa da [TCGdex](https://tcgdex.dev) todas as coleções da série `me` (em inglês e português) e regenera `data/cards.js`
só se algo mudou, trocando também a versão dos dados no `sw.js` para os aparelhos baixarem a lista nova.

**Automático:** a Action [`Atualizar coleções`](.github/workflows/update-data.yml) roda toda segunda-feira (e à mão
na aba *Actions*), faz commit quando aparece coleção ou carta nova e publica o site.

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
