import { unstable_rethrow } from 'next/navigation';
import { apiRoute } from '@/lib/api/route';
import { dependency } from '@/lib/logging/server';
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { readPhoto } from '@/lib/storage/photo-storage';
import { isOwnedPhoto } from '@/features/wardrobe/services/wardrobe.service';

type PhotoRouteContext = { params: Promise<{ key: string }> };

export const GET = apiRoute('/api/wardrobe/photos/[key]', 'GET', async (_request: Request, { params }: PhotoRouteContext) => {
  const user = await requireUser();
  const { key } = await params;

  if (!(await isOwnedPhoto(user.id, key))) {
    return new NextResponse('Not found', { status: 404 });
  }

  try {
    const { bytes, mimeType } = await dependency('photo', () => readPhoto(key));
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        'Content-Type': mimeType,
        'Cache-Control': 'private, no-cache',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    unstable_rethrow(error);
    return new NextResponse('Not found', { status: 404 });
  }
});
