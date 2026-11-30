import { useParams } from 'react-router-dom';
import { useItemDetail } from '../../hooks/data';
import { ActionPill, Page, PageHeader } from '../../ui';
import { NotFound } from '../../app/NotFound';
import { ItemDetailView } from './ItemDetailView';

/** Fiche mot / verbe / phrase, full page. */
export function ItemDetailPage() {
  const { itemId } = useParams();
  const detail = useItemDetail(itemId);

  if (detail === undefined) return null;
  if (!detail) return <NotFound what="Cet élément" />;

  return (
    <Page withHeader>
      <PageHeader
        backLabel="Retour"
        fallback="/bibliotheque"
        action={<ActionPill to={`/element/${detail.item.id}/modifier`}>Modifier</ActionPill>}
      />
      <ItemDetailView detail={detail} />
    </Page>
  );
}
