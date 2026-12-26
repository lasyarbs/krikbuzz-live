export type SequencedEvent = { sequence: number } & Record<string, unknown>;

/** Buffers out-of-order events and only delivers a contiguous sequence. */
export class LiveRecovery {
  private pending = new Map<number, SequencedEvent>();

  constructor(
    private sequence: number,
    private readonly onEvent: (event: SequencedEvent) => void,
    private readonly persist: (sequence: number) => void,
  ) {}

  get lastSequence() {
    return this.sequence;
  }

  get hasGap() {
    return this.pending.size > 0 && !this.pending.has(this.sequence + 1);
  }

  accept(event: SequencedEvent) {
    if (!Number.isSafeInteger(event.sequence) || event.sequence <= this.sequence) return false;
    if (this.pending.has(event.sequence)) return false;
    this.pending.set(event.sequence, event);
    this.drain();
    return true;
  }

  drain() {
    while (this.pending.has(this.sequence + 1)) {
      const nextSequence = this.sequence + 1;
      const next = this.pending.get(nextSequence)!;
      this.pending.delete(nextSequence);
      this.onEvent(next);
      this.sequence = nextSequence;
      this.persist(this.sequence);
    }
  }
}
