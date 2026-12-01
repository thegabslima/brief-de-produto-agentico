const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

export function errorList(errors) {
  if (!errors || !errors.length) return '';
  return `<ul class="errors">${errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>`;
}

function nav(user) {
  const links = ['<a href="/">Vitrine</a>'];
  if (!user) {
    links.push('<a href="/login">Entrar</a>', '<a href="/signup">Criar conta</a>');
  } else {
    if (user.role === 'organizer') links.push('<a href="/organizer">Meus eventos</a>');
    if (user.role === 'participant') links.push('<a href="/my-tickets">Meus ingressos</a>');
    links.push(`<span class="who">${esc(user.name)}</span>`);
    links.push('<form method="post" action="/logout" class="inline"><button type="submit">Sair</button></form>');
  }
  return `<nav>${links.join(' ')}</nav>`;
}

export function page({ title, user, body }) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Catraca</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 960px; margin: 0 auto; padding: 1rem; line-height: 1.4; }
  nav { display: flex; gap: .75rem; align-items: center; border-bottom: 1px solid #ddd; padding-bottom: .5rem; margin-bottom: 1rem; }
  nav .who { margin-left: auto; color: #555; }
  form.inline { display: inline; }
  label { display: block; margin: .4rem 0; }
  table { border-collapse: collapse; } td, th { border: 1px solid #ddd; padding: .3rem .6rem; text-align: left; }
  .errors { color: #b00020; } .ok { color: #0a7a2f; } .warn { color: #b06000; font-weight: bold; }
  section { border: 1px solid #eee; padding: .75rem; margin: 1rem 0; }
</style>
</head>
<body>
${nav(user)}
<main>
${body}
</main>
</body>
</html>`;
}
