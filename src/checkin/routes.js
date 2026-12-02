import { organizerEventRouter, renderManagementPage } from '../events/routes.js';
import { registerManagementSection } from '../events/sections.js';
import { esc } from '../web/layout.js';
import { checkIn } from './service.js';

function renderResult(result) {
  if (!result) return '';
  const cls = result.ok ? 'ok' : 'errors';
  return `<p class="checkin-result ${cls}" data-ok="${result.ok ? 'true' : 'false'}">${esc(result.message)}</p>`;
}

registerManagementSection({
  id: 'checkin',
  order: 20,
  render(ctx) {
    const result = ctx.flash?.checkin || null;

    if (ctx.event.status === 'cancelled') {
      const extra = result && result.message !== 'Evento cancelado'
        ? renderResult(result)
        : '';
      return `<section data-section="checkin">
        <h2>Check-in</h2>
        <p class="checkin-result warn" data-ok="false">Evento cancelado</p>
        ${extra}
      </section>`;
    }

    return `<section data-section="checkin">
      <h2>Check-in</h2>
      ${renderResult(result)}
      <form method="post" action="/organizer/events/${esc(ctx.event.id)}/checkin">
        <label>Código do ingresso <input name="code" required></label>
        <button type="submit">Fazer check-in</button>
      </form>
    </section>`;
  },
});

organizerEventRouter.post('/checkin', async (req, res, next) => {
  try {
    const result = await checkIn(req.event.id, req.body?.code);
    await renderManagementPage(req, res, {
      event: req.event,
      flash: { checkin: result },
    });
  } catch (err) {
    next(err);
  }
});
