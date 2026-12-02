import { registerManagementSection } from '../events/sections.js';
import { formatBRL } from '../lib/format.js';
import { esc } from '../web/layout.js';
import { getDashboard } from './service.js';

registerManagementSection({
  id: 'dashboard',
  order: 10,
  async render({ event }) {
    const d = await getDashboard(event);
    if (!d) return '';

    return `<section data-section="dashboard">
      <h2>Painel do evento</h2>
      <table>
        <tbody>
          <tr><th>Confirmados</th><td data-metric="confirmed">${d.confirmed}</td></tr>
          <tr><th>Pendentes</th><td data-metric="pending">${d.pending}</td></tr>
          <tr><th>Check-ins</th><td data-metric="checked_in">${d.checkedIn}</td></tr>
          <tr><th>Vagas disponíveis</th><td data-metric="available">${d.available}</td></tr>
          <tr><th>Receita</th><td data-metric="revenue">${esc(formatBRL(d.revenueCents))}</td></tr>
          <tr><th>Estornados</th><td data-metric="refunded">${d.refunded}</td></tr>
        </tbody>
      </table>
    </section>`;
  },
});
