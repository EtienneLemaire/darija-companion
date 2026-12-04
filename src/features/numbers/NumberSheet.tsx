import { toAskRepo } from '../../data';
import { arabicDigits, nounTip, type DarijaNumber } from '../../domain/numbers';
import { useNumberExamples } from '../../hooks/data';
import { BottomSheet, Button, Icon, ItemRow, ListGroup, SectionTitle, useToast } from '../../ui';
import s from './Numbers.module.css';

const MAX_EXAMPLES = 6;

/** Number fiche: headword, Arabic script and digit, use with a noun, notebook words, À demander. */
export function NumberDetail({ number }: { number: DarijaNumber }) {
  const toast = useToast();
  const examples = useNumberExamples(number);
  const rows = (examples ?? []).slice(0, MAX_EXAMPLES);

  const ask = async () => {
    await toAskRepo.add(`Nombre ${number.n} : ${number.latin}`);
    toast('Noté pour la prochaine leçon');
  };

  return (
    <div className={s.detail}>
      <div className={s.hero}>
        <div className={s.heroText}>
          <span className={s.heroMeta}>
            {number.n} · chiffre arabe{' '}
            <span className="ar" lang="ar" dir="ltr">
              {arabicDigits(number.n)}
            </span>
          </span>
          <span className={s.headword}>{number.latin}</span>
        </div>
        <span className={`ar ${s.heroArabic}`} lang="ar">
          {number.arabic}
        </span>
      </div>

      <section className={s.block}>
        <SectionTitle small>Avec un nom</SectionTitle>
        <p className={s.tip}>{nounTip(number.n)}</p>
      </section>

      <section className={s.block}>
        <SectionTitle small>Dans ton carnet</SectionTitle>
        {rows.length > 0 && (
          <ListGroup>
            {rows.map((item) => (
              <ItemRow
                key={item.id}
                to={`/element/${item.id}`}
                title={item.darijaLatin}
                subtitle={item.french}
                arabic={item.darijaArabic}
              />
            ))}
          </ListGroup>
        )}
        {examples && rows.length === 0 && (
          <div className={s.empty}>Aucun mot de ton carnet ne contient encore ce nombre.</div>
        )}
      </section>

      <Button variant="secondary" block onClick={() => void ask()}>
        <Icon name="ask" size={16} />
        Demander au prof
      </Button>
    </div>
  );
}

/** Phone: the fiche in a bottom sheet (Android back closes it first). */
export function NumberSheet({ number, onClose }: { number: DarijaNumber | undefined; onClose: () => void }) {
  return (
    <BottomSheet
      open={!!number}
      auto
      history={false}
      title={number ? `Nombre ${number.n}` : ''}
      onClose={onClose}
    >
      {number && <NumberDetail number={number} />}
    </BottomSheet>
  );
}
