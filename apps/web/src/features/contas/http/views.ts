import { html } from "hono/html";
import type { Viewer } from "../../../shared/html/layout.ts";
import { page } from "../../../shared/html/layout.ts";

const errorLine = (error?: string) =>
  error ? html`<p class="erro" role="alert">${error}</p>` : "";

export const signupPage = (
  viewer: Viewer | null,
  error?: string,
  name = "",
  email = ""
) =>
  page(
    "Criar conta",
    viewer,
    html`${errorLine(error)}
      <form method="post" action="/cadastro">
        <label>Nome <input name="nome" value="${name}" required /></label>
        <label>E-mail <input name="email" type="email" value="${email}" required /></label>
        <label>Senha (mínimo 8) <input name="senha" type="password" minlength="8" required /></label>
        <button>Criar conta</button>
      </form>`
  );

export const loginPage = (viewer: Viewer | null, error?: string, email = "") =>
  page(
    "Entrar",
    viewer,
    html`${errorLine(error)}
      <form method="post" action="/entrar">
        <label>E-mail <input name="email" type="email" value="${email}" required /></label>
        <label>Senha <input name="senha" type="password" required /></label>
        <button>Entrar</button>
      </form>
      <p><a href="/cadastro">Criar conta de participante</a></p>`
  );
