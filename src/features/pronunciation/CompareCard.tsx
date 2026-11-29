import s from './Pronunciation.module.css';

/**
 * "Ce que je compare" (start screen, and the ⓘ of a round): the three measured things, and the
 * one-line reminder that the sounds themselves are not judged (PRONUNCIATION_PLAN.md §3.1).
 */
export function CompareCard({ bare }: { bare?: boolean }) {
  return (
    <div className={bare ? s.compareBare : s.compare}>
      {!bare && <span className={s.label}>Ce que je compare</span>}
      <div className={s.compareRow}>
        <span className={s.compareIcon} aria-hidden="true">
          <span className={s.rhythm}>
            <span />
            <span />
            <span />
          </span>
        </span>
        <span className={s.compareText}>
          <span className={s.compareTitle}>Le rythme</span>
          <span className={s.compareSub}>Trop vite, une pause en trop, un passage étiré</span>
        </span>
      </div>
      <div className={s.compareRow}>
        <span className={s.compareIcon} aria-hidden="true">
          mm
        </span>
        <span className={s.compareText}>
          <span className={s.compareTitle}>Les consonnes doublées</span>
          <span className={s.compareSub}>mmi, 3llem : tenues aussi longtemps que le prof</span>
        </span>
      </div>
      <div className={s.compareRow}>
        <span className={s.compareIcon} aria-hidden="true">
          kt
        </span>
        <span className={s.compareText}>
          <span className={s.compareTitle}>Les syllabes</span>
          <span className={s.compareSub}>Pas de « e » glissé : kteb, pas keteb</span>
        </span>
      </div>
      <p className={s.compareNote}>
        Je ne juge pas les sons eux-mêmes (
        <span className="ar" lang="ar" dir="rtl">
          ع ح ق
        </span>
        , kh…) : écoute aussi la différence.
      </p>
    </div>
  );
}
