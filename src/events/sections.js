const sections = new Map();

export function registerManagementSection({ id, order = 50, render }) {
  if (!id || typeof render !== 'function') {
    throw new TypeError('registerManagementSection requer id e render(ctx)');
  }
  sections.set(String(id), { id: String(id), order: Number(order), render });
}

export function unregisterManagementSection(id) {
  sections.delete(String(id));
}

export async function renderManagementSections(ctx) {
  const ordered = [...sections.values()].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const parts = [];
  for (const section of ordered) {
    const html = await section.render(ctx);
    if (html) parts.push(String(html));
  }
  return parts.join('\n');
}
