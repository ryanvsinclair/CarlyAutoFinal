export interface Message {
  id: string; // UUID generated client-side
  conversation_id: string;
  sender_id: string;
  sender_type: 'buyer' | 'dealer';
  content: string;
  timestamp: number; // Authoritative server timestamp (ms)
  sequence?: number; // Optional sequence number for ordering
  client_timestamp?: number; // Client-side timestamp for optimistic rendering
  delivery_status: 'pending' | 'sent' | 'confirmed' | 'failed';
  retry_count?: number;
  metadata?: Record<string, any>;
}

export interface Conversation {
  id: string;
  buyer_id: string;
  dealer_id: string;
  listing_id?: string;
  last_message_timestamp: number;
  unread_count: number;
  metadata?: Record<string, any>;
}

export interface SendMessageRequest {
  id: string; // Client-generated idempotency key
  conversation_id: string;
  content: string;
  client_timestamp: number;
}

export interface SendMessageResponse {
  message_id: string;
  timestamp: number;
  sequence?: number;
}

export interface MessageUpdate {
  type: 'new_message' | 'message_confirmed' | 'typing' | 'read';
  conversation_id: string;
  message?: Message;
  user_id?: string;
}

export interface ConnectionState {
  status: 'connecting' | 'connected' | 'disconnected' | 'reconnecting';
  last_connected?: number;
  reconnect_attempt?: number;
}
