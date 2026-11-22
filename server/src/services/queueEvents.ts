import { EventEmitter } from "events";

export interface QueueEvent {
  collegeId: string;
  departmentId: string | null; // null = "something changed, refresh everything"
}

// In-process event hub. When the API runs on several servers (e.g. multiple EC2 instances),
// replace this with a shared channel such as PostgreSQL LISTEN/NOTIFY or Amazon SNS.
const bus = new EventEmitter();
bus.setMaxListeners(0);

export function publishQueueChange(e: QueueEvent): void {
  bus.emit(`college:${e.collegeId}`, e);
}

export function subscribeQueue(collegeId: string, fn: (e: QueueEvent) => void): () => void {
  const channel = `college:${collegeId}`;
  bus.on(channel, fn);
  return () => {
    bus.off(channel, fn);
  };
}

/** Tells one user's open browser tabs that they have a new notification. */
export function publishToUser(userId: string): void {
  bus.emit(`user:${userId}`);
}

export function subscribeUser(userId: string, fn: () => void): () => void {
  const channel = `user:${userId}`;
  bus.on(channel, fn);
  return () => {
    bus.off(channel, fn);
  };
}