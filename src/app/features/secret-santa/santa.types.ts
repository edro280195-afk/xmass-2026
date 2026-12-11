import { SecretSantaPerson } from '../../core/models';

/** Una persona y si ya confirmó que juega. */
export interface SantaPlayer extends SecretSantaPerson {
  playing: boolean;
}

export interface SantaHouse {
  id: string;
  alias: string;
  emblem: string;
  color: string;
  mine: boolean;
  people: SantaPlayer[];
}
