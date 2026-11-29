import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { audioRepo, itemsRepo } from '../../src/data';
import { useItemAudioFor } from '../../src/hooks/data';

const clip = { data: new Uint8Array(2000).fill(1).buffer, mime: 'audio/webm;codecs=opus', durationMs: 900 };
const word = (french: string, darijaLatin: string) => ({ type: 'word' as const, french, darijaLatin });

// Regression: the pronunciation game read useLiveQuery's leftover `null` (from "no item yet") as
// "this item has no recording" and skipped every item of the series at once.
describe('useItemAudioFor', () => {
  it('is loading, never the previous answer, right after the id changes', async () => {
    const a = await itemsRepo.create(word('aujourd’hui', 'al youm'));
    const b = await itemsRepo.create(word('oignon', 'bassala'));
    await audioRepo.save(a.id, clip);
    await audioRepo.save(b.id, clip);

    const { result, rerender } = renderHook(({ id }: { id?: string }) => useItemAudioFor(id), {
      initialProps: { id: undefined as string | undefined },
    });
    expect(result.current).toBeUndefined();

    rerender({ id: a.id });
    expect(result.current).toBeUndefined();
    await waitFor(() => expect(result.current?.ownerId).toBe(a.id));

    rerender({ id: b.id });
    expect(result.current).toBeUndefined();
    await waitFor(() => expect(result.current?.ownerId).toBe(b.id));
  });

  it('is null for an item without a recording', async () => {
    const c = await itemsRepo.create(word('cher', 'ghali'));
    const { result } = renderHook(() => useItemAudioFor(c.id));
    await waitFor(() => expect(result.current).toBeNull());
  });
});
