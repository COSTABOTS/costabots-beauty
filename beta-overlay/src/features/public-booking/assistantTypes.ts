import type { Confirmation, PublicBusiness, PublicService, PublicSession, PublicSlot, PublicStaff } from './types';

export type AssistantRole = 'assistant' | 'customer';
export type AssistantMessage = { id: string; role: AssistantRole; text: string; createdAt: string };
export type AssistantSelection = {
  service?: PublicService | null;
  staff?: PublicStaff | null;
  date?: string | null;
  slot?: PublicSlot | null;
};
export type AssistantSession = { id: string; secret: string; expiresAt: string; messages: AssistantMessage[]; selection: AssistantSelection };
export type AssistantReply = {
  session: AssistantSession;
  reply: AssistantMessage;
  selection: AssistantSelection;
  prompt: 'service' | 'staff' | 'date' | 'time' | 'details' | 'confirmation' | 'clarify';
  suggestions?: PublicSlot[];
};

export interface PublicBookingAssistantAdapter {
  start(token: string): Promise<AssistantSession>;
  message(input: { token: string; session: AssistantSession; text: string }): Promise<AssistantReply>;
  confirm(input: { token: string; session: AssistantSession; customerName: string; customerPhone: string; privacyAccepted: boolean; marketingConsent: boolean; idempotencyKey: string }): Promise<Confirmation>;
  business(token: string): Promise<PublicBusiness>;
}
