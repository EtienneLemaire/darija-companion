import s from './Pronunciation.module.css';

/** "Ce que je compare" (start screen, and the ⓘ of a round), limits included. */
export function CompareCard({ bare }: { bare?: boolean }) {
  return (
    <div className={bare ? s.compareBare : s.compare}>
      {!bare && <span className={s.label}>Ce que je compare</span>}
      <p className={s.compareText}>
        Les sons de ta prise avec ceux du prof, du début à la fin. Ta voix et ta vitesse comptent peu.
      </p>
      <p className={s.compareText}>
        Si ça ne passe pas, je te fais réécouter le passage qui s'éloigne le plus. C'est une piste : ton
        oreille décide.
      </p>
      <p className={s.compareNote}>
        Je peux laisser passer une seule lettre différente (
        <span className="ar" lang="ar" dir="rtl">
          ح
        </span>{' '}
        dit h, ou une consonne doublée trop courte) : écoute aussi la différence. Tes prises restent sur ton
        téléphone et ne sont pas gardées.
      </p>
    </div>
  );
}
