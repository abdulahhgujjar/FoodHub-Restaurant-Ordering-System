// Application events (observer pattern). Services announce what happened and
// the WebSocket server listens, so neither needs to know about the other.
//
// 'store:updated' ({ part }) the menu, categories, coupons, settings or reviews changed
// 'order:created' (order), 'order:updated' (order)
// 'contact:created' (message)
import { EventEmitter } from 'node:events';

export const events = new EventEmitter();

export function storeUpdated(part) {
  events.emit('store:updated', { part });
}
