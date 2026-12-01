// Processos em segundo plano iniciados junto com o servidor (ex.: worker do gateway).
const starters = [];
const stoppers = [];

export function registerBackground(start) {
  starters.push(start);
}

export function startBackground() {
  for (const start of starters) {
    const stop = start();
    if (typeof stop === 'function') stoppers.push(stop);
  }
}

export function stopBackground() {
  while (stoppers.length) stoppers.pop()();
}
