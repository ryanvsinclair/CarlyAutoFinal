import { NextRequest, NextResponse } from 'next/server';
import type { Message } from '@/lib/messaging/types';

// Mock in-memory storage (replace with real database)
const messageStore: Message[] = [];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const conversation_id = searchParams.get('conversation_id');
    const after = searchParams.get('after');

    if (!conversation_id) {
      return NextResponse.json(
        { error: 'conversation_id is required' },
        { status: 400 }
      );
    }

    // Filter messages
    let messages = messageStore.filter((m) => m.conversation_id === conversation_id);

    // Apply timestamp filter (delta fetch)
    if (after) {
      const afterTimestamp = parseInt(after, 10);
      messages = messages.filter((m) => m.timestamp > afterTimestamp);
    }

    // Sort by timestamp
    messages.sort((a, b) => a.timestamp - b.timestamp);

    return NextResponse.json(messages, { status: 200 });
  } catch (error) {
    console.error('Error fetching messages:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
