import { organizerEventRouter, renderManagementPage } from '../events/routes.js';
import { registerManagementSection } from '../events/sections.js';
import { getOwnEvent } from '../events/service.js';
import { esc } from '../web/layout.js';
import { cancelEvent } from './service.js';

registerManagementSection({
  id: 'cancel',
  order: 90,
  render({ event }) {
    if (event.status !== 'published') return '';
    return `<section data-section="cancel">
      <h2>Cancelar evento</h2>
      <p>Esta ação é irreversível.</p>
      <form method="post" action="/organizer/events/${esc(event.id)}/cancel" onsubmit="return confirm('Confirmar cancelamento irreversível deste evento?')">
        <button type="submit">Cancelar evento</button>
      </form>
    </section>`;
  },
});

organizerEventRouter.post('/cancel', async (req, res, next) => {
  try {
    await cancelEvent(req.user.id, req.event.id);
    return res.redirect(302, `/organizer/events/${req.event.id}`);
  } catch (err) {
    if (err.status === 409) {
      const fresh = (await getOwnEvent(req.user.id, req.event.id)) || req.event;
      req.event = fresh;
      return renderManagementPage(req, res, {
        event: fresh,
        errors: err.errors || [err.message],
        status: 409,
      });
    }
    return next(err);
  }
});
