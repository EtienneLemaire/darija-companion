import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useLeave } from '../../platform/navigation';
import {
  displayForms,
  familyOf,
  LETTERS,
  letterById,
  type ArabicLetter,
  type FormKey,
} from '../../domain/arabic/letters';
import { useMediaQuery } from '../../hooks/data';
import { cx, Page, PageHeader, PageTitle, Segmented } from '../../ui';
import s from './Alphabet.module.css';
import { LetterDetail, LetterSheet } from './LetterSheet';
import { playLetter } from './letterAudio';

// Read right to left: "Isolée" sits on the right, like the grid.
const FORM_OPTIONS: { value: FormKey; label: string }[] = [
  { value: 'final', label: 'Fin' },
  { value: 'medial', label: 'Milieu' },
  { value: 'initial', label: 'Début' },
  { value: 'isolated', label: 'Isolée' },
];
const DOTS_ONLY = familyOf('ba');
const DESKTOP_DEFAULT = 'ayn';

interface Tile {
  glyph: string;
  /** "= isolée", "= fin", "fin seule": the form doesn't change (or doesn't exist) here. */
  same?: string;
  dotsOnly: boolean;
}

function tileFor(l: ArabicLetter, form: FormKey): Tile {
  const joinView = form === 'initial' || form === 'medial';
  const glyph = displayForms(l)[form];
  let same: string | undefined;
  if (!l.joinsPrev) same = form === 'isolated' ? undefined : '= isolée';
  else if (l.endOnly) same = joinView ? 'fin seule' : undefined;
  else if (!l.connectsNext) same = form === 'initial' ? '= isolée' : form === 'medial' ? '= fin' : undefined;
  return {
    glyph: glyph ?? (l.endOnly ? '—' : l.char),
    same,
    dotsOnly: joinView && DOTS_ONLY.includes(l.id),
  };
}

function LetterTile({
  letter,
  form,
  selected,
  onOpen,
}: {
  letter: ArabicLetter;
  form: FormKey;
  selected?: boolean;
  onOpen: () => void;
}) {
  const t = tileFor(letter, form);
  const latin = letter.latin[0];
  return (
    <button
      type="button"
      className={cx(s.tile, t.same && s.tileSame, t.dotsOnly && s.tileDots, selected && s.tileOn)}
      aria-pressed={selected === undefined ? undefined : selected}
      aria-label={`${letter.nameFr}${latin ? `, écrit ${latin}` : ''}${t.same ? `, ${t.same}` : ''}`}
      onClick={onOpen}
    >
      <span className={cx('ar', s.tileGlyph)} lang="ar">
        {t.glyph}
      </span>
      <span className={s.tileLabel}>
        {t.same ?? letter.shortName ?? letter.nameFr} {!t.same && latin && <strong>{latin}</strong>}
      </span>
    </button>
  );
}

function Hint({ form, desktop }: { form: FormKey; desktop: boolean }) {
  if (form === 'isolated')
    return (
      <div className={s.hint}>
        <span>Lis de droite à gauche : alif est en haut à droite.</span>
        <span>{desktop ? 'Clique' : 'Touche'} une lettre pour l’entendre et voir ses formes.</span>
      </div>
    );
  if (form === 'final')
    return (
      <div className={s.hint}>
        <span>La forme de fin s’attache à la lettre d’avant,</span>
        <span>quand celle-ci le permet.</span>
      </div>
    );
  return (
    <div className={s.hint}>
      <span className={s.legend}>
        <span className={cx(s.swatch, s.swatchSame)} aria-hidden="true" />
        Fond gris : la forme ne change pas ici
      </span>
      <span className={s.legend}>
        <span className={cx(s.swatch, s.swatchDots)} aria-hidden="true" />
        Cadre : seuls les points les distinguent
      </span>
    </div>
  );
}

const BASE = LETTERS.filter((l) => l.group === 'base');
const DARIJA = LETTERS.filter((l) => l.group === 'darija');
const SIGNS = LETTERS.filter((l) => l.group === 'special');

/**
 * Alphabet arabe (Claude Design "Alphabet arabe"): the whole alphabet on one screen, a switch for
 * the form shown, and a letter fiche — bottom sheet on the phone, side panel from 900px.
 * The open letter lives in the URL (`?lettre=ayn`) so other screens can link to it.
 */
export function AlphabetPage() {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const desktop = useMediaQuery('(min-width: 900px)');
  const [form, setForm] = useState<FormKey>('isolated');

  const fromUrl = letterById(params.get('lettre'));
  const open = desktop ? (fromUrl ?? letterById(DESKTOP_DEFAULT)!) : fromUrl;
  const leave = useLeave();
  const urlWith = (id: string | undefined) => {
    const next = new URLSearchParams(params);
    if (id) next.set('lettre', id);
    else next.delete('lettre');
    const search = next.toString();
    return `${pathname}${search ? `?${search}` : ''}`;
  };
  // Phone: opening the sheet is a history entry of its own (Back closes it); switching letter in it,
  // or picking on desktop (side panel), replaces it.
  const pick = (id: string) => navigate(urlWith(id), { replace: desktop || !!fromUrl });
  const closeSheet = () => leave.up(urlWith(undefined), { exact: true });

  const sections: { title?: string; note?: string; letters: ArabicLetter[] }[] = desktop
    ? [{ letters: BASE }, { title: 'Darija et signes', letters: [...DARIJA, ...SIGNS] }]
    : [
        { letters: BASE },
        { title: 'Lettres du darija', note: 'Le gāf s’écrit souvent ك ou ق.', letters: DARIJA },
        { title: 'Signes', note: 'Ils ne comptent pas parmi les 28 lettres.', letters: SIGNS },
      ];

  const grid = (
    <div className={s.gridCol}>
      <PageTitle>Alphabet arabe</PageTitle>
      <div className={s.switch}>
        <Segmented<FormKey>
          label="Forme affichée"
          variant="sunken"
          options={FORM_OPTIONS}
          value={form}
          onChange={setForm}
        />
      </div>
      <Hint form={form} desktop={desktop} />
      {sections.map((sec, i) => (
        <section key={i} className={s.letters} aria-label={sec.title ?? 'Les 28 lettres'}>
          {sec.title && (
            <div className={s.sectionHead}>
              <h2 className={s.sectionTitle}>{sec.title}</h2>
              {sec.note && <span className={s.sectionNote}>{sec.note}</span>}
            </div>
          )}
          <div className={s.grid}>
            {sec.letters.map((l) => (
              <LetterTile
                key={l.id}
                letter={l}
                form={form}
                selected={desktop ? l.id === open?.id : undefined}
                onOpen={() => {
                  pick(l.id);
                  void playLetter(l.id);
                }}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );

  if (desktop)
    return (
      <Page withHeader className={s.desktopPage}>
        <PageHeader backLabel="Pratiquer" backTo="/pratiquer" />
        <div className={s.desktop}>
          {grid}
          <aside className={s.panel} aria-label="Fiche de la lettre">
            {open && <LetterDetail letter={open} onPick={pick} />}
          </aside>
        </div>
      </Page>
    );

  return (
    <Page withHeader>
      <PageHeader backLabel="Pratiquer" backTo="/pratiquer" />
      {grid}
      <LetterSheet letter={open} onPick={pick} onClose={closeSheet} />
    </Page>
  );
}
