import { NextRequest, NextResponse } from 'next/server';
import { getAppointmentTimeline } from '@/lib/appointments/state-machine';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const timeline = await getAppointmentTimeline(params.id);

    return NextResponse.json(timeline);
  } catch (error: any) {
    console.error('Error fetching timeline:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
