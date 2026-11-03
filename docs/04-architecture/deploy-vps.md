# Deploy de baixo custo: VPS + Cloudflare R2

Hospedagem recomendada para a fase inicial (demonstrações e os primeiros
clientes reais): **uma VPS** com Docker Compose, **fotos no Cloudflare R2** e
**backup diário do banco** no R2. Custo ≈ **€ 6/mês + domínio**.

A alternativa serverless ([`deploy.md`](deploy.md), Vercel + Supabase) continua
no código, mas não serve para esta fase: o plano grátis da Vercel (Hobby) é
**só para uso não comercial**, e o Supabase grátis **não tem backups** e pausa o
projeto após 7 dias sem acesso. Fazer a mesma coisa nos planos pagos custa
≈ US$ 45/mês (Vercel Pro + Supabase Pro).

## Custos

| Item                       | Serviço                                  | Custo                        |
| -------------------------- | ---------------------------------------- | ---------------------------- |
| Servidor (API, SSR, banco) | Hetzner Cloud CX23 (2 vCPU, 4 GB, 40 GB) | ≈ € 5,49 + € 0,50 IPv4 / mês |
| Fotos + backups            | Cloudflare R2                            | grátis até 10 GB, sem egress |
| DNS                        | Cloudflare (plano Free)                  | grátis                       |
| SSL                        | Let's Encrypt (pelo Caddy)               | grátis                       |
| E-mail (convites, senha)   | Resend Free (3.000/mês) ou Brevo Free    | grátis                       |
| Domínio                    | Registro.br (`.com.br`)                  | ≈ R$ 40/ano                  |

Preços consultados em nov/2026; confira antes de contratar. Qualquer VPS
Ubuntu 24.04 com ≥ 2 GB de RAM serve (Hostinger, Contabo, Vultr, Magalu
Cloud…). Para custo zero nas demonstrações há a **Oracle Cloud Always Free**
(VM ARM gratuita); a stack roda igual, mas a criação da VM costuma falhar por
falta de capacidade e a Oracle pode recuperar VMs ociosas de contas grátis.
Use para demonstrar, não para cliente pagante.

## Arquitetura

```text
                      ┌──────────────── VPS (Docker Compose) ────────────────┐
admin.<domínio>  ───▶ │ web (Caddy) ── estáticos master-admin ── /api ─▶ api │
painel.<domínio> ───▶ │      │      ── estáticos store-admin  ── /api ─▶ api │──▶ postgres
<loja>.<domínio> ───▶ │      └────────────────────────────▶ storefront ─▶ api │
www.cliente.com.br ─▶ │  SSL emitido no 1º acesso, se a API confirmar a loja  │
                      └──────────────────────────────────────────────────────┘
navegador ── upload direto (URL pré-assinada) ──▶ R2 "showcase" ◀── img.<domínio>
backup-db.sh (cron diário) ── pg_dump ──▶ R2 "showcase-backups" (privado, 14 dias)
```

- **Caddy** (`deploy/Caddyfile`) emite e renova os certificados. Os painéis têm
  nome fixo; as vitrines usam _on-demand TLS_. Antes de emitir um certificado,
  o Caddy consulta `GET /api/internal/domains/allowed`, e só vitrines publicadas
  recebem um. Assim, subdomínios novos e domínios próprios de lojas funcionam
  sem nenhum passo manual.
- `/api/internal/*` não é exposto para fora. Os jobs (reverificação de
  domínios, limpeza LGPD) rodam dentro da API (`JOBS_CRON`).
- Imagens: `deploy/Dockerfile` (alvos `api`, `storefront`, `web` e `tools`, este
  último para migrations e seed). O build roda no próprio servidor.

## Passo a passo

### 1. Domínio e DNS

1. Registre o domínio (ex.: `plataforma.com.br`) e crie uma conta grátis na
   Cloudflare. Adicione o site e troque os servidores DNS no Registro.br pelos
   que a Cloudflare indicar.
2. Depois de criar a VPS (passo 3), crie os registros **com proxy desligado
   (nuvem cinza, "DNS only")**:

   | Tipo | Nome | Conteúdo  |
   | ---- | ---- | --------- |
   | A    | `@`  | IP da VPS |
   | A    | `*`  | IP da VPS |

   O curinga cobre `admin`, `painel`, `vitrines` (destino do CNAME dos
   domínios próprios) e o subdomínio de cada loja.

### 2. Cloudflare R2

1. R2 › criar os buckets `showcase` (fotos) e `showcase-backups` (backups).
   Use localização automática ou América do Sul, se disponível.
2. Em `showcase`, abra Settings › **Custom Domains** e adicione
   `img.plataforma.com.br`. Esse vira o `S3_PUBLIC_URL`. Não use a URL
   `r2.dev` em produção, porque ela tem limite de requisições.
3. Em R2 › **Manage API tokens**, crie um token _Object Read & Write_ para os
   dois buckets. Anote o Access Key, o Secret e o endpoint
   `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`.

### 3. VPS

1. Crie uma VPS Ubuntu 24.04 com sua chave SSH. Na Hetzner, use o CX23 (x86)
   ou, se ele estiver esgotado, o CAX11 (ARM): o build roda no servidor, então
   as duas arquiteturas funcionam. Essa linha só existe nas regiões europeias,
   a uns 200 ms do Brasil, o que é aceitável para começar.
2. Prepare o servidor (Docker, firewall, swap, atualizações e cron do backup):

   ```bash
   ssh root@<ip> 'sh -s' < deploy/scripts/server-setup.sh
   ```

### 4. Configuração

1. Envie o código pela primeira vez:

   ```bash
   deploy/scripts/deploy.sh root@<ip>
   ```

   A primeira execução termina pedindo o `.env`. É esperado.

2. No servidor, crie `/opt/showcase/deploy/.env` a partir do
   `.env.example` e preencha. Gere cada segredo com `openssl rand -hex 32`:

   ```bash
   ssh root@<ip>
   cd /opt/showcase/deploy && cp .env.example .env && nano .env
   ```

3. Configure o CORS do bucket de fotos e a expiração dos backups:

   ```bash
   sh /opt/showcase/deploy/scripts/r2-setup.sh
   ```

### 5. Subir

```bash
deploy/scripts/deploy.sh root@<ip>
```

O primeiro build leva de 5 a 10 minutos. Depois disso, crie o Super Admin (e,
se quiser, as lojas de demonstração):

```bash
ssh root@<ip>
cd /opt/showcase/deploy
docker compose run --rm migrate pnpm prisma db seed
```

- Com `SEED_DEMO_STORES=false`, cria só os templates, o plano e o Super Admin
  (`SEED_SUPER_ADMIN_EMAIL` / `SEED_DEFAULT_PASSWORD`).
- Com `SEED_DEMO_STORES=true`, cria também Volt Motos, Eco Scooters e Raio
  Urbano, publicadas em `<slug>.<domínio>`. Os lojistas de exemplo entram com a
  mesma senha. Para levar as fotos ilustrativas do desenvolvimento, rode na sua
  máquina, com um `deploy/.env` local que tenha as chaves do R2:

  ```bash
  deploy/scripts/upload-demo-photos.sh
  ```

### 6. Conferir

- `https://admin.<domínio>`: login do Super Admin.
- `https://painel.<domínio>`: login do lojista. Envie uma foto para validar
  o upload no R2.
- `https://<loja>.<domínio>`: a vitrine. O primeiro acesso a um host novo
  leva alguns segundos enquanto o certificado é emitido.
- `docker compose ps` (no servidor): todos os serviços `healthy`.

## Operação

| Tarefa                | Comando                                                              |
| --------------------- | -------------------------------------------------------------------- |
| Atualizar a aplicação | `deploy/scripts/deploy.sh root@<ip>` (aplica as migrations sozinho)  |
| Logs                  | `docker compose logs -f api` (ou `storefront`, `web`)                |
| Backup agora          | `sh /opt/showcase/deploy/scripts/backup-db.sh`                       |
| Listar backups        | `sh /opt/showcase/deploy/scripts/restore-db.sh`                      |
| Restaurar             | `sh /opt/showcase/deploy/scripts/restore-db.sh showcase-<data>.dump` |
| Log do backup diário  | `tail /var/log/showcase-backup.log`                                  |

- **Teste o restore** uma vez antes do primeiro cliente real. Um backup que
  nunca foi restaurado não é garantia.
- Domínio próprio de loja: o lojista cria o CNAME `www → vitrines.<domínio>` e
  o TXT de verificação indicado no painel. Quando o domínio fica ativo, o Caddy
  emite o SSL no primeiro acesso.
- Monitoramento grátis: UptimeRobot ou Better Stack apontando para
  `https://painel.<domínio>/api/health`.
- Let's Encrypt limita a 50 certificados novos por semana por domínio
  registrado, o que é suficiente para dezenas de lojas novas por semana.

## Quando crescer

- **Mais de ~10 GB de fotos:** o R2 cobra US$ 0,015/GB por mês acima disso.
- **CPU ou memória no limite:** troque para um plano maior da VPS (no painel,
  sem reinstalar).
- **Banco gerenciado** (PITR, réplica): leve o Postgres para Neon ou Supabase
  Pro trocando `DATABASE_URL`. O resto da stack continua igual.
