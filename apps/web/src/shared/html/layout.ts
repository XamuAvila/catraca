import { html } from "hono/html";

export type Html = ReturnType<typeof html>;
export interface Viewer {
  name: string;
  role: "organizer" | "participant";
}

const nav = (viewer: Viewer | null): Html => {
  if (!viewer) {
    return html`<a href="/entrar">Entrar</a> <a href="/cadastro">Criar conta</a>`;
  }
  const area =
    viewer.role === "organizer"
      ? html`<a href="/organizador">Meus eventos</a>`
      : html`<a href="/meus-ingressos">Meus ingressos</a>`;
  return html`${area} <span>${viewer.name}</span>
    <form method="post" action="/sair" style="display:inline"><button>Sair</button></form>`;
};

export function page(
  title: string,
  viewer: Viewer | null,
  body: Html | string
): Html {
  return html`<!doctype html>
    <html lang="pt-BR">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${title} · Catraca</title>
        <style>
          body { font-family: system-ui, sans-serif; max-width: 46rem; margin: 1rem auto; padding: 0 1rem; }
          nav { display: flex; gap: 1rem; flex-wrap: wrap; border-bottom: 1px solid #ccc; padding-bottom: .5rem; }
          label { display: block; margin: .5rem 0; }
          .erro { color: #a00; } .ok { color: #060; }
          article, section { border-bottom: 1px solid #eee; padding: .5rem 0; }
          th, td { text-align: left; padding: .2rem .8rem .2rem 0; }
        </style>
      </head>
      <body>
        <nav><a href="/">Vitrine</a> ${nav(viewer)}</nav>
        <main><h1>${title}</h1>${body}</main>
      </body>
    </html>`;
}
