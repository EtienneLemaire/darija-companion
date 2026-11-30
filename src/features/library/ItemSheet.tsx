import { useItemDetail } from '../../hooks/data';
import { BottomSheet, Button } from '../../ui';
import { ItemDetailView } from './ItemDetailView';

/**
 * The fiche, read-only, in a bottom sheet over a focus flow (review card, end-of-session summary): look up
 * an item without leaving the session. Back (Android button / gesture) closes it, not the session.
 * `onStopReviewing` (review card): a footer action "Ne plus réviser ce mot" for an item not worth learning.
 */
export function ItemSheet({
  itemId,
  onClose,
  onStopReviewing,
}: {
  itemId: string | undefined;
  onClose: () => void;
  onStopReviewing?: () => void;
}) {
  const detail = useItemDetail(itemId);
  return (
    <BottomSheet
      open={!!itemId}
      title="Fiche"
      onClose={onClose}
      footer={
        onStopReviewing && detail ? (
          <Button variant="secondary" block onClick={onStopReviewing}>
            {detail.item.type === 'sentence' ? 'Ne plus réviser cette phrase' : 'Ne plus réviser ce mot'}
          </Button>
        ) : undefined
      }
    >
      {detail && <ItemDetailView detail={detail} readOnly />}
      {detail === null && <p className="muted">Cet élément n’existe plus.</p>}
    </BottomSheet>
  );
}
