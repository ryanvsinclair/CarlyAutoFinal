import { NextRequest, NextResponse } from 'next/server';
import type { SendMessageRequest, SendMessageResponse } from '@/lib/messaging/types';

// Mock in-memory storage (replace with real database)
const messageStore = new Map<string, any>();

export async function POST(req: NextRequest) {
  try {
    const body: SendMessageRequest = await req.json();
    const { id, conversation_id, content, client_timestamp } = body;

    if (!id || !conversation_id || !content) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Check for idempotency - if message with this ID already exists, return existing
    if (messageStore.has(id)) {
      const existing = messageStore.get(id);
      return NextResponse.json(
        {
          message_id: existing.id,
          timestamp: existing.timestamp,
          sequence: existing.sequence,
        },
        { status: 409 } // Conflict - already processed
      );
    }

    // Create message with server timestamp
    const timestamp = Date.now();
    const sequence = timestamp; // Simplified - in production use DB sequence

    const message = {
      id,
      conversation_id,
      content,
      timestamp,
      sequence,
      client_timestamp,
    };

    // Store message
    messageStore.set(id, message);

    // Return confirmation
    const response: SendMessageResponse = {
      message_id: id,
      timestamp,
      sequence,
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('Error sending message:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
