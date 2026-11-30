import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { NUMBER_GROUPS, numberByValue, type DarijaNumber, type NumberGroupId } from '../../domain/numbers';
import { useMediaQuery } from '../../hooks/data';
import { cx, LinkButton, Page, PageHeader, PageTitle, Segmented } from '../../ui';
import { NumberDetail, NumberSheet } from './NumberSheet';
import s from './Numbers.module.css';

const GROUP_OPTIONS = NUMBER_GROUPS.map((g) => ({ value: g.id, label: g.label }));
const DESKTOP_DEFAULT = 5;

function NumberTile({
  number,
  selected,
  onOpen,
}: {
  number: DarijaNumber;
  selected?: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      className={cx(s.tile, selected && s.tileOn)}
      aria-pressed={selected === undefined ? undefined : selected}
      aria-label={`${number.n}, ${number.latin}`}
      onClick={onOpen}
    >
      <span className={s.tileDigit}>{number.n}</span>
      <span className={s.tileLatin}>{number.latin}</span>
      <span className={cx('ar', s.tileArabic)} lang="ar">
        {number.arabic}
      </span>
    </button>
  );
}

/**
 * Nombres (Claude Design "Nombres · grille et fiche"): one group of numbers at a time, a fiche per
 * number — bottom sheet on the phone, side panel from 900px. The open number lives in the URL
 * (`?nombre=5`), like the alphabet's letter.
 */
export function NumbersPage() {
  const [params, setParams] = useSearchParams();
  const desktop = useMediaQuery('(min-width: 900px)');
  const fromUrl = numberByValue(params.has('nombre') ? Number(params.get('nombre')) : undefined);
  const [groupId, setGroupId] = useState<NumberGroupId>(
    () => NUMBER_GROUPS.find((g) => g.numbers.includes(fromUrl!))?.id ?? 'base',
  );
  const group = NUMBER_GROUPS.find((g) => g.id === groupId)!;

  const open = desktop ? (fromUrl ?? numberByValue(DESKTOP_DEFAULT)!) : fromUrl;
  const pick = (n: number | undefined) => {
    const next = new URLSearchParams(params);
    if (n === undefined) next.delete('nombre');
    else next.set('nombre', String(n));
    setParams(next, { replace: true });
  };

  const grid = (
    <div className={s.gridCol}>
      <PageTitle>Nombres</PageTitle>
      <div className={s.switch}>
        <Segmented<NumberGroupId>
          label="Groupe affiché"
          variant="sunken"
          options={GROUP_OPTIONS}
          value={groupId}
          onChange={setGroupId}
        />
      </div>
      <p className={s.hint}>{group.hint}</p>
      <div className={s.grid}>
        {group.numbers.map((num) => (
          <NumberTile
            key={num.n}
            number={num}
            selected={desktop ? num.n === open?.n : undefined}
            onOpen={() => pick(num.n)}
          />
        ))}
      </div>
      <LinkButton to="/pratiquer/nombres/construire" block className={s.cta}>
        Pratiquer les nombres
      </LinkButton>
    </div>
  );

  if (desktop)
    return (
      <Page withHeader className={s.desktopPage}>
        <PageHeader backLabel="Pratiquer" backTo="/pratiquer" />
        <div className={s.desktop}>
          {grid}
          <aside className={s.panel} aria-label="Fiche du nombre">
            {open && <NumberDetail number={open} />}
          </aside>
        </div>
      </Page>
    );

  return (
    <Page withHeader>
      <PageHeader backLabel="Pratiquer" backTo="/pratiquer" />
      {grid}
      <NumberSheet number={open} onClose={() => pick(undefined)} />
    </Page>
  );
}
