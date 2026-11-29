import { EmptyState, LinkButton, Page } from '../ui';

export function NotFound({ what = 'Cette page' }: { what?: string }) {
  return (
    <Page>
      <EmptyState
        title="Introuvable"
        action={
          <LinkButton to="/" size="sm">
            Retour à l'accueil
          </LinkButton>
        }
      >
        {what} n'existe pas (ou plus).
      </EmptyState>
    </Page>
  );
}
