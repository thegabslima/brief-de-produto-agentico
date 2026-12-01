export class InvalidRequestError extends Error {
  constructor(message = 'Requisição inválida') {
    super(message);
    this.name = 'InvalidRequestError';
    this.status = 422;
    this.code = 'invalid_request';
  }
}

export class EventNotAvailableError extends Error {
  constructor(message = 'Evento não disponível') {
    super(message);
    this.name = 'EventNotAvailableError';
    this.status = 404;
    this.code = 'event_not_available';
  }
}

export class SoldOutError extends Error {
  constructor(message = 'Ingressos esgotados') {
    super(message);
    this.name = 'SoldOutError';
    this.status = 409;
    this.code = 'sold_out';
  }
}

export {
  InvalidRequestError as InvalidRequest,
  EventNotAvailableError as EventNotAvailable,
  SoldOutError as SoldOut,
};
