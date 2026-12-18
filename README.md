# Amigo Ladrão 🎁

Aplicação web responsiva e instalável (PWA) para organizar a brincadeira presencial. Interface em português, sem dependências externas, sem login e sem servidor de banco de dados.

## Executar localmente

Requisitos: Node.js 18 ou superior.

```bash
npm run dev
```

Abra [http://localhost:8080](http://localhost:8080). Não é necessário instalar pacotes.

## Publicar na Vercel

1. Extraia o ZIP e envie o conteúdo da pasta `amigo-ladrao` a um repositório Git.
2. Na Vercel, selecione **Add New → Project** e importe o repositório.
3. Use a pasta do projeto como Root Directory e o preset **Other**. O diretório de saída é `public` (configurado em `vercel.json`); não é necessário comando de build ou variáveis de ambiente.
4. Clique em **Deploy**. O endereço HTTPS retornado é o que deverá ser aberto no celular.

Também é possível executar `npx vercel --prod` caso tenha a CLI disponível e esteja autenticado.

## Usar na ceia

- Cadastre somente os nomes (não há limite fixo de participantes).
- Toque em **Iniciar brincadeira**, depois **Sortear próximo participante**.
- A pessoa sorteada escolhe um presente da mesa ou rouba algum permitido.
- Cada presente recebe um número automático e pode receber um nome opcional para identificação.
- O roubo muda a posse do presente e passa a vez para a pessoa que o perdeu. Ela não pode recuperar imediatamente o mesmo presente.
- O terceiro roubo bloqueia definitivamente o presente.
- Quando todas as pessoas estiverem com presente, o app mostra o resultado final.
- A função **Desfazer última ação** recupera o estado anterior (até 120 ações). O menu permite reiniciar mantendo os nomes ou apagar os dados.

## Persistência e instalação

Os dados são persistidos em `localStorage`, no mesmo navegador/dispositivo e origem web. Não há sincronização entre celulares. Um único dispositivo controla toda a brincadeira; exporte backups JSON pelo menu para guardar ou transferir a sessão. Não limpe os dados do navegador durante a brincadeira.

No celular, use a opção de instalação do navegador (Safari no iPhone, Chrome no Android), depois de publicar via HTTPS. O service worker permite uso offline após a primeira visita bem-sucedida e o cache dos arquivos. Para versão nova do app, altere o nome do cache em `public/sw.js` para evitar manter arquivos da versão antiga.

## Testes

```bash
npm test
```

Verifica a engine da partida, incluindo 40 participantes, sorteio sem repetição, cadeias de roubo, limite de três roubos e validação de backup.

## Estrutura

- `public/index.html`: estrutura da interface.
- `public/styles.css`: design responsivo.
- `public/app.mjs`: UI, ações, persistência, backup.
- `public/engine.mjs`: regras puras da brincadeira.
- `public/sw.js` e `manifest.webmanifest`: recursos PWA.
- `test/`: testes automatizados.
- `vercel.json`: configuração da publicação estática.

Se for necessário permitir que vários dispositivos acompanhem e participem da mesma partida ao mesmo tempo, use um serviço de banco remoto e implemente sessões, autorização e sincronização. Um SQLite local comum não mantém dados consistentes entre invocações serverless da Vercel.
