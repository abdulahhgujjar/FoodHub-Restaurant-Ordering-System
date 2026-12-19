import { ContactMessage } from '../models/ContactMessage.js';
import { NotFoundError } from '../errors.js';
import { events } from '../events.js';
import { cleanContact } from '../utils/validation.js';

export async function createMessage(body) {
  const message = await ContactMessage.create(cleanContact(body));
  events.emit('contact:created', message);
  return message;
}

export function listMessages() {
  return ContactMessage.find().sort({ createdAt: -1 });
}

export async function deleteMessage(id) {
  if (!(await ContactMessage.findByIdAndDelete(id))) throw new NotFoundError('Message not found');
}
