export type SequencedMatchEvent = { sequence: number; eventType?: string } & Record<string, unknown>;

type ClientState = {
  lastSequence: number;
  joining: boolean;
  buffered: Map<number, SequencedMatchEvent>;
};

/** Per-connection delivery state. It never advances across a sequence gap. */
export class MatchDelivery {
  private readonly clients = new Map<string, ClientState>();

  beginJoin(id: string, after: number): void {
    this.clients.set(id, { lastSequence: after, joining: true, buffered: new Map() });
  }

  finishJoin(id: string, acknowledgedSequence: number): SequencedMatchEvent[] {
    const state = this.clients.get(id) ?? { lastSequence: acknowledgedSequence, joining: true, buffered: new Map<number, SequencedMatchEvent>() };
    this.clients.set(id, state);
    state.lastSequence = acknowledgedSequence;
    state.joining = false;
    for (const sequence of state.buffered.keys()) if (sequence <= acknowledgedSequence) state.buffered.delete(sequence);
    return this.drain(state);
  }

  accept(id: string, event: SequencedMatchEvent): SequencedMatchEvent[] {
    const state = this.clients.get(id);
    if (!state || !Number.isInteger(event.sequence) || event.sequence <= state.lastSequence) return [];
    if (!state.buffered.has(event.sequence)) state.buffered.set(event.sequence, event);
    return state.joining ? [] : this.drain(state);
  }

  lastSequence(id: string): number | undefined { return this.clients.get(id)?.lastSequence; }
  removeClient(id: string): void { this.clients.delete(id); }

  private drain(state: ClientState): SequencedMatchEvent[] {
    const ready: SequencedMatchEvent[] = [];
    while (state.buffered.has(state.lastSequence + 1)) {
      const nextSequence = state.lastSequence + 1;
      ready.push(state.buffered.get(nextSequence)!);
      state.buffered.delete(nextSequence);
      state.lastSequence = nextSequence;
    }
    return ready;
  }
}
