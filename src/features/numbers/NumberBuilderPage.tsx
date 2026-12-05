import { useState } from 'react';
import {
  BUILDER_MAX,
  formatNumber,
  numberParts,
  randomPrice,
  ryalLine,
  sayNumber,
  sayRyal,
} from '../../domain/numbers';
import { Button, cx, Page, PageHeader, PageTitle, TextField } from '../../ui';
import s from './Numbers.module.css';

function parse(raw: string): number | undefined {
  // "25 000", "25.000" and "25000" are the same number.
  const t = raw.replace(/[\s.]/g, '');
  if (!/^\d{1,6}$/.test(t)) return undefined;
  const n = Number(t);
  return n <= BUILDER_MAX ? n : undefined;
}

/**
 * Nombres · construire et pratiquer (Claude Design): type a number or a price, see it split into its
 * spoken pieces and in ryal; then a free "say it out loud" drill. Nothing here touches the review
 * schedule.
 */
export function NumberBuilderPage() {
  const [raw, setRaw] = useState('35');
  const [price, setPrice] = useState(25);
  const [shown, setShown] = useState(false);
  const n = parse(raw);
  const parts = n === undefined ? [] : numberParts(n);

  return (
    <Page withHeader>
      <PageHeader backLabel="Nombres" backTo="/pratiquer/nombres" />
      <div className={s.builder}>
        <PageTitle>Construire un nombre</PageTitle>

        <section className={s.card} aria-label="Constructeur">
          <TextField
            label="Un nombre ou un prix"
            hint={`De 0 à ${formatNumber(BUILDER_MAX)}`}
            error={n === undefined ? `Écris un nombre entier entre 0 et ${formatNumber(BUILDER_MAX)}.` : undefined}
            inputMode="numeric"
            enterKeyHint="done"
            autoComplete="off"
            value={raw}
            onChange={setRaw}
          />
          {n !== undefined && (
            <>
              <span className={s.said} aria-live="polite">
                {sayNumber(n)}
              </span>
              <ol className={s.parts} aria-label="Les morceaux">
                {parts.map((p, i) => (
                  <li key={i} className={s.part}>
                    {i > 0 && <span className={s.join}>u</span>}
                    <span className={s.piece}>
                      <span className={s.pieceWord}>{p.word}</span>
                      <span className={s.pieceValue}>{formatNumber(p.value)}</span>
                    </span>
                  </li>
                ))}
              </ol>
              {parts.length > 1 && (
                <p className={s.note}>L’unité vient avant la dizaine, reliée par u (« et »).</p>
              )}
              {n >= 3000 && (
                <p className={s.note}>
                  {n < 11000
                    ? 'De 3 000 à 10 000 : forme courte + alaf (tlt alaf).'
                    : 'À partir de 11 000, alf reste au singulier (3shrin alf).'}
                </p>
              )}
              <div className={s.ryal}>
                <span className={s.eyebrow}>Au souk, en ryal</span>
                <span className={s.ryalText}>{ryalLine(n)}</span>
              </div>
            </>
          )}
        </section>

        <section className={cx(s.card, s.practice)} aria-label="Pratiquer">
          <span className={s.eyebrow}>Pratiquer · dis-le à voix haute</span>
          <span className={s.price}>{price} dh</span>
          {shown && (
            <div className={s.answer}>
              <span className={s.answerMain}>{sayNumber(price)} derham</span>
              <span className={s.answerAlt}>ou {sayRyal(price)}</span>
            </div>
          )}
          <div className={s.actions}>
            <Button block onClick={() => setShown(true)} disabled={shown}>
              Voir la réponse
            </Button>
            <Button
              variant="secondary"
              block
              onClick={() => {
                setPrice((p) => randomPrice(p));
                setShown(false);
              }}
            >
              Un autre
            </Button>
          </div>
          <p className={s.note}>Entraînement libre : ne change pas tes révisions.</p>
        </section>
      </div>
    </Page>
  );
}
