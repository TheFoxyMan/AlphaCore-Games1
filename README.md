# AlphaCore Games (protótipo)

Site estilo Steam (catálogo + biblioteca + perfil) com servidor Node.js para cadastro/login, feedback e amizades.

## Requisitos

- Node.js 18+ (recomendado)

## Como rodar

1) Instale as dependências do servidor:

```bash
cd "c:\Users\Micro 09\Desktop\AlphaCore Games\server"
npm install
```

2) Inicie o servidor:

```bash
npm run dev
```

3) Abra no navegador:

- `http://localhost:5173` (vai redirecionar para `/inicio.html`)

## Login

- **Admin**: usuário `admin`, senha `1234`
- **Usuário comum**: crie no modal de cadastro

## Regras implementadas

- Para **baixar** e acessar **biblioteca**, precisa estar **logado** (usuário comum).
- O **catálogo** começa com **um jogo**: **Pinguim Paradox**.
- Ao **baixar**, o jogo aparece na **Biblioteca**.
- O **admin** pode **criar/editar/deletar jogos** e **enviar imagem/build** via explorador de arquivos.
- **Perfil** mostra: **nome**, **amizades** (com aceite), **jogos** (contagem).

## Páginas (separadas)

- `/inicio.html`
- `/catalogo.html`
- `/biblioteca.html` (requer login)
- `/perfil.html` (requer login)
- `/login.html`

