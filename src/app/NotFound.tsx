import { EmptyState, LinkButton, Page } from '../ui';

export function NotFound({ what = 'Cette page' }: { what?: string }) {
  return (
    <Page>
      <EmptyState
        title={`${what} n'existe pas (ou plus).`}
        action={
          <LinkButton to="/" size="sm">
            Retour à l'accueil
          </LinkButton>
        }
      />
    </Page>
  );
}
