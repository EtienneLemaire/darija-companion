import { useItemDetail } from '../../hooks/data';
import { BottomSheet } from '../../ui';
import { ItemDetailView } from './ItemDetailView';

/**
 * The fiche, read-only, in a bottom sheet over a focus flow (review card, end-of-session summary): look up
 * an item without leaving the session. Back (Android button / gesture) closes it, not the session.
 */
export function ItemSheet({ itemId, onClose }: { itemId: string | undefined; onClose: () => void }) {
  const detail = useItemDetail(itemId);
  return (
    <BottomSheet open={!!itemId} title="Fiche" onClose={onClose}>
      {detail && <ItemDetailView detail={detail} readOnly />}
      {detail === null && <p className="muted">Cet élément n’existe plus.</p>}
    </BottomSheet>
  );
}
