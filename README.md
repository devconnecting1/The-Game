# Kingshot: Construtor de Reino para Roblox

App web que mostra o reino em 3D e gera o lugar do Roblox (`.rbxlx`).

## Visual de desenho e mapa

- **Formas:** além do bloco, a cena usa rampa (`wedge`), cilindro em pé (`cylinder`) e
  esfera (`ball`). A web e o Roblox saem do mesmo código (`PartBuilder`, campo `shape`).
- **Contorno:** na web é um casco escuro em volta de cada peça; no Roblox é um `Highlight`
  por construção e um para o cenário (o Roblox mostra até 255 ao mesmo tempo).
- **Luz:** na web, material de desenho com três degraus; no Roblox, só peças lisas, cor
  mais viva e menos névoa (o Roblox não aceita shader próprio).
- **Vila:** caminhos curvos de terra em dois anéis em volta do castelo.
- **Vale fechado:** fora da área jogável o chão vira planalto, com poucas rochas grandes de
  contorno irregular (caixas e rampas deitadas), topo claro chanfrado, contrafortes
  inclinados, pedras e pinheiros no pé (`kingdomMountains.ts`).
- **Neblina:** quanto mais longe, mais a cor das rochas some na névoa, e sete camadas
  translúcidas escondem o fim do mapa, na web e no Roblox.
- **Vida no campo:** plantações, feno, lenha e barracas (`kingdomVillageProps.ts`).
- **Dia e noite:** luar azul claro, postes com luz quente e janelas acesas.
- **Celular e tablet:** sem contorno no cenário, sem raios de sol e sem vegetação miúda
  no Roblox; menos pixels e sombra menor na web.
- **Só na horizontal:** no Roblox, `ScreenOrientation = LandscapeSensor`; na web, um aviso
  pede para girar o aparelho.

## Testes

Rodam sozinhos em cada pull request e em cada envio para o `main` (workflow **Testes**):
testes, lint, build e a geração do arquivo do Roblox sem publicar.
O check que resume tudo é o `ci-ok`.

## Publicar no Roblox

A publicação é manual. Na aba **Actions**, abra **Publicar no Roblox**, clique em
**Run workflow**, escolha a branch e o tipo:

- **Saved:** salva a versão no Roblox sem mostrar aos jogadores.
- **Published:** publica para os jogadores.

Recomendado: enviar primeiro como **Saved**, conferir no Studio e depois publicar.

Para conferir uma mudança antes de juntar, escolha a branch dela com **Saved** e abra o
lugar no Studio. **Published** só funciona a partir da `main`.

O envio substitui o lugar inteiro pelo reino inicial gerado pelo código. O que foi
editado só no Studio não é mantido.

### Segredos do repositório

| Nome                 | O que é                    |
| -------------------- | -------------------------- |
| `ROBLOX_API_KEY`     | Chave da Open Cloud        |
| `ROBLOX_UNIVERSE_ID` | ID da experiência (jogo)   |
| `ROBLOX_PLACE_ID`    | ID do lugar dentro do jogo |

A chave precisa da API **universe-places** com a operação **Write** para este jogo.
Os servidores do GitHub mudam de IP, então deixe a chave sem restrição de IP.

## Capturas de tela

A pasta `public/assets/aistudio` (envios do AI Studio) não entra no repositório
nem no site publicado.

## Editando no AI Studio

Antes de continuar no AI Studio, importe o projeto do GitHub outra vez, para um envio
de lá não desfazer o que foi mudado aqui.
