export const TICKET_STATUS_LABELS = Object.freeze({
  pending: 'pendente',
  confirmed: 'confirmado',
  declined: 'recusado',
  cancelled: 'cancelado',
  refunded: 'estornado',
});

export function ticketStatusLabel(status) {
  return TICKET_STATUS_LABELS[status] || String(status || '');
}
